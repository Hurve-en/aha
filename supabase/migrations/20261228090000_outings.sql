alter table public.places drop constraint places_kind_check;
alter table public.places add constraint places_kind_check
  check (kind in ('restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction', 'mall'));
alter table public.places add column price_pesos int check (price_pesos between 0 and 99999);

-- Both directions, because one-way streets make them differ.
create table public.place_travel_times (
  from_place_id text not null references public.places on delete cascade,
  to_place_id text not null references public.places on delete cascade,
  minutes smallint not null check (minutes >= 1),
  needs_ferry boolean not null,
  primary key (from_place_id, to_place_id),
  check (from_place_id <> to_place_id)
);
alter table public.place_travel_times enable row level security;

create function private.check_outing_input(p_area_ids text[], p_categories text[], p_budget_pesos int) returns void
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
    or cardinality(p_categories) <> (select count(distinct category) from unnest(p_categories) as picked(category)) then
    perform private.fail('invalid_stops', 400);
  end if;
  if exists (
    select 1 from unnest(p_categories) as picked(category)
    where not exists (select 1 from public.places p where p.category = picked.category)
  ) then
    perform private.fail('unknown_category', 400);
  end if;
  if p_budget_pesos not between 0 and 99999 then
    perform private.fail('invalid_budget', 400);
  end if;
end $$;

-- What the cheapest outing costs, whatever the travel. Null as soon as one category has no known price.
create function private.cheapest_pesos(p_categories text[], p_left_out text[] default '{}') returns int
language sql stable set search_path = '' as $$
  select case when count(cheapest) = cardinality(p_categories) then coalesce(sum(cheapest), 0)::int end
  from (
    select (
      select min(p.price_pesos) from public.places p
      where p.category = picked.category and p.is_active and p.id <> all (p_left_out)
    ) as cheapest
    from unnest(p_categories) as picked(category)
  ) as per_category
$$;

-- The quickest way to go on from one place within the price. Travel between stops is the same for everyone,
-- so this doesn't depend on the group. It tries nearer places first and stops when no farther one can win.
create function private.rest_of_outing(
  p_from text, p_categories text[], p_budget_pesos int, p_left_out text[], out place_ids text[], out minutes int
) language plpgsql stable set search_path = '' as $$
declare
  v_later text[] := p_categories[2:];
  v_pesos_for_next int := p_budget_pesos - private.cheapest_pesos(v_later, p_left_out);
  v_next record;
  v_rest record;
  v_minutes int;
  v_place_ids text[];
begin
  if cardinality(p_categories) = 0 then
    place_ids := '{}';
    minutes := 0;
    return;
  end if;
  for v_next in
    select p.id, leg.minutes, p.price_pesos
    from public.place_travel_times leg
    join public.places p on p.id = leg.to_place_id
    where leg.from_place_id = p_from and p.category = p_categories[1] and p.is_active and p.id <> all (p_left_out)
      and (p_budget_pesos is null or p.price_pesos <= v_pesos_for_next)
    order by leg.minutes, p.id collate "C"
  loop
    -- Every leg takes at least 1 minute.
    exit when v_next.minutes + cardinality(v_later) > minutes;
    v_rest := private.rest_of_outing(v_next.id, v_later, p_budget_pesos - v_next.price_pesos, p_left_out);
    continue when v_rest.place_ids is null;
    v_minutes := v_next.minutes + v_rest.minutes;
    v_place_ids := v_next.id || v_rest.place_ids;
    if minutes is null or v_minutes < minutes or (v_minutes = minutes and v_place_ids < place_ids collate "C") then
      minutes := v_minutes;
      place_ids := v_place_ids;
    end if;
  end loop;
end $$;

-- The first stops everyone can reach and that leave enough money for the later stops.
create function private.first_stops(p_area_ids text[], p_categories text[], p_budget_pesos int, p_left_out text[])
returns table (id text, price_pesos int, longest_minutes int, group_minutes int)
language sql stable set search_path = '' as $$
  select p.id, p.price_pesos, max(t.minutes)::int, sum(t.minutes)::int
  from public.places p
  cross join unnest(p_area_ids) as a(area_id)
  left join public.travel_times t on t.place_id = p.id and t.area_id = a.area_id
  where p.is_active and p.category = p_categories[1] and p.id <> all (p_left_out)
    and (p_budget_pesos is null
      or p.price_pesos <= p_budget_pesos - (select private.cheapest_pesos(p_categories[2:], p_left_out)))
  group by p.id
  having count(t.minutes) = cardinality(p_area_ids)
$$;

-- The lowest total for the group in any possible outing, not only the shown ones. Null if there is none.
create function private.lowest_group_minutes(p_area_ids text[], p_categories text[], p_budget_pesos int, p_left_out text[])
returns int language plpgsql stable set search_path = '' as $$
declare
  v_people int := cardinality(p_area_ids);
  v_later_legs int := cardinality(p_categories) - 1;
  v_first record;
  v_lowest int;
begin
  for v_first in
    select * from private.first_stops(p_area_ids, p_categories, p_budget_pesos, p_left_out) order by group_minutes
  loop
    exit when v_first.group_minutes + v_people * v_later_legs >= v_lowest;
    v_lowest := least(v_lowest, v_first.group_minutes + v_people * (
      select minutes from private.rest_of_outing(v_first.id, p_categories[2:], p_budget_pesos - v_first.price_pesos, p_left_out)));
  end loop;
  return v_lowest;
end $$;

-- True for an outing that is hard on nearly everyone, usually to help one person who is far away.
create function private.is_far_for_most(p_group_minutes int, p_lowest_minutes int, p_people int) returns boolean
language sql immutable set search_path = '' as $$
  select p_group_minutes > 2 * p_lowest_minutes and p_group_minutes - p_lowest_minutes >= 30 * p_people
$$;

-- The best outing for each first stop, fairest first stops first. It leaves out only what can't be among the best
-- p_count, so the caller still has to sort. Outings that are far for most go below all others.
create function private.possible_outings(p_area_ids text[], p_categories text[], p_budget_pesos int, p_count int, p_left_out text[])
returns table (place_ids text[], longest_minutes int, group_minutes int, far_for_most boolean)
language plpgsql stable set search_path = '' as $$
declare
  v_people int := cardinality(p_area_ids);
  v_later_legs int := cardinality(p_categories) - 1;
  v_lowest int := private.lowest_group_minutes(p_area_ids, p_categories, p_budget_pesos, p_left_out);
  v_all_longest int[] := '{}'::int[];
  v_near_longest int[] := '{}'::int[]; -- without the ones that are far for most
  v_first record;
  v_rest record;
begin
  for v_first in
    select * from private.first_stops(p_area_ids, p_categories, p_budget_pesos, p_left_out)
    order by longest_minutes, group_minutes, id collate "C"
  loop
    -- p_count better ones that aren't far for most: nothing after this can be shown.
    exit when v_first.longest_minutes + v_later_legs
      > (select f.minutes from unnest(v_near_longest) as f(minutes) order by f.minutes offset p_count - 1 limit 1);
    -- Far for most even with the shortest legs, and p_count better ones of any kind: this one can't be shown.
    continue when private.is_far_for_most(v_first.group_minutes + v_people * v_later_legs, v_lowest, v_people)
      and v_first.longest_minutes + v_later_legs
        > (select f.minutes from unnest(v_all_longest) as f(minutes) order by f.minutes offset p_count - 1 limit 1);
    v_rest := private.rest_of_outing(v_first.id, p_categories[2:], p_budget_pesos - v_first.price_pesos, p_left_out);
    continue when v_rest.place_ids is null;
    place_ids := v_first.id || v_rest.place_ids;
    longest_minutes := v_first.longest_minutes + v_rest.minutes;
    group_minutes := v_first.group_minutes + v_people * v_rest.minutes;
    far_for_most := private.is_far_for_most(group_minutes, v_lowest, v_people);
    v_all_longest := v_all_longest || longest_minutes;
    if not far_for_most then
      v_near_longest := v_near_longest || longest_minutes;
    end if;
    return next;
  end loop;
end $$;

-- The only ranking for outings. moved_down is true only if the rule put another outing above this one.
create function private.rank_outings(
  p_area_ids text[], p_categories text[], p_budget_pesos int, p_count int, p_left_out text[] default '{}'
) returns table (place_ids text[], longest_minutes int, group_minutes int, moved_down boolean)
language sql stable set search_path = '' as $$
  select place_ids, longest_minutes, group_minutes, far_for_most and position > position_without_rule
  from (
    select *,
      row_number() over (order by longest_minutes, group_minutes, place_ids collate "C") as position_without_rule,
      row_number() over (order by far_for_most, longest_minutes, group_minutes, place_ids collate "C") as position
    from private.possible_outings(p_area_ids, p_categories, p_budget_pesos, p_count, coalesce(p_left_out, '{}'))
  ) as ranked
  order by position
  limit p_count
$$;

create function private.outing_json(p_place_ids text[], p_area_ids text[]) returns jsonb
language sql stable set search_path = '' as $$
  with stops as (
    select s.stop, p, leg.minutes, leg.needs_ferry
    from unnest(p_place_ids) with ordinality as s(id, stop)
    join public.places p using (id)
    left join public.place_travel_times leg on leg.from_place_id = p_place_ids[s.stop - 1] and leg.to_place_id = s.id
  ), travel_between as (
    select coalesce(sum(minutes), 0)::int as minutes, coalesce(bool_or(needs_ferry), false) as needs_ferry,
      case when count((p).price_pesos) = count(*) then sum((p).price_pesos)::int end as price_pesos,
      jsonb_agg(jsonb_build_object(
        'id', (p).id, 'name', (p).name, 'category', (p).category, 'kind', (p).kind, 'tags', (p).tags,
        'lat', (p).lat, 'lon', (p).lon, 'municipality', (p).municipality, 'island', (p).island,
        'price_level', (p).price_level, 'price_pesos', (p).price_pesos,
        'price_note', (p).price_note, 'price_checked_on', (p).price_checked_on,
        'from_previous_stop', case when stop > 1 then jsonb_build_object('minutes', minutes, 'needs_ferry', needs_ferry) end
      ) order by stop) as stops
    from stops
  )
  select jsonb_build_object(
    'stops', b.stops,
    'trips', jsonb_agg(jsonb_build_object(
      'to_first_stop', jsonb_build_object('minutes', t.minutes, 'needs_ferry', t.needs_ferry),
      'total_minutes', t.minutes + b.minutes) order by a.position),
    'longest_total_minutes', max(t.minutes) + b.minutes,
    'group_total_minutes', sum(t.minutes) + count(*) * b.minutes,
    'needs_ferry', bool_or(t.needs_ferry) or b.needs_ferry,
    'price_pesos', b.price_pesos)
  from travel_between b
  cross join unnest(p_area_ids) with ordinality as a(area_id, position)
  join public.travel_times t on t.place_id = p_place_ids[1] and t.area_id = a.area_id
  group by b.minutes, b.needs_ferry, b.price_pesos, b.stops
$$;

-- What the app says about the price and about an empty answer. p_left_out works as in rank_outings.
create function private.explain_outings(p_categories text[], p_budget_pesos int, p_left_out text[] default '{}') returns jsonb
language sql stable set search_path = '' as $$
  with stops as (
    select picked.category, picked.position, count(p.id) as places, count(p.price_pesos) as prices
    from unnest(p_categories) with ordinality as picked(category, position)
    left join public.places p on p.category = picked.category and p.is_active and p.id <> all (coalesce(p_left_out, '{}'))
    group by picked.category, picked.position
  )
  select jsonb_build_object(
    'left_out_unknown_price', case when p_budget_pesos is null then 0 else sum(places - prices) end,
    'cheapest_pesos', (
      select cheapest from private.cheapest_pesos(p_categories, coalesce(p_left_out, '{}')) as cheapest where cheapest > p_budget_pesos),
    'blocked_stops', coalesce(
      jsonb_agg(
        jsonb_build_object('category', category, 'reason', case when places = 0 then 'no_match' else 'no_known_price' end)
        order by position
      ) filter (where places = 0 or (p_budget_pesos is not null and prices = 0)), '[]'))
  from stops
$$;

create function public.suggest_outings(p_area_ids text[], p_categories text[], p_budget_pesos int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_outing_input(p_area_ids, p_categories, p_budget_pesos);
  return jsonb_build_object(
    'outings', (
      select coalesce(jsonb_agg(private.outing_json(place_ids, p_area_ids) || jsonb_build_object('moved_down', moved_down) order by position), '[]')
      from private.rank_outings(p_area_ids, p_categories, p_budget_pesos, 5)
        with ordinality as r(place_ids, longest_minutes, group_minutes, moved_down, position)),
    'origins', (
      select jsonb_agg(jsonb_build_object('area_id', a.id, 'name', a.name, 'lat', a.lat, 'lon', a.lon) order by requested.position)
      from unnest(p_area_ids) with ordinality as requested(id, position)
      join public.areas a using (id))
  ) || private.explain_outings(p_categories, p_budget_pesos);
end $$;

-- Only the functions may read places and times. Otherwise one short request can nest them and return megabytes.
alter function public.suggest_places(text[], text, int) security definer;
alter function public.list_categories() security definer;
drop policy "Anyone can read places" on public.places;
drop policy "Anyone can read travel times" on public.travel_times;
revoke select on public.places, public.travel_times from anon, authenticated;
revoke execute on function private.fail, private.check_request_input, private.rank_places, private.suggested_place from anon, authenticated;
revoke usage on schema private from anon, authenticated;
grant execute on function public.suggest_outings to anon, authenticated;
