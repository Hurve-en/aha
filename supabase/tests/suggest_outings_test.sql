-- Every place, area and time here is made up. The final rollback removes it all.
begin;
select no_plan();

truncate public.place_travel_times, public.travel_times, public.places, public.areas cascade;

insert into public.areas (id, name, municipality, lat, lon)
select id, initcap(id), 'Testville', 10.5, 123.5
from unnest('{ana,ben,lahug,banilad,labangon,bantayan,d1,d2,d3,o1,o2,o3,u1,u2,u3,t1,t2,t3,solo,tie,six,trio,leg}'::text[]) as id;

insert into public.places (id, name, kind, lat, lon, municipality, price_pesos)
select id, initcap(id), kind, 10, 123, 'Testville', pesos
from (values
  ('mall-a', 'mall', 0), ('mall-b', 'mall', 0), ('mall-c', 'mall', 0), ('cafe-x', 'cafe', 300), ('cafe-y', 'cafe', 120),
  ('sight-known', 'attraction', 100), ('sight-unknown', 'attraction', null), ('sight-leg', 'attraction', 100),
  ('eat-known', 'restaurant', 100), ('eat-unknown', 'restaurant', null), ('eat-a', 'restaurant', 100), ('eat-B', 'restaurant', 100),
  ('play-known', 'karting', 100), ('play-unknown', 'karaoke', null), ('play-no-route', 'games', 100)
) as made_up(id, kind, pesos)
union all
select id, initcap(id), 'beach', 10, 123, 'Testville', null
from unnest('{newtown,bounty,d-near,d-fair,o-near,o-fair,u-near,u-fair,t-near,t-fair,solo-near,solo-far,tie-a,tie-B,
  six-1,six-2,six-3,six-4,six-5,six-6}'::text[]) as id;

update public.places set tags = '{groups}', island = 'Test Island', price_level = 2, price_note = '₱300 set', price_checked_on = '2026-10-29',
  osm_id = 'way/1', sources = '[{"url": "https://example.com"}]' where id = 'cafe-x';

-- Each check uses its own areas, so it only meets the places that have times from them.
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select place_id, trip.area_id, trip.minutes, place_id = 'bounty' and trip.area_id <> 'bantayan' or place_id = 'newtown' and trip.area_id = 'bantayan'
from (values
  ('mall-a', '{ana,ben}', '{10,40}'), ('mall-b', '{ana,ben}', '{25,30}'), ('mall-c', '{ana,ben}', '{45,45}'),
  ('cafe-x', '{ana,ben}', '{20,20}'), ('cafe-y', '{ana,ben}', '{30,30}'),
  ('newtown', '{lahug,banilad,labangon,bantayan}', '{29,24,34,229}'), ('bounty', '{lahug,banilad,labangon,bantayan}', '{202,197,207,193}'),
  ('d-near', '{d1,d2,d3}', '{10,10,100}'), ('d-fair', '{d1,d2,d3}', '{90,90,60}'),
  ('o-near', '{o1,o2,o3}', '{10,10,100}'), ('o-fair', '{o1,o2,o3}', '{90,90,61}'),
  ('u-near', '{u1,u2,u3}', '{5,5,70}'), ('u-fair', '{u1,u2,u3}', '{60,60,49}'),
  ('t-near', '{t1,t2,t3}', '{5,5,70}'), ('t-fair', '{t1,t2,t3}', '{60,60,50}'),
  ('solo-near', '{solo}', '{10}'), ('solo-far', '{solo}', '{200}'), ('tie-a', '{tie}', '{30}'), ('tie-B', '{tie}', '{30}'),
  ('six-6', '{six}', '{16}'), ('six-5', '{six}', '{15}'), ('six-4', '{six}', '{14}'),
  ('six-3', '{six}', '{13}'), ('six-2', '{six}', '{12}'), ('six-1', '{six}', '{11}'),
  ('sight-known', '{trio}', '{10}'), ('sight-unknown', '{trio}', '{5}'), ('sight-leg', '{leg}', '{10}')
) as made_up(place_id, area_ids, minutes), unnest(area_ids::text[], made_up.minutes::int[]) as trip(area_id, minutes);

insert into public.place_travel_times (from_place_id, to_place_id, minutes, needs_ferry) values
  ('mall-a', 'cafe-x', 5, false), ('mall-a', 'cafe-y', 20, false),
  ('mall-b', 'cafe-x', 20, true), ('mall-b', 'cafe-y', 30, false),
  ('mall-c', 'cafe-x', 2, false), ('mall-c', 'cafe-y', 1, false),
  ('cafe-x', 'mall-a', 5, false), ('cafe-x', 'mall-b', 4, false), ('cafe-x', 'mall-c', 3, false),
  ('cafe-y', 'mall-a', 9, false), ('cafe-y', 'mall-b', 8, false), ('cafe-y', 'mall-c', 7, false),
  ('sight-leg', 'eat-a', 5, false), ('sight-leg', 'eat-B', 5, false);
-- The unknown price is always nearer, so it wins wherever it is allowed.
insert into public.place_travel_times (from_place_id, to_place_id, minutes, needs_ferry)
select start, finish, case when finish like '%-unknown' then 5 else 10 end, false
from (values ('{sight-known,sight-unknown}', '{eat-known,eat-unknown}'), ('{eat-known,eat-unknown}', '{play-known,play-unknown}')) as legs(starts, finishes),
  unnest(starts::text[]) as start, unnest(finishes::text[]) as finish;

-- "mall-a+cafe-x 45" for each outing with its longest travel, best first. "moved" is added when it was moved down.
create function pg_temp.summary(answer jsonb) returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ',
    (select string_agg(stop ->> 'id', '+' order by position) from jsonb_array_elements(outing -> 'stops') with ordinality as s(stop, position)),
    outing ->> 'longest_total_minutes', case when (outing ->> 'moved_down')::boolean then 'moved' end), ', ' order by n), 'none')
  from jsonb_array_elements(answer -> 'outings') with ordinality as o(outing, n)
$$;
create function pg_temp.outings(area_ids text[], categories text[], pesos int default null) returns text
language sql as 'select pg_temp.summary(public.suggest_outings(area_ids, categories, pesos))';
create function pg_temp.reasons(area_ids text[], categories text[], pesos int default null) returns jsonb
language sql as $$select public.suggest_outings(area_ids, categories, pesos) - 'outings' - 'origins'$$;
grant execute on function pg_temp.summary, pg_temp.outings, pg_temp.reasons to anon;

-- Everything until "reset role" runs as someone who is not signed in.
set local role anon;

select is(pg_temp.outings('{ana,ben}', '{mall}'), 'mall-b 30, mall-a 40, mall-c 45', 'S1B.1 one stop: shortest longest trip first');
select is(
  (select array[outing ->> 'longest_total_minutes', outing ->> 'group_total_minutes', jsonb_array_length(outing -> 'trips')::text]
   from (select public.suggest_outings('{ana,ana,ben}', '{mall}') #> '{outings,0}' as outing) as first_outing),
  '{30,80,3}', 'S1.2 people from the same area each count in the total and get their own trip');
select is(pg_temp.outings('{trio,leg}', '{attraction}'), 'none', 'a place without a time for every person is left out');
select is(pg_temp.outings('{ana,ben}', '{mall,cafe}'), 'mall-a+cafe-x 45, mall-c+cafe-y 46, mall-b+cafe-x 50',
  'S1B.2 fair for the whole outing, and each first stop once');
select is(pg_temp.outings('{ana,ben}', '{cafe,mall}'), 'cafe-x+mall-c 23, cafe-y+mall-c 37', 'S1B.3 cafe then mall is another search');
select is(pg_temp.outings('{ana,ben}', '{mall,cafe}', 300), 'mall-a+cafe-x 45, mall-c+cafe-y 46, mall-b+cafe-x 50', 'S1B.5 exactly the price fits');
select is(pg_temp.outings('{ana,ben}', '{mall,cafe}', 299), 'mall-c+cafe-y 46, mall-a+cafe-y 60, mall-b+cafe-y 60',
  'S1B.5 a cheaper cafe farther away is found, and the lower total wins a tie');
select is(pg_temp.outings('{ana,ben}', '{mall}', 0), 'mall-b 30, mall-a 40, mall-c 45', 'S1B.6 0 means free places');
select is(public.suggest_outings('{ana,ben}', '{mall}', 0) #> '{outings,0,price_pesos}', '0'::jsonb, 'S1B.7 free is 0, not unknown');
select is(pg_temp.outings('{ana,ben}', '{mall,cafe}', 119), 'none', 'S1B.9 nothing fits');
select is(pg_temp.reasons('{ana,ben}', '{mall,cafe}', 119), '{"left_out_unknown_price": 0, "cheapest_pesos": 120, "blocked_stops": []}'::jsonb,
  'S1B.9 it says what the cheapest outing costs');
select is(pg_temp.reasons('{ana,ben}', '{mall,cafe}', 120), '{"left_out_unknown_price": 0, "cheapest_pesos": null, "blocked_stops": []}'::jsonb,
  'an answer with outings has no reason');

-- The whole answer
select is(public.suggest_outings('{ben,ana}', '{mall,cafe}', 300) #- '{outings,0}' #- '{outings,0}', '{
  "outings": [{
    "stops": [
      {"id": "mall-b", "name": "Mall-B", "category": "mall", "kind": "mall", "tags": [], "lat": 10, "lon": 123, "municipality": "Testville",
       "island": null, "price_level": null, "price_pesos": 0, "price_note": null, "price_checked_on": null, "from_previous_stop": null},
      {"id": "cafe-x", "name": "Cafe-X", "category": "cafe", "kind": "cafe", "tags": ["groups"], "lat": 10, "lon": 123, "municipality": "Testville",
       "island": "Test Island", "price_level": 2, "price_pesos": 300, "price_note": "₱300 set", "price_checked_on": "2026-10-29",
       "from_previous_stop": {"minutes": 20, "needs_ferry": true}}
    ],
    "trips": [
      {"to_first_stop": {"minutes": 30, "needs_ferry": false}, "total_minutes": 50},
      {"to_first_stop": {"minutes": 25, "needs_ferry": false}, "total_minutes": 45}
    ],
    "longest_total_minutes": 50, "group_total_minutes": 95, "moved_down": false, "needs_ferry": true, "price_pesos": 300
  }],
  "origins": [
    {"area_id": "ben", "name": "Ben", "lat": 10.5, "lon": 123.5},
    {"area_id": "ana", "name": "Ana", "lat": 10.5, "lon": 123.5}
  ],
  "left_out_unknown_price": 0, "cheapest_pesos": null, "blocked_stops": []
}'::jsonb, 'S1B.11 the answer has exactly the agreed fields, and a ferry between stops is not on anyone''s own trip');

-- S1B.14
select is(pg_temp.outings('{lahug,banilad,labangon,bantayan}', '{beach}'), 'newtown 229, bounty 207 moved', 'S1B.14 one friend far away');
select is(jsonb_path_query_array(public.suggest_outings('{lahug,banilad,labangon,bantayan}', '{beach}'), '$.outings[*].trips[*].to_first_stop.needs_ferry'),
  '[false, false, false, true, true, true, true, false]'::jsonb, 'each person has their own ferry mark');
select is(pg_temp.outings('{d1,d2,d3}', '{beach}'), 'd-fair 90, d-near 100', 'S1B.14 exactly double stays');
select is(pg_temp.outings('{o1,o2,o3}', '{beach}'), 'o-near 100, o-fair 90 moved', 'one minute more than double is moved down');
select is(pg_temp.outings('{u1,u2,u3}', '{beach}'), 'u-fair 60, u-near 70', 'more than double, but 1 minute under 30 per person, stays');
select is(pg_temp.outings('{t1,t2,t3}', '{beach}'), 't-near 70, t-fair 60 moved', 'more than double and exactly 30 per person is moved down');
select is(pg_temp.outings('{solo}', '{beach}'), 'solo-near 10, solo-far 200', 'one that would be last anyway is not marked');

-- S1B.10 and ties
select is(pg_temp.outings('{six}', '{beach}'), 'six-1 11, six-2 12, six-3 13, six-4 14, six-5 15', 'S1B.10 six matches give the best 5');
select is(pg_temp.outings('{tie}', '{beach}'), 'tie-B 30, tie-a 30', 'S1B.10 two matches give 2, and a full tie is decided by id, byte by byte');
select is(pg_temp.outings('{leg}', '{attraction,restaurant}'), 'sight-leg+eat-B 15', 'a tie between second stops is decided by id too');

-- S1B.7. With a price, an unknown price in any position would give a shorter outing than the expected one.
select is(pg_temp.outings('{trio}', '{attraction,restaurant,games}'),
  'sight-unknown+eat-unknown+play-unknown 15, sight-known+eat-unknown+play-unknown 20', 'S1B.7 without a price, unknown prices can appear');
select is(jsonb_path_query_array(public.suggest_outings('{trio}', '{attraction,restaurant,games}'), '$.outings[0].stops[2].*') @> '["games", "karaoke"]',
  true, 'S1.8 a kind of games has the games category and says its kind');
select is(public.suggest_outings('{trio}', '{attraction,restaurant,games}') #> '{outings,1,price_pesos}', 'null'::jsonb,
  'S1B.7 one unknown price makes the total unknown');
select is(pg_temp.reasons('{trio}', '{attraction,restaurant,games}'), '{"left_out_unknown_price": 0, "cheapest_pesos": null, "blocked_stops": []}'::jsonb,
  'nothing is left out without a price');
select is(pg_temp.outings('{trio}', '{attraction,restaurant,games}', 300), 'sight-known+eat-known+play-known 30', 'S1B.7 no unknown price at any stop');
select is(pg_temp.reasons('{trio}', '{attraction,restaurant,games}', 300), '{"left_out_unknown_price": 3, "cheapest_pesos": null, "blocked_stops": []}'::jsonb,
  'S1B.7 unknown prices are counted once for each place');
select is(pg_temp.outings('{trio}', '{attraction,restaurant,games}', 299), 'none', 'three stops share one price');
select is(pg_temp.reasons('{lahug}', '{mall,beach}', 500), '{"left_out_unknown_price": 20, "cheapest_pesos": null, "blocked_stops": [{"category": "beach", "reason": "no_known_price"}]}'::jsonb,
  'S1B.9 a stop without any known price is named');

reset role;
update public.places set is_active = false where kind = 'cafe' or id = 'mall-a';
set local role anon;
select is(pg_temp.outings('{ana,ben}', '{mall}'), 'mall-b 30, mall-c 45', 'a closed place is not suggested');
select results_eq('select category, place_count from public.list_categories()',
  $$values ('attraction', 3), ('beach', 20), ('games', 3), ('restaurant', 4)$$,
  'S1.8 kinds of games count together, and categories under 3 active places are hidden');
select is(pg_temp.reasons('{ana,ben}', '{mall,cafe}'), '{"left_out_unknown_price": 0, "cheapest_pesos": null, "blocked_stops": [{"category": "cafe", "reason": "no_match"}]}'::jsonb,
  'a stop with only closed places is named');
select is(pg_temp.reasons('{ana,ben}', '{cafe,mall,beach}', 500) -> 'blocked_stops',
  '[{"category": "cafe", "reason": "no_match"}, {"category": "beach", "reason": "no_known_price"}]'::jsonb, 'every blocked stop is named, in the picked order');
reset role;
update public.places set is_active = true;

-- Places to leave out, which only the database can ask for.
create function pg_temp.ranked(area_ids text[], categories text[], pesos int, left_out text[]) returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', array_to_string(place_ids, '+'), longest_minutes, case when moved_down then 'moved' end), ', ' order by n), 'none')
  from private.rank_outings(area_ids, categories, pesos, 5, left_out) with ordinality as r(place_ids, longest_minutes, group_minutes, moved_down, n)
$$;
select is(pg_temp.ranked('{ana,ben}', '{mall,cafe}', null, '{mall-a}'), 'mall-c+cafe-y 46, mall-b+cafe-x 50', 'a first stop can be left out');
select is(pg_temp.ranked('{ana,ben}', '{mall,cafe}', null, '{cafe-x}'), 'mall-c+cafe-y 46, mall-a+cafe-y 60, mall-b+cafe-y 60', 'a later stop can be left out');
select is(pg_temp.ranked('{ana,ben}', '{mall,cafe}', 299, '{cafe-y}'), 'none', 'the price uses only the places that are left');
select is(pg_temp.ranked('{lahug,banilad,labangon,bantayan}', '{beach}', null, '{newtown}'), 'bounty 207', 'a place that is left out does not move others down');
select is(pg_temp.ranked('{ana,ben}', '{mall}', null, null), 'mall-b 30, mall-a 40, mall-c 45', 'null leaves nothing out');
select is(private.explain_outings('{mall,cafe}', 299, '{cafe-y}'), '{"left_out_unknown_price": 0, "cheapest_pesos": 300, "blocked_stops": []}'::jsonb,
  'the cheapest price ignores places that are left out');
select is(private.explain_outings('{mall,cafe}', null, '{cafe-x,cafe-y}') -> 'blocked_stops', '[{"category": "cafe", "reason": "no_match"}]'::jsonb,
  'a stop is blocked when all its places are left out');
select is(private.explain_outings('{games}', 100, '{play-unknown}') -> 'left_out_unknown_price', '0'::jsonb, 'a place that is left out is not counted as an unknown price');
select is(private.explain_outings('{games}', 100, null), '{"left_out_unknown_price": 1, "cheapest_pesos": null, "blocked_stops": []}'::jsonb, 'null leaves nothing out here either');

select throws_ok(query, '23514', null, 'refused: ' || query)
from unnest(array[
  $$update public.places set kind = 'museum' where id = 'mall-a'$$,
  $$update public.places set price_pesos = -1 where id = 'mall-a'$$,
  $$update public.places set price_pesos = 100000 where id = 'mall-a'$$,
  'update public.place_travel_times set minutes = 0',
  $$insert into public.place_travel_times values ('mall-a', 'mall-a', 1, false)$$
]) as query;

select * from finish();
rollback;
