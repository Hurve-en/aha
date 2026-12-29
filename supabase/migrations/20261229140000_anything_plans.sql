-- A saved "Anything" plan can decline a place of any kind. Only the check on p_place_ids changed.

create or replace function public.decline_places(p_plan_id uuid, p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
  v_declined text[] := private.declined_ids(p_plan_id);
  v_new text[];
begin
  if coalesce(cardinality(p_place_ids), 0) not between 1 and 15 or exists (
    select 1 from unnest(p_place_ids) as asked(id)
    where not exists (
      select 1 from public.places p where p.id = asked.id and (p.category = any (v_plan.categories) or v_plan.categories = '{anything}')
    )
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
