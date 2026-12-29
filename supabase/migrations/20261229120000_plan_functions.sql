-- Saving, opening and changing a plan. The rules every function here follows are in ARCHITECTURE.md, "Slice 2".

create or replace function private.plan_summary(p_plan public.plans) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p_plan.id, 'title', p_plan.title, 'categories', p_plan.categories,
    'budget_pesos', p_plan.budget_pesos, 'is_final', p_plan.final_place_ids is not null, 'deletes_at', p_plan.deletes_at)
$$;

-- The answer to a search. It checks nothing, so a saved plan still opens after one of its areas is switched off.
create function private.search_answer(
  p_area_ids text[], p_categories text[], p_budget_pesos int, p_left_out text[] default '{}'
) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'outings', (
      select coalesce(jsonb_agg(private.outing_json(place_ids, p_area_ids) || jsonb_build_object('moved_down', moved_down) order by position), '[]')
      from private.rank_outings(p_area_ids, p_categories, p_budget_pesos, 5, p_left_out)
        with ordinality as r(place_ids, longest_minutes, group_minutes, moved_down, position)),
    'origins', (
      select jsonb_agg(jsonb_build_object('area_id', a.id, 'name', a.name, 'lat', a.lat, 'lon', a.lon) order by requested.position)
      from unnest(p_area_ids) with ordinality as requested(id, position)
      join public.areas a using (id))
  ) || private.explain_outings(p_categories, p_budget_pesos, p_left_out)
$$;

create or replace function public.suggest_outings(p_area_ids text[], p_categories text[], p_budget_pesos int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_outing_input(p_area_ids, p_categories, p_budget_pesos);
  return private.search_answer(p_area_ids, p_categories, p_budget_pesos);
end $$;

create function private.lock_my_open_plan(p_plan_id uuid) returns public.plans
language plpgsql set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.final_place_ids is not null then
    perform private.fail('plan_final', 409);
  end if;
  return v_plan;
end $$;

create function private.area_ids(p_plan_id uuid) returns text[]
language sql stable set search_path = '' as $$
  select array_agg(area_id order by position) from public.travellers where plan_id = p_plan_id
$$;

create function private.declined_ids(p_plan_id uuid) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(place_id), '{}') from public.declined_places where plan_id = p_plan_id
$$;

create function private.plan_view(p_plan public.plans) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_area_ids text[] := private.area_ids(p_plan.id);
  v_declined text[] := private.declined_ids(p_plan.id);
begin
  return private.search_answer(v_area_ids, p_plan.categories, p_plan.budget_pesos, v_declined) || jsonb_build_object(
    'id', p_plan.id, 'title', p_plan.title, 'categories', p_plan.categories, 'budget_pesos', p_plan.budget_pesos,
    'deletes_at', p_plan.deletes_at, 'declined_count', cardinality(v_declined),
    'names', (select jsonb_agg(name order by position) from public.travellers where plan_id = p_plan.id),
    'final_outing', case when p_plan.final_place_ids is not null then
      private.outing_json(p_plan.final_place_ids, v_area_ids) || jsonb_build_object('moved_down', false) end,
    'closed_place_ids', (
      select coalesce(jsonb_agg(id), '[]') from public.places where id = any (p_plan.final_place_ids) and not is_active));
end $$;

create function public.create_plan(
  p_id uuid, p_title text, p_names text[], p_area_ids text[], p_categories text[], p_budget_pesos int default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.my_id();
  v_title text := btrim(p_title);
  v_names text[];
  v_plan public.plans;
begin
  perform private.check_outing_input(p_area_ids, p_categories, p_budget_pesos);
  if coalesce(char_length(v_title), 0) not between 1 and 80 then
    perform private.fail('invalid_title', 400);
  end if;
  select array_agg(btrim(name) order by position) into v_names from unnest(p_names) with ordinality as n(name, position);
  -- One name per area, each 1 to 40 characters, and no two that look the same.
  if cardinality(v_names) is distinct from cardinality(p_area_ids) or cardinality(p_area_ids) <> (
    select count(distinct lower(normalize(name, NFKC))) from unnest(v_names) as n(name) where char_length(name) between 1 and 40
  ) then
    perform private.fail('invalid_names', 400);
  end if;
  -- Without this, Postgres would refuse the empty id and write the title to its log.
  if p_id is null then
    perform private.fail('id_already_used', 409);
  end if;
  insert into public.plans (id, organizer_id, title, categories, budget_pesos)
  values (p_id, v_me, v_title, p_categories, p_budget_pesos)
  on conflict (id) do nothing returning * into v_plan;
  if found then
    insert into public.travellers (plan_id, position, name, area_id)
    select p_id, position, name, area_id from unnest(v_names, p_area_ids) with ordinality as t(name, area_id, position);
    return private.plan_view(v_plan);
  end if;
  -- The same request again, because its first answer got lost. Anything else needs its own id.
  select * into v_plan from public.plans
  where id = p_id and organizer_id = v_me and deletes_at > now() and title = v_title
    and categories = p_categories and budget_pesos is not distinct from p_budget_pesos
    and (select array_agg(name order by position) from public.travellers where plan_id = p_id) = v_names
    and private.area_ids(p_id) = p_area_ids;
  if not found then
    perform private.fail('id_already_used', 409);
  end if;
  return private.plan_view(v_plan);
end $$;

create function public.get_plan(p_plan_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.my_id();
  v_plan public.plans;
begin
  select * into v_plan from public.plans where id = p_plan_id and organizer_id = v_me and deletes_at > now();
  if not found then
    perform private.fail('not_found', 404);
  end if;
  return private.plan_view(v_plan);
end $$;

create function public.decline_places(p_plan_id uuid, p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
  v_declined text[] := private.declined_ids(p_plan_id);
  v_new text[];
begin
  if coalesce(cardinality(p_place_ids), 0) not between 1 and 15 or exists (
    select 1 from unnest(p_place_ids) as asked(id)
    where not exists (select 1 from public.places p where p.id = asked.id and p.category = any (v_plan.categories))
  ) then
    perform private.fail('unknown_place', 400);
  end if;
  select array_agg(distinct id) into v_new from unnest(p_place_ids) as asked(id) where id <> all (v_declined);
  if v_new is not null then
    if not exists (
      select 1 from private.rank_outings(private.area_ids(p_plan_id), v_plan.categories, v_plan.budget_pesos, 1, v_declined || v_new)
    ) then
      perform private.fail('nothing_left', 409);
    end if;
    insert into public.declined_places (plan_id, place_id) select p_plan_id, unnest(v_new);
    update public.plans set deletes_at = default where id = p_plan_id returning * into v_plan;
  end if;
  return private.plan_view(v_plan);
end $$;

-- Without a list, everything comes back. An empty list brings back nothing.
create function public.restore_places(p_plan_id uuid, p_place_ids text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
begin
  delete from public.declined_places where plan_id = p_plan_id and (p_place_ids is null or place_id = any (p_place_ids));
  if found then
    update public.plans set deletes_at = default where id = p_plan_id returning * into v_plan;
  end if;
  return private.plan_view(v_plan);
end $$;

create function public.finalize_plan(p_plan_id uuid, p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.final_place_ids = p_place_ids then
    return private.plan_view(v_plan);
  end if;
  if v_plan.final_place_ids is not null then
    perform private.fail('plan_final', 409);
  end if;
  if not exists (
    select 1 from private.rank_outings(
      private.area_ids(p_plan_id), v_plan.categories, v_plan.budget_pesos, 5, private.declined_ids(p_plan_id)) as shown
    where shown.place_ids = p_place_ids
  ) then
    perform private.fail('outing_not_suggested', 409);
  end if;
  update public.plans set final_place_ids = p_place_ids, deletes_at = default where id = p_plan_id returning * into v_plan;
  return private.plan_view(v_plan);
end $$;

create function public.undo_final(p_plan_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.final_place_ids is not null then
    update public.plans set final_place_ids = null, deletes_at = default where id = p_plan_id returning * into v_plan;
  end if;
  return private.plan_view(v_plan);
end $$;

grant execute on function public.create_plan, public.get_plan, public.decline_places, public.restore_places,
  public.finalize_plan, public.undo_final to authenticated;
