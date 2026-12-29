-- "Anything": one stop of any kind. It shows the fairest place of each kind, so the list isn't five restaurants.
-- The app asks for it with the word "anything" instead of a category. No place has that category.

create or replace function private.check_outing_input(p_area_ids text[], p_categories text[], p_budget_pesos int) returns void
language plpgsql set search_path = '' as $$
begin
  if coalesce(cardinality(p_area_ids), 0) not between 1 and 10 then
    perform private.fail('invalid_group_size', 400);
  end if;
  if exists (
    select 1 from unnest(p_area_ids) as requested(id)
    where not exists (select 1 from public.areas a where a.id = requested.id and a.is_active)
  ) then
    perform private.fail('unknown_area', 400);
  end if;
  -- A nested list, or one that doesn't start at 1, would make p_categories[1] null.
  if coalesce(cardinality(p_categories), 0) not between 1 and 3
    or array_ndims(p_categories) <> 1 or array_lower(p_categories, 1) <> 1
    or cardinality(p_categories) <> (select count(distinct category) from unnest(p_categories) as picked(category))
    or ('anything' = any (p_categories) and cardinality(p_categories) > 1) then
    perform private.fail('invalid_stops', 400);
  end if;
  if p_categories <> '{anything}' and exists (
    select 1 from unnest(p_categories) as picked(category)
    where not exists (select 1 from public.places p where p.category = picked.category)
  ) then
    perform private.fail('unknown_category', 400);
  end if;
  if p_budget_pesos not between 0 and 99999 then
    perform private.fail('invalid_budget', 400);
  end if;
end $$;

-- The first place of each kind's own ranking. The far-friend rule then compares it with every possible place, of any kind.
create function private.fairest_of_each_kind(p_area_ids text[], p_budget_pesos int, p_left_out text[])
returns table (place_ids text[], longest_minutes int, group_minutes int, far_for_most boolean)
language plpgsql stable set search_path = '' as $$
begin
  return query
  select fairest.place_ids, fairest.longest_minutes, fairest.group_minutes,
    private.is_far_for_most(fairest.group_minutes, min(lowest.minutes) over (), cardinality(p_area_ids))
  from (select distinct category from public.places where is_active) as kind
  cross join lateral private.rank_outings(p_area_ids, array[kind.category], p_budget_pesos, 1, p_left_out) as fairest
  cross join lateral private.lowest_group_minutes(p_area_ids, array[kind.category], p_budget_pesos, p_left_out) as lowest(minutes);
end $$;

-- The only ranking for outings. moved_down is true only if the rule put another outing above this one.
create or replace function private.rank_outings(
  p_area_ids text[], p_categories text[], p_budget_pesos int, p_count int, p_left_out text[] default '{}'
) returns table (place_ids text[], longest_minutes int, group_minutes int, moved_down boolean)
language sql stable set search_path = '' as $$
  select place_ids, longest_minutes, group_minutes, far_for_most and position > position_without_rule
  from (
    select *,
      row_number() over (order by longest_minutes, group_minutes, place_ids collate "C") as position_without_rule,
      row_number() over (order by far_for_most, longest_minutes, group_minutes, place_ids collate "C") as position
    from (
      select * from private.possible_outings(p_area_ids, p_categories, p_budget_pesos, p_count, coalesce(p_left_out, '{}'))
      where p_categories <> '{anything}'
      union all
      select * from private.fairest_of_each_kind(p_area_ids, p_budget_pesos, coalesce(p_left_out, '{}'))
      where p_categories = '{anything}'
    ) as possible
  ) as ranked
  order by position
  limit p_count
$$;

-- What the app says about the price and about an empty answer. p_left_out works as in rank_outings.
create or replace function private.explain_outings(p_categories text[], p_budget_pesos int, p_left_out text[] default '{}') returns jsonb
language sql stable set search_path = '' as $$
  with stops as (
    select picked.category, picked.position, count(p.id) as places, count(p.price_pesos) as prices, min(p.price_pesos) as cheapest
    from unnest(p_categories) with ordinality as picked(category, position)
    left join public.places p on picked.category in (p.category, 'anything') and p.is_active and p.id <> all (coalesce(p_left_out, '{}'))
    group by picked.category, picked.position
  )
  select jsonb_build_object(
    'left_out_unknown_price', case when p_budget_pesos is null then 0 else sum(places - prices) end,
    'cheapest_pesos', case when min(prices) > 0 and sum(cheapest) > p_budget_pesos then sum(cheapest) end,
    'blocked_stops', coalesce(
      jsonb_agg(
        jsonb_build_object('category', category, 'reason', case when places = 0 then 'no_match' else 'no_known_price' end)
        order by position
      ) filter (where places = 0 or (p_budget_pesos is not null and prices = 0)), '[]'))
  from stops
$$;
