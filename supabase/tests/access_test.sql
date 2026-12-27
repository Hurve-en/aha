-- What someone who is not signed in can and can't do. Every place and area here is made up.
begin;
select plan(72);

truncate public.place_travel_times, public.travel_times, public.places, public.areas;
insert into public.areas (id, name, municipality, lat, lon, is_active) values
  ('open', 'Open', 'Testville', 10, 123, true), ('retired', 'Retired', 'Testville', 10, 123, false);
insert into public.places (id, name, kind, lat, lon, municipality) values
  ('diner', 'Diner', 'restaurant', 10, 123, 'Testville'), ('mall', 'Mall', 'mall', 10, 123, 'Testville'),
  ('cafe', 'Cafe', 'cafe', 10, 123, 'Testville'), ('beach', 'Beach', 'beach', 10, 123, 'Testville');
insert into public.travel_times (place_id, area_id, minutes, needs_ferry) values ('diner', 'open', 10, false);

-- "400 unknown_area" when the query fails the way the API promises, otherwise the plain error.
create function pg_temp.api_error(query text) returns text language plpgsql as $$
declare v_detail text;
begin
  execute query;
  return 'no error';
exception
  when sqlstate 'PGRST' then
    get stacked diagnostics v_detail = pg_exception_detail;
    return concat_ws(' ', v_detail::json ->> 'status', sqlerrm::json ->> 'code');
  when others then
    return sqlstate || ' ' || sqlerrm;
end $$;
grant execute on function pg_temp.api_error to anon, authenticated;

-- Rules for every table and function, also the ones later slices add.
select is_empty($$select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity$$,
  'every public table has Row Level Security');
select is_empty($$select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  and not coalesce(proconfig @> array['search_path=""'], false)$$, 'every function has an empty search_path');
create table public.new_table (id int);
create function public.new_function() returns int language sql set search_path = '' as 'select 1';
select table_privs_are('public', 'new_table', 'anon', '{}', 'a new table starts closed');
select function_privs_are('public', 'new_function', '{}', 'anon', '{}', 'a new function starts closed');

select table_privs_are('public', 'areas', role, '{SELECT}', role || ' can only read areas')
from unnest(array['anon', 'authenticated']) as role;
select table_privs_are('public', name, role, '{}', role || ' has no access to ' || name)
from unnest(array['places', 'travel_times', 'place_travel_times']) as name, unnest(array['anon', 'authenticated']) as role;
select schema_privs_are('private', role, '{}', role || ' cannot use the private schema')
from unnest(array['anon', 'authenticated']) as role;
select is_empty(format($$select proname from pg_proc
  where pronamespace = 'private'::regnamespace and has_function_privilege(%L, oid, 'execute')$$, role), role || ' cannot run any private function')
from unnest(array['anon', 'authenticated']) as role;

set local role anon;

select results_eq('select id from public.areas', $$values ('open')$$, 'areas in use can be read, retired ones are hidden');
select throws_ok(format('select * from public.%I', name), '42501', null, 'cannot read ' || name)
from unnest(array['places', 'travel_times', 'place_travel_times']) as name;

select throws_ok(format('insert into public.%I default values', name), '42501', null, 'cannot add to ' || name)
from unnest(array['areas', 'places', 'travel_times', 'place_travel_times']) as name;
select throws_ok(format('delete from public.%I', name), '42501', null, 'cannot delete from ' || name)
from unnest(array['areas', 'places', 'travel_times', 'place_travel_times']) as name;
select throws_ok(query, '42501', null, 'cannot run: ' || query)
from unnest(array[
  $$update public.areas set name = 'x'$$,
  $$update public.places set name = 'x'$$,
  'update public.travel_times set minutes = 1',
  'update public.place_travel_times set minutes = 1',
  'truncate public.travel_times',
  $$select private.rank_outings('{open}', '{restaurant}', null, 5)$$
]) as query;

select is(pg_temp.api_error(format('select public.suggest_places(%s)', args)), expected, description)
from (values
  ($$'{}', 'restaurant'$$, '400 invalid_group_size', 'no areas'),
  ($$null, 'restaurant'$$, '400 invalid_group_size', 'null instead of areas'),
  ($$array_fill('open'::text, array[11]), 'restaurant'$$, '400 invalid_group_size', '11 areas'),
  ($$array_fill('open'::text, array[10]), 'restaurant'$$, 'no error', '10 areas are fine'),
  ($$'{open,elsewhere}', 'restaurant'$$, '400 unknown_area', 'an unknown area'),
  ($$'{open,retired}', 'restaurant'$$, '400 unknown_area', 'a retired area'),
  ($$'{open,null}', 'restaurant'$$, '400 unknown_area', 'null as an area'),
  ($$'{open}', 'museum'$$, '400 unknown_category', 'an unknown category'),
  ($$'{open}', null$$, '400 unknown_category', 'null as the category'),
  ($$'{open}', 'restaurant', -1$$, '400 invalid_budget', 'a negative budget'),
  ($$'{open}', 'restaurant', 199$$, '400 invalid_budget', 'a budget under 200'),
  ($$'{open}', 'restaurant', null$$, 'no error', 'a null budget means any price')
) as bad_input(args, expected, description);

select is(pg_temp.api_error(format('select public.suggest_outings(%s)', args)), expected, 'outings: ' || description)
from (values
  ($$'{}', '{restaurant}'$$, '400 invalid_group_size', 'no areas'),
  ($$null, '{restaurant}'$$, '400 invalid_group_size', 'null instead of areas'),
  ($$array_fill('open'::text, array[11]), '{restaurant}'$$, '400 invalid_group_size', '11 areas'),
  ($$array_fill('open'::text, array[10]), '{restaurant}'$$, 'no error', '10 areas are fine'),
  ($$'{open,elsewhere}', '{restaurant}'$$, '400 unknown_area', 'an unknown area'),
  ($$'{open,retired}', '{restaurant}'$$, '400 unknown_area', 'a retired area'),
  ($$'{open,null}', '{restaurant}'$$, '400 unknown_area', 'null as an area'),
  ($$'{open}', '{}'$$, '400 invalid_stops', 'no stops'),
  ($$'{open}', null$$, '400 invalid_stops', 'null instead of stops'),
  ($$'{open}', '{mall,cafe,restaurant}'$$, 'no error', '3 stops are fine'),
  ($$'{open}', '{mall,cafe,restaurant,beach}'$$, '400 invalid_stops', '4 stops'),
  ($$'{open}', '{mall,cafe,mall}'$$, '400 invalid_stops', 'a repeated stop'),
  ($$'{open}', '{mall,null}'$$, '400 invalid_stops', 'null as a stop'),
  ($$'{open}', '{{mall,cafe}}'$$, '400 invalid_stops', 'a list inside a list'),
  ($$'{open}', '[0:1]={mall,cafe}'$$, '400 invalid_stops', 'a list that starts at 0'),
  ($$'{open}', '{mall,museum}'$$, '400 unknown_category', 'an unknown category'),
  ($$'{open}', '{karting}'$$, '400 unknown_category', 'a kind that is not a category'),
  ($$'{open}', '{restaurant}', -1$$, '400 invalid_budget', 'a price under 0'),
  ($$'{open}', '{restaurant}', 0$$, 'no error', '0 is allowed'),
  ($$'{open}', '{restaurant}', 99999$$, 'no error', '99,999 is allowed'),
  ($$'{open}', '{restaurant}', 100000$$, '400 invalid_budget', 'a price over 99,999'),
  ($$'{}', '{}', -1$$, '400 invalid_group_size', 'the group is checked first'),
  ($$'{elsewhere}', '{}', -1$$, '400 unknown_area', 'then the areas'),
  ($$'{open}', '{museum,museum}', -1$$, '400 invalid_stops', 'then the stops'),
  ($$'{open}', '{museum}', -1$$, '400 unknown_category', 'then the categories, and the price last')
) as bad_input(args, expected, description);

set local role authenticated;
select is(pg_temp.api_error($$select public.suggest_outings('{open}', '{restaurant}')$$), 'no error', 'a signed-in user can search too');

select * from finish();
rollback;
