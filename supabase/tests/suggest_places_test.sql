-- Every place, area and time here is made up. The final rollback removes it all.
begin;
select plan(27);

truncate public.place_travel_times, public.travel_times, public.places, public.areas;

-- Each check uses its own areas, so it only meets the places that have times from them.
insert into public.areas (id, name, municipality, island, lat, lon)
select id, initcap(id), 'Testville', case when id in ('bridge', 'islet') then 'Test Island' end, 10.5, 123.5
from unnest(array['north', 'south', 'tie', 'four', 'one', 'nowhere', 'market', 'bridge', 'islet', 'fun']) as id;

insert into public.places (id, name, kind, lat, lon, municipality, price_level, is_active) values
  ('place-a', 'Place A', 'restaurant', 10, 123, 'Testville', 1, true),
  ('place-b', 'Place B', 'restaurant', 10, 123, 'Testville', 1, true),
  ('place-c', 'Place C', 'restaurant', 10, 123, 'Testville', 1, true),
  ('closed', 'Closed', 'restaurant', 10, 123, 'Testville', 1, false),
  ('south-only', 'South Only', 'restaurant', 10, 123, 'Testville', 1, true),
  ('tie-a', 'Tie A', 'restaurant', 10, 123, 'Testville', 1, true),
  ('tie-B', 'Tie B', 'restaurant', 10, 123, 'Testville', 1, true),
  ('four-1', 'Four 1', 'restaurant', 10, 123, 'Testville', 1, true),
  ('four-2', 'Four 2', 'restaurant', 10, 123, 'Testville', 1, true),
  ('four-3', 'Four 3', 'restaurant', 10, 123, 'Testville', 1, true),
  ('four-4', 'Four 4', 'restaurant', 10, 123, 'Testville', 1, true),
  ('only-one', 'Only One', 'restaurant', 10, 123, 'Testville', 1, true),
  ('level-1', 'Level 1', 'restaurant', 10, 123, 'Testville', 1, true),
  ('level-2', 'Level 2', 'restaurant', 10, 123, 'Testville', 2, true),
  ('level-3', 'Level 3', 'restaurant', 10, 123, 'Testville', 3, true),
  ('level-4', 'Level 4', 'restaurant', 10, 123, 'Testville', 4, true),
  ('no-price', 'No Price', 'restaurant', 10, 123, 'Testville', null, true),
  ('no-price-no-route', 'No Price No Route', 'restaurant', 10, 123, 'Testville', null, true),
  ('arcade', 'Arcade', 'games', 10, 123, 'Testville', 1, true),
  ('kart-track', 'Kart Track', 'karting', 10, 123, 'Testville', 3, true),
  ('song-room', 'Song Room', 'karaoke', 10, 123, 'Testville', 2, true),
  ('cafe-1', 'Cafe 1', 'cafe', 10, 123, 'Testville', 1, true),
  ('cafe-2', 'Cafe 2', 'cafe', 10, 123, 'Testville', 1, true),
  ('sight-1', 'Sight 1', 'attraction', 10, 123, 'Testville', 1, true),
  ('sight-2', 'Sight 2', 'attraction', 10, 123, 'Testville', 1, true),
  ('sight-closed', 'Sight Closed', 'attraction', 10, 123, 'Testville', 1, false);

insert into public.places (id, name, kind, tags, lat, lon, municipality, island, price_level, price_note, price_checked_on, osm_id, sources) values
  ('resort', 'Resort', 'beach', '{swimming,groups}', 10.25, 123.75, 'Testville', 'Test Island', 2, '₱250 entrance', '2026-10-29', 'way/1', '[{"url": "https://example.com"}]');

insert into public.travel_times (area_id, place_id, minutes, needs_ferry) values
  ('north', 'place-a', 20, false), ('south', 'place-a', 50, false),
  ('north', 'place-b', 40, false), ('south', 'place-b', 40, false),
  ('north', 'place-c', 10, false), ('south', 'place-c', 40, false),
  ('north', 'closed', 1, false), ('south', 'closed', 1, false),
  ('south', 'south-only', 5, false),
  ('tie', 'tie-a', 30, false), ('tie', 'tie-B', 30, false),
  ('four', 'four-4', 40, false), ('four', 'four-3', 30, false), ('four', 'four-2', 20, false), ('four', 'four-1', 10, false),
  ('one', 'only-one', 10, false),
  ('market', 'level-4', 5, false), ('market', 'level-1', 10, false), ('market', 'no-price', 15, false),
  ('market', 'level-2', 20, false), ('market', 'level-3', 30, false),
  ('bridge', 'resort', 30, false), ('islet', 'resort', 90, true),
  ('fun', 'arcade', 30, false), ('fun', 'kart-track', 10, false), ('fun', 'song-room', 20, false);

create function pg_temp.suggested(area_ids text[], budget int default null, category text default 'restaurant') returns text
language sql as $$
  select coalesce(string_agg(place ->> 'id', ' ' order by n), '')
  from jsonb_array_elements(public.suggest_places(area_ids, category, budget) -> 'places') with ordinality as p(place, n)
$$;
grant execute on function pg_temp.suggested to anon;

-- Everything below runs as someone who is not signed in.
set local role anon;

-- S1.1
select is(pg_temp.suggested('{north,south}'), 'place-c place-b place-a', 'S1.1 shortest longest trip first, then lower total');
select is(pg_temp.suggested('{tie}'), 'tie-B tie-a', 'a full tie is decided by id, byte by byte, so capitals come first');
select is(pg_temp.suggested('{south}'), 'south-only place-b place-c', 'a place is suggested where it has a time');
select is(pg_temp.suggested('{north,north,south}'), 'place-c place-b place-a', 'a place without a time for every person is left out');

-- S1.2
select is(pg_temp.suggested('{north}'), 'place-c place-a place-b', 'S1.2 one area: shortest trip first');
select is(pg_temp.suggested('{north,north,north}'), 'place-c place-a place-b', 'S1.2 three people in one area get the same order');
select is(
  (select array[place ->> 'longest_trip_minutes', place ->> 'total_trip_minutes', jsonb_array_length(place -> 'trips')::text]
   from (select public.suggest_places('{north,north,north}', 'restaurant') #> '{places,0}' as place) as first_place),
  '{10,30,3}', 'people from the same area each count in the total and get their own trip');

-- S1.3, and the whole response
select is(public.suggest_places('{islet,bridge}', 'beach'), '{
  "places": [{
    "id": "resort", "name": "Resort", "category": "beach", "kind": "beach", "tags": ["swimming", "groups"],
    "lat": 10.25, "lon": 123.75, "municipality": "Testville", "island": "Test Island",
    "price_level": 2, "price_note": "₱250 entrance", "price_checked_on": "2026-10-29",
    "longest_trip_minutes": 90, "total_trip_minutes": 120, "needs_ferry": true,
    "trips": [{"minutes": 90, "needs_ferry": true}, {"minutes": 30, "needs_ferry": false}]
  }],
  "origins": [
    {"area_id": "islet", "name": "Islet", "lat": 10.5, "lon": 123.5},
    {"area_id": "bridge", "name": "Bridge", "lat": 10.5, "lon": 123.5}
  ],
  "left_out_unknown_price": 0
}'::jsonb, 'S1.3 only the ferry trip is marked, and the response has exactly the agreed fields');
select is(public.suggest_places('{bridge,islet}', 'beach') #> '{places,0,trips}',
  '[{"minutes": 30, "needs_ferry": false}, {"minutes": 90, "needs_ferry": true}]'::jsonb, 'trips follow the order of the areas sent');
select is(public.suggest_places('{bridge}', 'beach') #> '{places,0,needs_ferry}', 'false'::jsonb, 'S1.3 an island reached by bridge needs no ferry');

-- S1.4. Three matches are S1.1, two are the tie.
select is(pg_temp.suggested('{four}'), 'four-1 four-2 four-3', 'S1.4 four matches give the best 3');
select is(pg_temp.suggested('{one}'), 'only-one', 'S1.4 one match gives 1');
select is(public.suggest_places('{nowhere}', 'restaurant'),
  '{"places": [], "origins": [{"area_id": "nowhere", "name": "Nowhere", "lat": 10.5, "lon": 123.5}], "left_out_unknown_price": 0}'::jsonb,
  'S1.4 no match gives an empty list, not an error');

-- S1.5
select is(pg_temp.suggested('{market}'), 'level-4 level-1 no-price', 'S1.5 without a budget, any price can appear');
select is(public.suggest_places('{market}', 'restaurant') #> '{places,2,price_level}', 'null'::jsonb, 'S1.5 an unknown price is null');
select is(public.suggest_places('{market}', 'restaurant') -> 'left_out_unknown_price', '0'::jsonb, 'S1.5 nothing is counted as left out without a budget');
select is(pg_temp.suggested('{market}', 200), 'level-1', 'S1.5 a budget of 200 allows level 1');
select is(pg_temp.suggested('{market}', 499), 'level-1', 'S1.5 499 rounds down to 200');
select is(pg_temp.suggested('{market}', 500), 'level-1 level-2', 'S1.5 500 allows levels 1 and 2');
select is(pg_temp.suggested('{market}', 999), 'level-1 level-2', 'S1.5 999 rounds down to 500');
select is(pg_temp.suggested('{market}', 1000), 'level-1 level-2 level-3', 'S1.5 1000 allows levels 1 to 3, never 4');
select is(public.suggest_places('{market}', 'restaurant', 200) -> 'left_out_unknown_price', '1'::jsonb,
  'S1.5 the unknown price is counted, but not one that has no route');

-- S1.8
select results_eq('select category, place_count from public.list_categories()',
  $$values ('games', 3), ('restaurant', 17)$$, 'S1.8 kinds of games count together, and categories under 3 active places are hidden');
select is(pg_temp.suggested('{fun}', null, 'games'), 'kart-track song-room arcade', 'S1.8 games suggests karting, karaoke and arcades');
select is(jsonb_path_query_array(public.suggest_places('{fun}', 'games'), '$.places[*].kind'), '["karting", "karaoke", "games"]'::jsonb, 'S1.8 each place says its kind');
select is(jsonb_path_query_array(public.suggest_places('{fun}', 'games'), '$.places[*].category'), '["games", "games", "games"]'::jsonb, 'S1.8 they share one category');

reset role;
select throws_ok($$update public.places set kind = 'museum' where id = 'arcade'$$, '23514', null, 'an unknown kind is refused');

select * from finish();
rollback;
