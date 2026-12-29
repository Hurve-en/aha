-- Sharing a plan, its start time, who can come, and the friends' answers. Every person, area and place here is made up.
begin;
select no_plan();

truncate public.plans, public.areas, public.places cascade;
insert into public.areas (id, name, municipality, lat, lon)
select id, initcap(id), 'Testville', 10, 123 from unnest(array['ana-town', 'ben-town', 'cai-isle']) as id;
insert into public.places (id, name, kind, lat, lon, municipality)
select id, initcap(id), 'restaurant', 10, 123, 'Testville' from unnest(array['mango', 'apple']) as id;
insert into public.travel_times (place_id, area_id, minutes, needs_ferry) values
  ('mango', 'ana-town', 10, false), ('mango', 'ben-town', 10, false), ('mango', 'cai-isle', 60, true),
  ('apple', 'ana-town', 30, false), ('apple', 'ben-town', 30, false), ('apple', 'cai-isle', 30, true);

create function pg_temp.uid(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id, email, email_confirmed_at) select pg_temp.uid(n), 'person-' || n || '@example.com', now() from generate_series(1, 2) as n;
create function pg_temp.log_in(person int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(person), 'role', 'authenticated')::text, true) $$;
-- "404 not_found" when the query fails the way the API promises, otherwise the plain error.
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
create function pg_temp.save(n int, names text[] default '{Ana,Ben,Cai}', area_ids text[] default '{ana-town,ben-town,cai-isle}') returns jsonb
language sql as $$ select public.create_plan(pg_temp.uid(n), 'Dinner', names, area_ids, '{restaurant}') $$;
create function pg_temp.share(n int, starts_in interval default null, replaces boolean default false) returns jsonb
language sql as $$ select public.create_share_link(pg_temp.uid(n), now() + starts_in, replaces) $$;
create function pg_temp.friend(n int, friend text) returns text language sql security definer as $$
  select id::text from public.travellers where plan_id = pg_temp.uid(n) and name = friend $$;
create function pg_temp.attend(n int, friend text, cannot_come boolean) returns jsonb
language sql as $$ select public.set_attendance(pg_temp.uid(n), pg_temp.friend(n, friend), cannot_come) $$;
-- "mango: Ana 10, Ben 10": the trips by name, best outing first.
create function pg_temp.trips(plan jsonb) returns text language sql as $$
  select string_agg((outing #>> '{stops,0,id}') || ': ' || (
    select string_agg((plan -> 'names' ->> (i - 1)::int) || ' ' || (trip ->> 'total_minutes'), ', ' order by i)
    from jsonb_array_elements(outing -> 'trips') with ordinality as t(trip, i)), '; ' order by n)
  from jsonb_array_elements(plan -> 'outings') with ordinality as o(outing, n) $$;
-- As the test's own role: what is saved, and moving the start time instead of the clock.
create function pg_temp.saved(n int) returns public.plans language sql security definer as $$ select * from public.plans where id = pg_temp.uid(n) $$;
create function pg_temp.set_dates(n int, starts timestamptz, changed timestamptz default now()) returns void language sql security definer as $$
  update public.plans set starts_at = starts, changed_at = changed where id = pg_temp.uid(n) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

set local role authenticated;
select pg_temp.log_in(1);
select pg_temp.save(11);
select pg_temp.save(12, '{Ana}', '{ana-town}');

-- T1, T2: what sharing needs
select is(pg_temp.api_error(format('select pg_temp.share(%s)', args)), expected, expected || ' for ' || args) from (values
  ('11', '409 start_time_required'), ($$11, '0'$$, '409 start_time_required'), ($$11, '-1 minute'$$, '409 start_time_required'),
  ($$11, '91 days'$$, '409 start_time_required'), ($$11, 'infinity'$$, '409 start_time_required'), ($$12, '1 day'$$, '409 friend_required')) as wrong(args, expected);
select is((pg_temp.saved(11)).share_token, null, 'a refused share makes no link');
select is(public.get_plan(pg_temp.uid(11)) -> 'starts_at', 'null', 'a plan that was never shared has no start time');

-- T3, T4: the same link again, and a new one
create temp table link as select pg_temp.share(11, '90 days') as first;
select matches(first ->> 'token', '^[0-9a-f]{32}$', 'the token has 32 characters') from link;
select pg_temp.set_dates(11, now() + interval '90 days', now() - interval '5 days');
select is(pg_temp.share(11, '90 days'), first, 'the same start time gives the same link') from link;
select is(pg_temp.share(11), first, 'and so does no start time') from link;
select is((pg_temp.saved(11)).changed_at, now() - interval '5 days', 'getting the link again is not a change');
select isnt(pg_temp.share(11, null, true) ->> 'token', first ->> 'token', 'a new link has a new token') from link;
select isnt((pg_temp.saved(11)).share_token, first ->> 'token', 'the old token is not saved any more') from link;
select ok(public.get_plan(pg_temp.uid(11))::text not like '%' || (pg_temp.saved(11)).share_token || '%', 'opening the plan never returns the token');

-- T8, T32: the start time decides when the plan is deleted
create function pg_temp.dates(answer jsonb) returns text language sql as $$
  select concat_ws(' ', (answer ->> 'starts_at')::timestamptz - now(), (answer ->> 'deletes_at')::timestamptz - now()) $$;
select is(pg_temp.dates(pg_temp.share(11, '10 days')), '10 days 40 days', 'a shared plan is deleted 30 days after its start');
select is(pg_temp.dates(query), '10 days 40 days', what || ' does not move that') from (values
  (public.decline_places(pg_temp.uid(11), '{apple}'), 'declining'), (public.restore_places(pg_temp.uid(11)), 'bringing back'),
  (public.finalize_plan(pg_temp.uid(11), '{mango}'), 'making it final'), (public.undo_final(pg_temp.uid(11)), 'undoing that')) as changes(query, what);
select pg_temp.set_dates(11, now() + interval '10 days', now() - interval '5 days');
select is((public.keep_plan(pg_temp.uid(11)) ->> 'deletes_at')::timestamptz, now() + interval '40 days', 'a shared plan cannot be kept longer');
select is((pg_temp.saved(11)).changed_at, now() - interval '5 days', 'and trying is not a change');
create temp table before as select (pg_temp.saved(11)).share_token as token;
select is(pg_temp.share(11, '12 days') ->> 'token', token, 'another start time keeps the link') from before;
select is(pg_temp.dates(public.get_plan(pg_temp.uid(11))), '12 days 42 days', 'and moves the deletion with it');
select pg_temp.set_dates(11, now() - interval '23 hours');
select is(pg_temp.share(11) ->> 'token', token, 'the link still works 23 hours after the start') from before;
select pg_temp.set_dates(11, now() - interval '25 hours');
select is(pg_temp.api_error(format('select pg_temp.share(11, %L)', starts_in)), '404 link_expired', 'an ended link cannot be used again')
from unnest(array[null, '1 day']) as starts_in;
reset role;
select is(private.link_state(now(), is_final, now() + after), expected, expected || ', ' || after || ' from the start, final: ' || is_final) from (values
  (interval '-1 second', false, 'open'), ('-1 second', true, 'closed'), ('0', false, 'closed'),
  ('23:59:59', false, 'closed'), ('24:00', false, 'expired'), ('24:00', true, 'expired')) as moments(after, is_final, expected);
set local role authenticated;

-- T6, T7: someone can't come
select pg_temp.save(13);
select pg_temp.set_dates(13, null, now() - interval '5 days');
select is(pg_temp.trips(pg_temp.attend(13, 'Cai', true)), 'mango: Ana 10, Ben 10; apple: Ana 30, Ben 30', 'without Cai, the places are ranked again');
select is((pg_temp.saved(13)).changed_at, now(), 'marking someone is a change');
select is(pg_temp.save(13) -> 'id', to_jsonb(pg_temp.uid(13)), 'saving the same plan again still finds it');
select is(jsonb_path_query_array(public.get_plan(pg_temp.uid(13)), '$.friends[*].cannot_come'), '[false, true]', 'the plan says who cannot come');
select is(pg_temp.trips(pg_temp.attend(13, 'Cai', false)), 'apple: Ana 30, Ben 30, Cai 30; mango: Ana 10, Ben 10, Cai 60', 'undoing it brings Cai back');
select is(pg_temp.api_error(format('select public.set_attendance(pg_temp.uid(13), %s)', args)), '400 invalid_answer', 'refused: ' || description) from (values
  (format('%L, true', pg_temp.friend(13, 'Ana')), 'the organizer'), (format('%L, true', pg_temp.friend(11, 'Ben')), 'someone from another plan'),
  ($$'', true$$, 'an empty id'), ('null, true', 'no id'), (format('%L, null', pg_temp.friend(13, 'Ben')), 'no answer')) as wrong(args, description);

-- Five places that Cai can't reach. If Cai still counted, none of them could be shown, chosen or left over.
reset role;
insert into public.places (id, name, kind, lat, lon, municipality) select 'near-' || n, 'Near ' || n, 'restaurant', 10, 123, 'Testville' from generate_series(1, 5) as n;
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select 'near-' || n, area_id, 1, false from generate_series(1, 5) as n, unnest(array['ana-town', 'ben-town']) as area_id;
set local role authenticated;
select pg_temp.attend(13, 'Cai', true);
select is(public.finalize_plan(pg_temp.uid(13), '{near-1}') #> '{final_outing,trips}' -> 1 -> 'total_minutes', '1', 'an outing that fits only without Cai can be final');
select is(jsonb_array_length(public.get_plan(pg_temp.uid(13)) #> '{final_outing,trips}'), 2, 'the final outing has no trip for Cai');
select is(pg_temp.api_error($$select pg_temp.attend(13, 'Cai', false)$$), '409 plan_final', 'on a final plan nobody can be marked');
select public.undo_final(pg_temp.uid(13));
select is(jsonb_array_length(public.decline_places(pg_temp.uid(13), '{mango,apple}') -> 'outings'), 5, 'places that Cai cannot reach still count as left over');
select pg_temp.attend(13, 'Ben', true);
select is(public.get_plan(pg_temp.uid(13)) -> 'names', '["Ana"]', 'everyone can drop out but the organizer');
select is(jsonb_array_length(public.get_plan(pg_temp.uid(13)) -> 'outings'), 5, 'then the places are ranked for the organizer alone, without the declined ones');

-- The friends' answers
reset role;
insert into public.place_answers (traveller_id, place_id, works_for_me)
select pg_temp.friend(13, 'Ben')::uuid, place_id, place_id = 'mango' from unnest(array['mango', 'apple']) as place_id;
update public.travellers set answer_changed = true where id::text = pg_temp.friend(13, 'Ben');
set local role authenticated;
select is(public.get_plan(pg_temp.uid(13)) -> 'friends', jsonb_build_array(
  jsonb_build_object('id', pg_temp.friend(13, 'Ben'), 'name', 'Ben', 'cannot_come', true, 'answer_changed', true, 'answers',
    '[{"place_id": "apple", "works_for_me": false}, {"place_id": "mango", "works_for_me": true}]'::jsonb),
  jsonb_build_object('id', pg_temp.friend(13, 'Cai'), 'name', 'Cai', 'cannot_come', true, 'answer_changed', false, 'answers', '[]'::jsonb)),
  'every friend, with their answers, also to places that are not shown now');
select is(public.get_plan(pg_temp.uid(12)) -> 'friends', '[]', 'a plan without friends has an empty list');

-- T33: the list follows the last change, not the start time
select public.delete_plan(pg_temp.uid(11));
select pg_temp.share(13, '60 days');
select pg_temp.set_dates(13, now() + interval '60 days', now() - interval '1 minute');
select public.keep_plan(pg_temp.uid(12));
select is(jsonb_path_query_array(public.list_plans(), '$[*].id'), to_jsonb(array[pg_temp.uid(12), pg_temp.uid(13)]), 'the plan changed last comes first, though the other starts later');

-- T5: someone else, and signed out
create temp table calls as select format(query, pg_temp.friend(13, 'Ben')) as query from unnest(array[
  $$select pg_temp.share(13, '1 day')$$, 'select public.set_attendance(pg_temp.uid(13), %L, false)']) as query;
grant select on calls to anon;
select pg_temp.log_in(2);
select is(pg_temp.api_error(query), '404 not_found', 'someone else: ' || query) from calls;
set local role anon;
select throws_ok(query, '42501', null, 'signed out: ' || query) from calls;

-- Deleting a plan deletes the answers
reset role;
delete from public.plans;
select is_empty('select 1 from public.place_answers', 'the answers go with their plan');

select * from finish();
rollback;
