-- Saved plans: who can reach them, keeping, deleting, and the 30 days. Every person, area and place here is made up.
begin;
select plan(79);

truncate public.plans, public.areas, public.places cascade;
delete from auth.audit_log_entries;
insert into public.areas (id, name, municipality, lat, lon) values ('here', 'Here', 'Testville', 10, 123);
insert into public.places (id, name, kind, lat, lon, municipality) values ('diner', 'Diner', 'restaurant', 10, 123, 'Testville');

create function pg_temp.uid(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id, email, email_confirmed_at)
select pg_temp.uid(n), 'person-' || n || '@example.com', now() from generate_series(1, 3) as n;

-- 11 to 14 are person 1's plans, 21 is person 2's. Person 3 has none. Person 9 has a key, but no account any more.
insert into public.plans (id, organizer_id, title, categories, budget_pesos, final_place_ids, deletes_at) values
  (pg_temp.uid(11), pg_temp.uid(1), 'Ends soon', '{restaurant}', 500, null, now() + interval '3 days'),
  (pg_temp.uid(12), pg_temp.uid(1), 'Final', '{restaurant}', null, '{diner}', now() + interval '5 days'),
  (pg_temp.uid(13), pg_temp.uid(1), 'Just ended', '{restaurant}', null, null, now()),
  (pg_temp.uid(14), pg_temp.uid(1), 'Almost ended', '{restaurant,cafe}', null, null, now() + interval '1 second'),
  (pg_temp.uid(21), pg_temp.uid(2), 'Someone else''s', '{restaurant}', null, null, now() + interval '9 days');
insert into public.travellers (plan_id, position, name, area_id)
select id, position, name, 'here' from public.plans, (values (1, 'Ana'), (2, 'Ben')) as people(position, name);
update public.plans set changed_at = deletes_at - interval '30 days';
insert into public.declined_places (plan_id, place_id) select id, 'diner' from public.plans;

-- Supabase Auth writes the email of everyone who asks for a code here, and deleting the login leaves it.
insert into auth.audit_log_entries (id, payload, created_at)
select gen_random_uuid(), json_build_object('actor_id', pg_temp.uid(n), 'actor_username', 'person-' || n || '@example.com'), now() - age
from (values (1, interval '1 hour'), (2, interval '23 hours'), (3, interval '25 hours')) as entries(n, age);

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
grant execute on function pg_temp.uid, pg_temp.log_in, pg_temp.api_error to anon, authenticated;
create temp table calls (query text) on commit drop;
insert into calls values
  ('select public.list_plans()'),
  ('select public.keep_plan(pg_temp.uid(11))'),
  ('select public.delete_plan(pg_temp.uid(11))'),
  ('select public.delete_account()');
grant select on calls to anon, authenticated;

-- The tables are closed, also to the owner
select table_privs_are('public', name, role, '{}', role || ' has no access to ' || name)
from unnest(array['plans', 'travellers', 'declined_places', 'place_answers']) as name, unnest(array['anon', 'authenticated']) as role;
select is_empty($$select policyname from pg_policies where schemaname = 'public' and tablename in ('plans', 'travellers', 'declined_places', 'place_answers')$$,
  'no policy opens a plan table');

set local role authenticated;
select pg_temp.log_in(1);
select throws_ok(format('select * from public.%I', name), '42501', null, 'the owner cannot read ' || name || ' directly')
from unnest(array['plans', 'travellers', 'declined_places', 'place_answers']) as name;
select throws_ok(query, '42501', null, 'the owner cannot run: ' || query) from unnest(array[
  $$update public.plans set deletes_at = 'infinity'$$, 'delete from public.plans',
  $$select private.lock_my_plan('00000000-0000-4000-8000-000000000011')$$]) as query;

-- Signed out
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(query, '42501', null, 'signed out, cannot run: ' || query) from calls;

-- A deleted account whose key still works, and a key without a person
set local role authenticated;
select pg_temp.log_in(9);
select is(pg_temp.api_error(query), '401 signed_out', 'a deleted account, running: ' || query) from calls;
select is(pg_temp.api_error('select public.keep_plan(pg_temp.uid(99))'), '401 signed_out', 'the account is checked before the plan');
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select is(pg_temp.api_error(query), '401 signed_out', 'a key without a person, running: ' || query) from calls;

-- Listing
select pg_temp.log_in(1);
select is(public.list_plans(), jsonb_build_array(
  jsonb_build_object('id', pg_temp.uid(12), 'title', 'Final', 'categories', '["restaurant"]'::jsonb, 'budget_pesos', null, 'is_final', true, 'deletes_at', now() + interval '5 days'),
  jsonb_build_object('id', pg_temp.uid(11), 'title', 'Ends soon', 'categories', '["restaurant"]'::jsonb, 'budget_pesos', 500, 'is_final', false, 'deletes_at', now() + interval '3 days'),
  jsonb_build_object('id', pg_temp.uid(14), 'title', 'Almost ended', 'categories', '["restaurant", "cafe"]'::jsonb, 'budget_pesos', null, 'is_final', false, 'deletes_at', now() + interval '1 second')
), 'my plans, last changed first, with only the agreed fields, and without the one whose time just ended');
select pg_temp.log_in(2);
select is(jsonb_path_query_array(public.list_plans(), '$[*].title'), '["Someone else''s"]', 'another person sees only their own');
select pg_temp.log_in(3);
select is(public.list_plans(), '[]', 'a new account has an empty list, not an error');

-- Keeping 30 more days
select pg_temp.log_in(1);
select is(public.keep_plan(pg_temp.uid(11)),
  jsonb_build_object('id', pg_temp.uid(11), 'title', 'Ends soon', 'categories', '["restaurant"]'::jsonb, 'budget_pesos', 500, 'is_final', false, 'deletes_at', now() + interval '30 days'),
  'keeping a plan gives it 30 days from now, not 30 on top of the 3 it had');
select is(public.keep_plan(pg_temp.uid(11)) ->> 'deletes_at', to_jsonb(now() + interval '30 days') #>> '{}', 'keeping it again does not add up');
select is(public.keep_plan(pg_temp.uid(12)) - 'deletes_at',
  jsonb_build_object('id', pg_temp.uid(12), 'title', 'Final', 'categories', '["restaurant"]'::jsonb, 'budget_pesos', null, 'is_final', true), 'a final plan can be kept, and stays final');
select is(pg_temp.api_error(format('select public.keep_plan(%s)', id)), '404 not_found', 'cannot keep ' || description)
from (values ('pg_temp.uid(13)', 'a plan whose time just ended'), ('pg_temp.uid(21)', 'someone else''s plan'),
  ('pg_temp.uid(99)', 'a plan that does not exist'), ('null', 'null')) as wrong(id, description);
select is(pg_temp.api_error($$select public.keep_plan('x')$$), '22P02 invalid input syntax for type uuid: "x"', 'an id that is not a UUID is refused');
reset role;
select results_eq('select id, deletes_at from public.plans order by id', $$values
  (pg_temp.uid(11), now() + interval '30 days'), (pg_temp.uid(12), now() + interval '30 days'), (pg_temp.uid(13), now()),
  (pg_temp.uid(14), now() + interval '1 second'), (pg_temp.uid(21), now() + interval '9 days')$$, 'only the kept plans moved');
select is(count(*)::int, 10, 'keeping changes no names') from public.travellers;

-- Deleting one plan
set local role authenticated;
select pg_temp.log_in(1);
select is(pg_temp.api_error(format('select public.delete_plan(%s)', id)), 'no error', 'deleting answers the same for ' || description)
from (values ('pg_temp.uid(21)', 'someone else''s plan'), ('pg_temp.uid(99)', 'a plan that does not exist'), ('null', 'null'),
  ('pg_temp.uid(11)', 'my plan'), ('pg_temp.uid(11)', 'my plan, a second time')) as calls(id, description);
reset role;
select results_eq('select id from public.plans order by id', 'select pg_temp.uid(n) from unnest(array[12, 13, 14, 21]) as n', 'only my own plan is deleted');
select results_eq(format('select count(*)::int from public.%I where plan_id = pg_temp.uid(11)', name), 'values (0)', 'its ' || name || ' are gone')
from unnest(array['travellers', 'declined_places']) as name;

-- The 30 days
insert into public.plans (id, organizer_id, title, categories) values (pg_temp.uid(31), pg_temp.uid(3), 'New', '{cafe}');
select is(deletes_at, now() + interval '30 days', 'a new plan gets 30 days') from public.plans where id = pg_temp.uid(31);
do $$ begin execute (select command from cron.job where jobname = 'delete-old-data'); end $$;
select results_eq('select id from public.plans order by id', 'select pg_temp.uid(n) from unnest(array[12, 14, 21, 31]) as n',
  'the daily job deletes a plan whose time has ended, and not one with a second left');
select is_empty('select 1 from public.travellers where plan_id = pg_temp.uid(13)', 'its names and areas are gone too');
select results_eq($$select payload ->> 'actor_username' from auth.audit_log_entries order by 1$$,
  $$values ('person-1@example.com'), ('person-2@example.com')$$, 'the daily job empties the login log after 1 day');

-- Deleting the account
set local role authenticated;
select pg_temp.log_in(1);
select is(pg_temp.api_error('select public.delete_account()'), 'no error', 'an account can be deleted');
select is(pg_temp.api_error(query), '401 signed_out', 'after deleting it, running: ' || query) from calls;
reset role;
select results_eq($$select email::text from auth.users where email like 'person-%@example.com' order by email$$,
  $$values ('person-2@example.com'), ('person-3@example.com')$$, 'only that login is gone');
select results_eq($$select payload ->> 'actor_username' from auth.audit_log_entries$$, $$values ('person-2@example.com')$$, 'its email is gone from the login log too');
select results_eq('select id from public.plans order by id', 'select pg_temp.uid(n) from unnest(array[21, 31]) as n', 'its plans are gone, and nobody else''s');
select results_eq('select distinct plan_id from public.travellers', 'values (pg_temp.uid(21))', 'its names and areas are gone');

-- What the tables refuse, whichever function writes to them
create function pg_temp.new_plan(title text default 'x', categories text default '{cafe}', budget int default null, final text default null) returns void language sql as $$
  insert into public.plans (id, organizer_id, title, categories, budget_pesos, final_place_ids)
  values (gen_random_uuid(), pg_temp.uid(3), title, categories::text[], budget, final::text[]) $$;
select throws_ok(format('select pg_temp.new_plan(%s)', args), '23514', null, 'a plan cannot have ' || description)
from (values ($$''$$, 'an empty title'), ($$' x'$$, 'a title with outer spaces'), ($$repeat('x', 81)$$, 'a title of 81 characters'),
  ($$categories => '{}'$$, 'no stops'), ($$categories => '{mall,cafe,beach,games}'$$, '4 stops'),
  ('budget => -1', 'a price under 0'), ('budget => 100000', 'a price over 99,999'),
  ($$final => '{diner,diner}'$$, 'more final places than stops'), ($$final => '{}'$$, 'an empty final outing')) as wrong(args, description);
select lives_ok($$select pg_temp.new_plan(repeat('🏖', 80), '{mall,cafe,beach}', 0)$$, '80 characters, 3 stops and a price of 0 are fine');
create function pg_temp.add_person(pos int, name text, area text default 'here') returns void language sql as $$
  insert into public.travellers (plan_id, position, name, area_id) values (pg_temp.uid(21), pos, name, area) $$;
select throws_ok(format('select pg_temp.add_person(%s)', args), code, null, 'a plan cannot have ' || description)
from (values ($$3, ''$$, '23514', 'an empty name'), ($$3, repeat('x', 41)$$, '23514', 'a name of 41 characters'), ($$11, 'Cai'$$, '23514', 'an 11th person'),
  ($$3, 'ANA'$$, '23505', 'two names that differ only in capitals'), ($$3, 'Ａna'$$, '23505', 'two names that only look different to a computer'),
  ($$3, 'Cai', 'nowhere'$$, '23503', 'an unknown area')) as wrong(args, code, description);

select * from finish();
rollback;
