-- What a friend can see and do with the link, without an account. Every person, area and place here is made up.
begin;
select no_plan();

-- The area names and the times appear nowhere else, so finding one in an answer means a leak.
truncate public.plans, public.areas, public.places cascade;
insert into public.areas (id, name, municipality, lat, lon) values
  ('id-quokka', 'Quokkaville', 'Wombatland', 10.7331, 123.7331), ('id-zebu', 'Zebutown', 'Wombatland', 10.7333, 123.7333), ('id-yak', 'Yakisle', 'Wombatland', 10.7351, 123.7351);
-- By fairness: Apple, Mango with Cai, and Mango, Apple without. By id: Mango, Apple. By name: Apple, Mango.
insert into public.places (id, name, kind, lat, lon, municipality, island, price_pesos) values
  ('z-apple', 'apple Diner', 'restaurant', 10.7393, 123.7393, 'Testville', 'Gnuisland', 100), ('a-mango', 'Mango Diner', 'restaurant', 10.7411, 123.7411, 'Testville', null, null),
  ('cozy', 'Cozy Cafe', 'cafe', 10.7417, 123.7417, 'Testville', null, 50), ('strike', 'Strike Bowling', 'games', 10.7433, 123.7433, 'Testville', null, 80);
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select place_id, area_id, minutes, true from (values
  ('a-mango', 1013, 1019, 6067), ('z-apple', 3037, 3049, 3041), ('cozy', 4001, 4003, 4007), ('strike', 5003, 5009, 5011)) as made_up(place_id, ana, ben, cai),
  lateral (values ('id-quokka', ana), ('id-zebu', ben), ('id-yak', cai)) as trip(area_id, minutes);
insert into public.place_travel_times (from_place_id, to_place_id, minutes, needs_ferry)
select a.id, b.id, 211, true from public.places a, public.places b where a.id <> b.id;

create function pg_temp.uid(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id, email, email_confirmed_at) values (pg_temp.uid(1), 'person-1@example.com', now());
-- "404 link_expired" when the query fails the way the API promises, otherwise the plain error.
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
-- Runs one query as Ana, the organizer, who is logged in.
create function pg_temp.as_ana(query text) returns jsonb language plpgsql as $$
declare v_answer jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(1), 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute 'select ' || query into v_answer;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  return v_answer;
end $$;
create function pg_temp.token(n int) returns text language sql security definer as $$ select share_token from public.plans where id = pg_temp.uid(n) $$;
create function pg_temp.person(n int, person text) returns text language sql security definer as $$
  select id::text from public.travellers where plan_id = pg_temp.uid(n) and name = person $$;
-- Moves the start time instead of the clock.
create function pg_temp.set_start(n int, starts_in interval) returns void language sql security definer as $$
  update public.plans set starts_at = now() + starts_in where id = pg_temp.uid(n) $$;
create function pg_temp.view(n int) returns jsonb language sql as $$ select public.get_shared_plan(pg_temp.token(n)) $$;
create function pg_temp.answer(n int, person text, answer text, place text default null) returns jsonb
language sql as $$ select public.respond(pg_temp.token(n), pg_temp.person(n, person), answer, place) $$;
-- What Ana sees of one friend: "a-mango yes, z-apple no; can't come; changed"
create function pg_temp.seen(n int, person text) returns text language sql as $$
  select concat_ws('; ', (select string_agg((a ->> 'place_id') || case when (a ->> 'works_for_me')::boolean then ' yes' else ' no' end, ', ') from jsonb_array_elements(f -> 'answers') as a),
    case when (f ->> 'cannot_come')::boolean then 'can''t come' end, case when (f ->> 'answer_changed')::boolean then 'changed' end)
  from jsonb_array_elements(pg_temp.as_ana(format('public.get_plan(%L)', pg_temp.uid(n))) -> 'friends') as f where f ->> 'name' = person $$;
-- "apple Diner+Cozy Cafe, Mango Diner+Cozy Cafe"
create function pg_temp.names(answer jsonb) returns text language sql as $$
  select string_agg((select string_agg(stop ->> 'name', '+' order by s) from jsonb_array_elements(outing -> 'stops') with ordinality as x(stop, s)), ', ' order by n)
  from jsonb_array_elements(answer -> 'outings') with ordinality as o(outing, n) $$;
-- Every key at every depth, such as outings.stops.name.
create function pg_temp.keys(answer jsonb) returns text[] language sql as $$
  with recursive found(path, value) as (
    select '', answer
    union all
    select inside.path, inside.value from found, lateral (
      select concat_ws('.', nullif(found.path, ''), key), value from jsonb_each(case jsonb_typeof(found.value) when 'object' then found.value else '{}' end)
      union all
      select found.path, value from jsonb_array_elements(case jsonb_typeof(found.value) when 'array' then found.value else '[]' end)
    ) as inside(path, value)
  ) select array_agg(distinct path collate "C" order by path collate "C") from found where path <> '' $$;
-- Everything that friends can change.
create function pg_temp.all_saved() returns text language sql security definer as $$
  select (select string_agg(t::text, ' ' order by t.id) from public.travellers t) || (select string_agg(a::text, ' ' order by a::text) from public.place_answers a) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

set local role anon;
-- 11 has 1 stop, 12 has 2, 13 has 3, 14 is an "Anything" plan
select pg_temp.as_ana(format('public.create_plan(%L, ''Secret title'', ''{Ana,Cai,Ben}'', ''{id-quokka,id-yak,id-zebu}'', %L, 7577)', pg_temp.uid(n), categories))
from (values (11, '{restaurant}'), (12, '{restaurant,cafe}'), (13, '{restaurant,cafe,games}'), (14, '{anything}')) as plans(n, categories);
-- Mango has no known price, so these plans need no price limit to show it.
reset role;
update public.plans set budget_pesos = null;
set local role anon;
select pg_temp.as_ana(format('public.create_share_link(%L, date_trunc(''hour'', now()) + interval ''1 day'')', pg_temp.uid(n))) from generate_series(11, 14) as n;

-- T9, T10: privacy. The answers of both functions while open, after an answer, final, and closed by the time
create temp table answers (what text, answer jsonb) on commit drop;
insert into answers
select 'open ' || n, pg_temp.view(n) from generate_series(11, 14) as n
union all select 'after works ' || n, pg_temp.answer(n, 'Ben', 'works', 'a-mango') from generate_series(11, 14) as n
union all select 'after can''t come ' || n, pg_temp.answer(n, 'Ben', 'cannot_come') from generate_series(11, 14) as n
union all select 'after can come ' || n, pg_temp.answer(n, 'Ben', 'can_come') from generate_series(11, 14) as n;
select pg_temp.as_ana(format('public.finalize_plan(%L, %L)', pg_temp.uid(n), stops))
from (values (11, '{a-mango}'), (12, '{a-mango,cozy}'), (13, '{a-mango,cozy,strike}'), (14, '{cozy}')) as finals(n, stops);
insert into answers select 'final ' || n, pg_temp.view(n) from generate_series(11, 14) as n;

create temp table expected_keys on commit drop as select array['friends', 'friends.id', 'friends.name', 'organizer_name', 'starts_at', 'status', 'final_stops', 'outings'] as always,
  array['id', 'name', 'category', 'kind', 'municipality', 'price_pesos'] as stop;
select is(pg_temp.keys(answer), (
  select array_agg(key collate "C" order by key collate "C") from expected_keys, unnest(always || case when what like 'final%'
    then array(select 'final_stops.' || s from unnest(stop) as s) else 'outings.stops'::text || array(select 'outings.stops.' || s from unnest(stop) as s) end) as key
), 'only the agreed fields: ' || what) from answers;
select is_empty(format('select what from answers where answer::text ~* %L', secret), 'no answer holds ' || secret)
from unnest(array['quokka', 'zebu', 'yak', 'wombat', 'gnuisland', 'secret title', '7577', '10\.7', '123\.7', 'ferry', 'anything']) as secret;
-- Without the random ids, where such a number can appear by chance. T9 already allows nothing else beside them.
select is_empty(format($$select what from answers where (answer - 'friends' - 'starts_at')::text ~ '%s'$$, minutes), 'no answer holds a time of ' || minutes)
from unnest(array[1013, 1019, 6067, 3037, 3049, 3041, 4001, 4003, 4007, 5003, 5009, 5011, 211,
  1224, 1230, 6278, 3248, 3260, 3252, 1435, 1441, 6489, 3459, 3471, 3463]) as minutes;
select is(jsonb_array_length(answer -> 'final_stops') || ' ' || (answer ->> 'status') || ' ' || (answer ->> 'outings'), stops || ' closed []', 'every stop, and no other outing: ' || what)
from answers join (values ('final 11', 1), ('final 12', 2), ('final 13', 3), ('final 14', 1)) as finals(what, stops) using (what);
select is(pg_temp.names(answer), 'apple Diner, Cozy Cafe, Strike Bowling', 'an "Anything" plan is A to Z too') from answers where what = 'open 14';

-- T11, T12: the order never follows the fair one, and nothing tells who can't come or who answered
select pg_temp.as_ana(format('public.undo_final(%L)', pg_temp.uid(11)));
create temp table before on commit drop as select pg_temp.view(11) as answer;
select is(pg_temp.names(answer), 'apple Diner, Mango Diner', 'A to Z with everyone') from before;
select is(jsonb_path_query_array(answer, '$.friends[*].name'), '["Ben", "Cai"]', 'friends are A to Z, not in the typed order, and without the organizer') from before;
select is(answer ->> 'organizer_name', 'Ana', 'the organizer is named') from before;
select is(pg_temp.answer(11, 'Cai', 'cannot_come'), answer, 'nothing shows that Cai cannot come') from before;
select is(pg_temp.as_ana(format('public.get_plan(%L)', pg_temp.uid(11))) #>> '{outings,0,stops,0,id}', 'a-mango', 'while Ana sees Mango first now');
select is(pg_temp.answer(11, 'Ben', 'works', 'z-apple'), answer, 'and nothing shows that Ben answered') from before;

-- T13, T14: answers
select pg_temp.as_ana(format('public.undo_final(%L)', pg_temp.uid(12)));
reset role;
delete from public.place_answers;
update public.travellers set answer_changed = false, cannot_come = false;
set local role anon;
create function pg_temp.after(answer text, place text default null, person text default 'Ben', n int default 12) returns text language plpgsql as $$
begin
  perform pg_temp.answer(n, person, answer, place);
  return pg_temp.seen(n, person);
end $$;
select is(pg_temp.after('works', 'cozy'), 'cozy yes', 'one answer for a cafe that is in both outings');
select is(pg_temp.after('works', 'cozy'), 'cozy yes', 'the same answer again changes nothing');
select is(pg_temp.after('not_this', 'cozy'), 'cozy no; changed', 'another answer replaces it, and Ana sees that it changed');
select is(pg_temp.after('clear', 'cozy'), 'changed', 'clearing it leaves no answer');
select is(pg_temp.after('clear', 'cozy', 'Cai'), '', 'clearing nothing is not a change');
select is(pg_temp.after('works', 'cozy', 'Cai'), 'cozy yes', 'a first answer is not a change');
select is(pg_temp.after('clear', 'cozy', 'Cai'), 'changed', 'clearing a saved answer is');

-- T35: only what was sent changes
select is(pg_temp.after('works', 'z-apple', 'Cai', 11), 'z-apple yes', 'Cai answers Apple');
select is(pg_temp.after('cannot_come', null, 'Cai', 11), 'z-apple yes; can''t come', 'a first "can''t come" is not a change');
select is(pg_temp.after('not_this', 'a-mango', 'Cai', 11), 'a-mango no, z-apple yes; can''t come', 'a later answer keeps the earlier one and "can''t come"');
select is(pg_temp.after('can_come', null, 'Cai', 11), 'a-mango no, z-apple yes; changed', 'coming after all keeps the answers, and is a change');

-- T36: an answer never removes a place, only Ana does
select is(pg_temp.names(pg_temp.answer(11, 'Ben', 'not_this', 'a-mango')), 'apple Diner, Mango Diner', '"Not this place" keeps the place');
select is(pg_temp.names(pg_temp.as_ana(format('public.decline_places(%L, ''{a-mango}'')', pg_temp.uid(11)))), 'apple Diner', 'Ana declines it');
select is(pg_temp.names(pg_temp.answer(11, 'Ben', 'works', 'a-mango')), 'apple Diner', 'an answer to a place that is gone gives the new list');
select is(pg_temp.seen(11, 'Ben'), 'a-mango no', 'and is not saved');
select is(pg_temp.api_error(format('select pg_temp.as_ana(%L)', format('public.decline_places(%L, ''{z-apple}'')', pg_temp.uid(11)))), '409 nothing_left', 'the last place cannot be declined');
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

-- T15: refused, and nothing is saved
create temp table saved on commit drop as select pg_temp.all_saved() as before;
select is(pg_temp.api_error(format('select public.respond(pg_temp.token(12), %s)', args)), '400 invalid_answer', 'refused: ' || description) from (values
  (format('%L, ''works'', ''nowhere''', pg_temp.person(12, 'Ben')), 'an unknown place'), (format('%L, ''works''', pg_temp.person(12, 'Ben')), 'no place'),
  (format('%L, ''maybe'', ''cozy''', pg_temp.person(12, 'Ben')), 'an unknown answer'), (format('%L, null, ''cozy''', pg_temp.person(12, 'Ben')), 'no answer'),
  (format('%L, ''cannot_come''', pg_temp.person(12, 'Ana')), 'the organizer'), (format('%L, ''cannot_come''', pg_temp.person(11, 'Ben')), 'a friend from another plan'),
  ($$'', 'cannot_come'$$, 'an empty id'), ($$null, 'cannot_come'$$, 'no id'), ($$repeat('x', 100000), 'cannot_come'$$, 'a very long id')) as wrong(args, description);
select is(pg_temp.all_saved(), before, 'none of them saved anything') from saved;

-- T16, T17, T18, T34: open, closed, expired
create function pg_temp.try_answer() returns text language sql as $$ select pg_temp.api_error($q$select pg_temp.answer(12, 'Ben', 'works', 'cozy')$q$) $$;
create function pg_temp.start_and_try(starts_in interval) returns text language plpgsql as $$
begin
  perform pg_temp.set_start(12, starts_in);
  return pg_temp.try_answer();
end $$;
select is(pg_temp.start_and_try('1 minute'), 'no error', 'open 1 minute before the start');
select is(pg_temp.start_and_try('-1 minute'), '409 responses_closed', 'closed 1 minute after it');
select is(pg_temp.view(12) - 'friends' - 'starts_at', '{"status": "closed", "organizer_name": "Ana", "outings": [], "final_stops": null}', 'closed without a final outing shows no places');
select pg_temp.as_ana(format('public.create_share_link(%L, now() + interval ''1 day'')', pg_temp.uid(12)));
select is(pg_temp.try_answer(), 'no error', 'a later start opens it again');
select pg_temp.as_ana(format('public.finalize_plan(%L, ''{a-mango,cozy}'')', pg_temp.uid(12)));
select is(pg_temp.try_answer(), '409 responses_closed', 'closed when it is final');
select pg_temp.as_ana(format('public.undo_final(%L)', pg_temp.uid(12)));
select is(pg_temp.try_answer(), 'no error', 'open again after undoing');
select pg_temp.set_start(13, '-23 hours');
select is(jsonb_array_length(pg_temp.view(13) -> 'final_stops'), 3, 'the final outing is there 23 hours after the start');

create temp table old_token on commit drop as select pg_temp.token(14) as token;
select pg_temp.as_ana(format('public.create_share_link(%L, null, true)', pg_temp.uid(14)));
select pg_temp.set_start(13, '-25 hours');
select is(pg_temp.api_error(format(call, token)), '404 link_expired', left(call, 30) || ' with ' || description)
from (select pg_temp.token(13) as token, 'an expired token' as description union all select token, 'a replaced token' from old_token
  union all values (repeat('0', 32), 'an unknown token'), ('', 'an empty token'), (null, 'no token')) as tokens,
  unnest(array['select public.get_shared_plan(%L)', $$select public.respond(%L, 'x', 'works')$$, $$select public.delete_friend_data(%L, 'x')$$]) as call;

-- T19: "Delete my data", also when the plan is closed
select pg_temp.answer(12, 'Cai', 'works', 'cozy');
select pg_temp.set_start(12, '-1 hour');
create temp table cai on commit drop as select pg_temp.person(12, 'Cai') as id;
select is(pg_temp.api_error(format('select public.delete_friend_data(pg_temp.token(12), %L)', pg_temp.person(12, 'Ana'))), '400 invalid_answer', 'the organizer cannot be deleted');
select public.delete_friend_data(pg_temp.token(12), pg_temp.person(11, 'Ben'));
select isnt(pg_temp.person(11, 'Ben'), null, 'a friend in another plan is not deleted');
select is(pg_temp.api_error(format('select public.delete_friend_data(pg_temp.token(12), %L)', id)), 'no error', 'Cai is deleted, time ' || n) from cai, generate_series(1, 2) as n;
select is(jsonb_path_query_array(pg_temp.view(12), '$.friends[*].name'), '["Ben"]', 'the name is gone from the page');
select is(pg_temp.as_ana(format('public.get_plan(%L)', pg_temp.uid(12))) #>> '{outings,0,stops,0,id}', 'a-mango', 'the places are ranked again without Cai');
reset role;
select is_empty(format('select 1 from public.travellers t left join public.place_answers a on a.traveller_id = t.id where t.id::text = %L', id), 'the name, area and answers are deleted') from cai;
select is_empty('select 1 from public.travellers where plan_id = pg_temp.uid(12) and area_id = ''id-yak''', 'no area of Cai is left in the plan');
set local role anon;
select public.delete_friend_data(pg_temp.token(12), pg_temp.person(12, 'Ben'));
select is(pg_temp.view(12) -> 'friends', '[]', 'the link still works when no friend is left');

-- Someone who is logged in uses the page like anyone else: without the login
set local role authenticated;
select throws_ok(query, '42501', null, 'not for the app: ' || query) from unnest(array[
  $$select public.get_shared_plan('x')$$, $$select public.respond('x', 'x', 'works')$$, $$select public.delete_friend_data('x', 'x')$$]) as query;

select * from finish();
rollback;
