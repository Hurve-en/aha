-- Slice 3: what a friend can do with the link, without an account. A friend's browser must never receive areas, times,
-- ferry marks, the fair order or anybody's answers, not even their own: anyone with the link can pick any name.

-- Unknown, replaced and expired links all look the same. The lock makes changes to one plan run one after the other.
create function private.lock_shared_plan(p_token text) returns public.plans
language plpgsql set search_path = '' as $$
declare v_plan public.plans;
begin
  select * into v_plan from public.plans where share_token = p_token for update;
  if not found or private.link_state(v_plan.starts_at, false, clock_timestamp()) = 'expired' then
    perform private.fail('link_expired', 404);
  end if;
  return v_plan;
end $$;

create function private.shared_stops(p_place_ids text[]) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'category', p.category, 'kind', p.kind,
    'municipality', p.municipality, 'price_pesos', p.price_pesos) order by stop.position)
  from unnest(p_place_ids) with ordinality as stop(id, position) join public.places p using (id)
$$;

-- Everything a friend ever sees. Built field by field, never from private.outing_json, so a new field there can't leak.
create function private.shared_plan(p_plan public.plans) returns jsonb
language plpgsql set search_path = '' as $$
declare v_is_open boolean := private.link_state(p_plan.starts_at, p_plan.final_place_ids is not null, clock_timestamp()) = 'open';
begin
  return jsonb_build_object(
    'status', case when v_is_open then 'open' else 'closed' end,
    'organizer_name', (select name from public.travellers where plan_id = p_plan.id and position = 1),
    'starts_at', p_plan.starts_at,
    -- Everyone, also who can't come: a missing name would tell.
    'friends', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by lower(name), id), '[]')
      from public.travellers where plan_id = p_plan.id and position > 1),
    'outings', case when v_is_open then (
      select coalesce(jsonb_agg(jsonb_build_object('stops', private.shared_stops(shown.place_ids)) order by lower(first.name), first.id), '[]')
      from private.rank_outings(private.coming_area_ids(p_plan.id), p_plan.categories, p_plan.budget_pesos, 5, private.declined_ids(p_plan.id)) as shown
      join public.places first on first.id = shown.place_ids[1]) else '[]' end,
    'final_stops', private.shared_stops(p_plan.final_place_ids));
end $$;

create function public.get_shared_plan(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return private.shared_plan(private.lock_shared_plan(p_token));
end $$;

-- One change for each call. What isn't sent stays, so a page that lost its saved answers can't erase earlier ones.
create function public.respond(p_token text, p_friend_id text, p_answer text, p_place_id text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_shared_plan(p_token);
  v_friend_id uuid;
  v_shared jsonb;
  v_took_back boolean := false;
begin
  if private.link_state(v_plan.starts_at, v_plan.final_place_ids is not null, clock_timestamp()) <> 'open' then
    perform private.fail('responses_closed', 409);
  end if;
  select id into v_friend_id from public.travellers where plan_id = v_plan.id and position > 1 and id::text = p_friend_id;
  if not found or not coalesce(
    p_answer in ('cannot_come', 'can_come')
    or (p_answer in ('works', 'not_this', 'clear') and exists (select 1 from public.places where id = p_place_id)), false) then
    perform private.fail('invalid_answer', 400);
  end if;

  if p_answer = 'cannot_come' then
    update public.travellers set cannot_come = true where id = v_friend_id and not cannot_come;
  elsif p_answer = 'can_come' then
    update public.travellers set cannot_come = false where id = v_friend_id and cannot_come;
    v_took_back := found;
  end if;
  -- A place answer changes nothing that friends see, so this is the reply for it too.
  v_shared := private.shared_plan(v_plan);

  -- A place that left the list while the page was open is not saved. The reply has the new list.
  if exists (select 1 from jsonb_path_query(v_shared, '$.outings[*].stops[*].id') as shown(id) where shown.id #>> '{}' = p_place_id) then
    if p_answer = 'clear' then
      delete from public.place_answers where traveller_id = v_friend_id and place_id = p_place_id;
      v_took_back := found;
    elsif p_answer in ('works', 'not_this') then
      update public.place_answers set works_for_me = (p_answer = 'works')
      where traveller_id = v_friend_id and place_id = p_place_id and works_for_me <> (p_answer = 'works');
      v_took_back := found;
      insert into public.place_answers (traveller_id, place_id, works_for_me)
      values (v_friend_id, p_place_id, p_answer = 'works') on conflict do nothing;
    end if;
  end if;
  if v_took_back then
    update public.travellers set answer_changed = true where id = v_friend_id;
  end if;
  return v_shared;
end $$;

-- "Delete my data": the name, area and answers. Works until the link expires, also when the plan is closed.
create function public.delete_friend_data(p_token text, p_friend_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans := private.lock_shared_plan(p_token);
begin
  if exists (select 1 from public.travellers where plan_id = v_plan.id and position = 1 and id::text = p_friend_id) then
    perform private.fail('invalid_answer', 400);
  end if;
  delete from public.travellers where plan_id = v_plan.id and id::text = p_friend_id;
end $$;

grant execute on function public.get_shared_plan, public.respond, public.delete_friend_data to anon;
