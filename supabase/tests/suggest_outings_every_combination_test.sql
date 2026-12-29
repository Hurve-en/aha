-- rank_outings skips outings that can't be shown. This compares it with a plain query that tries every combination.
begin;
select plan(3);

truncate public.place_travel_times, public.travel_times, public.places, public.areas cascade;
select setseed(0.5);
insert into public.areas (id, name, municipality, lat, lon)
select 'area-' || n, 'Area ' || n, 'Testville', 10, 123 from generate_series(1, 8) as n;
insert into public.places (id, name, kind, lat, lon, municipality, price_pesos)
select kind || '-' || n, kind || ' ' || n, kind, 10, 123, 'Testville', case when random() < 0.8 then floor(random() * 6) * 50 end
from unnest('{mall,cafe,beach}'::text[]) as kind, generate_series(1, 9) as n;
-- Areas 7 and 8 and the places 1 to 6 of each kind are in a far town, so outings are often moved down.
-- Few different times, so ties are common.
insert into public.travel_times
select p.id, a.id, 1 + floor(random() * 6) * 10 + case when (a.id >= 'area-7') = (p.id ~ '-[1-6]$') then 0 when a.id >= 'area-7' then 170 else 150 end, false
from public.places p, public.areas a;
insert into public.place_travel_times
select a.id, b.id, 1 + floor(random() * 5) * 5, false from public.places a, public.places b where a.id <> b.id;

create function pg_temp.every_combination(p_area_ids text[], p_categories text[], p_pesos int, p_left_out text[])
returns table (place_ids text[], longest_minutes int, group_minutes int, moved_down boolean) language sql stable as $$
  with recursive walk as (
    select array[id] as ids, 0 as between_minutes, price_pesos as pesos from public.places
    where category = p_categories[1] and id <> all (p_left_out)
    union all
    select walk.ids || p.id, walk.between_minutes + leg.minutes, walk.pesos + p.price_pesos
    from walk
    join public.places p on p.category = p_categories[cardinality(walk.ids) + 1] and p.id <> all (p_left_out)
    join public.place_travel_times leg on leg.from_place_id = walk.ids[cardinality(walk.ids)] and leg.to_place_id = p.id
  ), outings as (
    select walk.ids, max(t.minutes) + between_minutes as longest, (sum(t.minutes) + count(*) * between_minutes)::int as total
    from walk cross join unnest(p_area_ids) as a(id) join public.travel_times t on t.place_id = walk.ids[1] and t.area_id = a.id
    where cardinality(walk.ids) = cardinality(p_categories) and (p_pesos is null or pesos <= p_pesos)
    group by walk.ids, between_minutes
  ), best as (
    select distinct on (ids[1]) *,
      total > 2 * min(total) over () and total - min(total) over () >= 30 * cardinality(p_area_ids) as far
    from outings order by ids[1], longest, ids collate "C"
  )
  select ids, longest, total,
    far and exists (select 1 from best b where not b.far and (b.longest, b.total, b.ids collate "C") > (best.longest, best.total, best.ids collate "C"))
  from best order by far, longest, total, ids collate "C" limit 5
$$;

create temp table searches as
select area_ids, categories, pesos, left_out,
  (select jsonb_agg(r) from private.rank_outings(area_ids, categories, pesos, 5, left_out) as r) as ranked,
  (select jsonb_agg(e) from pg_temp.every_combination(area_ids, categories, pesos, left_out) as e) as expected
from (values ('{area-1}'::text[]), ('{area-1,area-2,area-7}'), ('{area-2,area-3,area-4,area-8}'), ('{area-5,area-5,area-6}'),
    ('{area-1,area-2,area-3,area-4,area-5,area-6,area-7,area-8}')) as g(area_ids),
  (values ('{mall}'::text[]), ('{mall,cafe}'), ('{beach,mall}'), ('{mall,cafe,beach}'), ('{beach,cafe,mall}')) as c(categories),
  (values (null), (0), (100), (200), (350)) as b(pesos),
  (values ('{}'::text[]), ('{mall-1,mall-9,cafe-2,beach-3}')) as l(left_out);

select is_empty('select * from searches where ranked is distinct from expected', 'the same outings, order and marks as trying every combination');
-- Otherwise the comparison could pass without meeting the difficult cases.
select cmp_ok((select count(*) from searches where ranked @> '[{"moved_down": true}]'), '>=', 20::bigint, 'enough searches move an outing down');
select cmp_ok((select count(*) from searches where ranked is null), '>=', 1::bigint, 'some searches find nothing');

select * from finish();
rollback;
