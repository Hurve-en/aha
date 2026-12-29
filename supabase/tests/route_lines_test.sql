-- The lines the map draws. After the first two checks, every place and area here is made up.
begin;
select no_plan();

select is_empty('select place_id, area_id from public.travel_times except select place_id, area_id from public.travel_lines',
  'every trip from an area in the seed has a line. If not, load supabase/route-lines.sql');
select is_empty('select from_place_id, to_place_id from public.place_travel_times except select from_place_id, to_place_id from public.place_travel_lines',
  'every trip between places in the seed has a line. If not, load supabase/route-lines.sql');
select diag('Size of the lines in the database: ' || pg_size_pretty(pg_total_relation_size('public.travel_lines') + pg_total_relation_size('public.place_travel_lines')));

truncate public.place_travel_times, public.travel_times, public.places, public.areas cascade;
insert into public.areas (id, name, municipality, lat, lon, is_active) values
  ('town', 'Town', 'Testville', 10, 123, true), ('old', 'Old', 'Testville', 10, 123, false), ('new', 'New', 'Testville', 10, 123, true);
insert into public.places (id, name, kind, lat, lon, municipality)
select id, id, 'cafe', 10, 123, 'Testville' from unnest(array['one', 'two', 'three']) as id;
insert into public.travel_times (place_id, area_id, minutes, needs_ferry) values ('one', 'town', 5, false), ('one', 'old', 90, true), ('one', 'new', 5, false);
insert into public.place_travel_times (from_place_id, to_place_id, minutes, needs_ferry)
select a.id, b.id, 5, false from public.places a, public.places b where a.id <> b.id;
insert into public.travel_lines (place_id, area_id, parts) values ('one', 'town', 'R_p~iF~ps|U'), ('one', 'old', 'Raa Fb\b W`c`');
insert into public.place_travel_lines (from_place_id, to_place_id, parts) values ('one', 'two', 'Rab~~'), ('two', 'one', 'Rback'), ('two', 'three', 'Wfoot');
create function pg_temp.api_error(query text) returns text language plpgsql as $$
declare v_detail text;
begin
  execute query;
  return 'no error';
exception
  when sqlstate 'PGRST' then
    get stacked diagnostics v_detail = pg_exception_detail;
    return concat_ws(' ', v_detail::json ->> 'status', sqlerrm::json ->> 'code');
end $$;
grant execute on function pg_temp.api_error to anon;

select table_privs_are('public', name, role, '{}', role || ' has no access to ' || name)
from unnest(array['travel_lines', 'place_travel_lines']) as name, unnest(array['anon', 'authenticated']) as role;

set local role anon;
select throws_ok('select * from public.travel_lines', '42501', null, 'the lines cannot be read directly');

-- Two friends from one area, and one from an area that was switched off after a plan was saved
select is(public.route_lines('{town,old,town}', '{one,two,three}'), $${
  "to_first_stop": [
    [{"kind": "road", "line": "_p~iF~ps|U"}],
    [{"kind": "road", "line": "aa"}, {"kind": "ferry", "line": "b\\b"}, {"kind": "walk", "line": "`c`"}],
    [{"kind": "road", "line": "_p~iF~ps|U"}]],
  "between_stops": [[{"kind": "road", "line": "ab~~"}], [{"kind": "walk", "line": "foot"}]]}$$::jsonb,
  'lines come in the order of the areas and stops, with the kind of each part');
select is(public.route_lines('{town}', '{one}') -> 'between_stops', '[]', 'one stop has no lines between stops');
select is(public.route_lines('{new,nowhere,town,null}', '{one,three,two}'), '{
  "to_first_stop": [null, null, [{"kind": "road", "line": "_p~iF~ps|U"}], null], "between_stops": [null, null]}',
  'a missing line or an unknown id is null, and the others still come');

select is(pg_temp.api_error(format('select public.route_lines(%L, %L)', areas, places)), expected, coalesce(areas, 'null') || ' to ' || coalesce(places, 'null'))
from (values
  ('{}', '{one}', '400 invalid_group_size'), (null, '{one}', '400 invalid_group_size'),
  ('{town,town,town,town,town,town,town,town,town,town}', '{one}', 'no error'),
  ('{town,town,town,town,town,town,town,town,town,town,town}', '{one}', '400 invalid_group_size'),
  ('{town}', '{}', '400 invalid_stops'), ('{town}', null, '400 invalid_stops'), ('{town}', '{one,two,three,one}', '400 invalid_stops'),
  ('{town}', '{{one},{two}}', '400 invalid_stops')) as wrong(areas, places, expected);

select * from finish();
rollback;
