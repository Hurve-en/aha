-- What someone who is not signed in can and can't do. Every place and area here is made up.
begin;
select plan(35);

truncate public.travel_times, public.places, public.areas;
insert into public.areas (id, name, municipality, lat, lon, is_active) values
  ('open', 'Open', 'Testville', 10, 123, true), ('retired', 'Retired', 'Testville', 10, 123, false);
insert into public.places (id, name, kind, lat, lon, municipality) values ('diner', 'Diner', 'restaurant', 10, 123, 'Testville');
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
grant execute on function pg_temp.api_error to anon;

-- Rules for every table and function, also the ones later slices add.
select is_empty($$select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity$$,
  'every public table has Row Level Security');
select is_empty($$select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  and not coalesce(proconfig @> array['search_path=""'], false)$$, 'every function has an empty search_path');
create table public.new_table (id int);
create function public.new_function() returns int language sql set search_path = '' as 'select 1';
select table_privs_are('public', 'new_table', 'anon', '{}', 'a new table starts closed');
select function_privs_are('public', 'new_function', '{}', 'anon', '{}', 'a new function starts closed');

select table_privs_are('public', name, role, '{SELECT}', role || ' can only read ' || name)
from unnest(array['areas', 'places', 'travel_times']) as name, unnest(array['anon', 'authenticated']) as role;

set local role anon;

select results_eq('select id from public.areas', $$values ('open')$$, 'areas in use can be read, retired ones are hidden');
select results_eq('select id from public.places', $$values ('wrong')$$, 'places can be read');
select results_eq('select minutes::int from public.travel_times', 'values (10)', 'travel times can be read');

select throws_ok(format('insert into public.%I default values', name), '42501', null, 'cannot add to ' || name)
from unnest(array['areas', 'places', 'travel_times']) as name;
select throws_ok(format('delete from public.%I', name), '42501', null, 'cannot delete from ' || name)
from unnest(array['areas', 'places', 'travel_times']) as name;
select throws_ok(query, '42501', null, 'cannot run: ' || query)
from unnest(array[
  $$update public.areas set name = 'x'$$,
  $$update public.places set name = 'x'$$,
  'update public.travel_times set minutes = 1',
  'truncate public.travel_times'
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

select * from finish();
rollback;
