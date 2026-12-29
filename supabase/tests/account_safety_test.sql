-- No passwords, old logins, the limit on plans, and readable names. Every person, area and place here is made up.
begin;
select no_plan();

truncate public.plans, public.areas, public.places cascade;
insert into public.areas (id, name, municipality, lat, lon) values ('here', 'Here', 'Testville', 10, 123);
insert into public.places (id, name, kind, lat, lon, municipality) values ('cafe', 'Cafe', 'cafe', 10, 123, 'Testville');
insert into public.travel_times (place_id, area_id, minutes, needs_ferry) values ('cafe', 'here', 5, false);
create function pg_temp.uid(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- A password would let someone who once typed another person's email into that person's account
insert into auth.users (id, email, email_confirmed_at, encrypted_password)
select pg_temp.uid(n), 'person-' || n || '@example.com', now(), 'a password' from generate_series(1, 2) as n;
select is(encrypted_password, '', 'a new account keeps no password') from auth.users where id = pg_temp.uid(1);
update auth.users set encrypted_password = 'a password', email_confirmed_at = now() where id = pg_temp.uid(1);
select is(encrypted_password, '', 'nobody can set a password later') from auth.users where id = pg_temp.uid(1);

-- Every login token carries this data. Too much of it, sent by a stranger for someone else's email, would make every request fail
insert into auth.users (id, email, raw_user_meta_data) values (pg_temp.uid(3), 'person-3@example.com', jsonb_build_object('x', repeat('a', 100000)));
select is(raw_user_meta_data, '{}', 'a new account keeps no data that the sender made up') from auth.users where id = pg_temp.uid(3);
update auth.users set raw_user_meta_data = jsonb_build_object('x', 'a') where id = pg_temp.uid(3);
select is(raw_user_meta_data, '{}', 'nobody can add such data later') from auth.users where id = pg_temp.uid(3);

-- Logins that nobody uses
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (pg_temp.uid(1), pg_temp.uid(1), now() - interval '1 year', now() - interval '1 year', (now() - interval '59 days 23 hours') at time zone 'UTC'),
  (pg_temp.uid(2), pg_temp.uid(1), now() - interval '1 year', now(), (now() - interval '60 days 1 hour') at time zone 'UTC'),
  (pg_temp.uid(3), pg_temp.uid(1), now() - interval '59 days', now(), null),
  (pg_temp.uid(4), pg_temp.uid(1), now() - interval '61 days', now(), null);
set local time zone 'Asia/Manila';
do $$ begin execute (select command from cron.job where jobname = 'delete-old-data'); end $$;
select results_eq('select id from auth.sessions where user_id = pg_temp.uid(1) order by id', 'select pg_temp.uid(n) from unnest(array[1, 3]) as n',
  'the daily job ends logins that were not used for 60 days, and keeps the others');

create function pg_temp.save(n int, title text default 'Coffee', names text[] default '{Ana}') returns text language plpgsql as $$
begin
  perform public.create_plan(pg_temp.uid(n), title, names, array_fill('here'::text, array[cardinality(names)]), '{cafe}');
  return 'saved';
exception when sqlstate 'PGRST' then
  return sqlerrm::json ->> 'code';
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- 50 plans per account. A final one counts, one past its time doesn't
insert into public.plans (id, organizer_id, title, categories, final_place_ids, deletes_at)
select pg_temp.uid(n), pg_temp.uid(1), 'Old', '{cafe}', case when n = 101 then '{cafe}'::text[] end, case when n = 150 then now() else now() + interval '1 day' end
from generate_series(101, 150) as n;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(1), 'role', 'authenticated')::text, true);
select is(pg_temp.save(151), 'saved', 'the 50th plan is saved');
select is(pg_temp.save(152), 'too_many_plans', 'the 51st is not');
select is(pg_temp.save(151), 'saved', 'saving the 50th again still gets its answer');
select is(jsonb_array_length(public.list_plans()), 50, 'the refused plan left nothing behind');
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(2), 'role', 'authenticated')::text, true);
select is(pg_temp.save(160), 'saved', 'someone else can still save');

-- Characters that nobody can see. Names and titles follow the same rule
select is(pg_temp.save(170, title => text) || ', ' || pg_temp.save(171, names => array[text]), 'invalid_title, invalid_names', 'refused: ' || description)
from (values (E'\t', 'only a tab'), (E'Ana\nBen', 'a line break'), (E'Ana\u200B', 'a zero-width space'), (E'Ana\u200D', 'a joiner that joins nothing'),
  (E'Ana\uFE0F', 'an emoji sign after a letter'), (E'\u00A0', 'only an odd space'), (E'\u202EanA', 'text turned around'), (E'\u2066Ana\u2069', 'a text direction'),
  (E'\u3164', 'an empty Korean letter'), (E'Ana\U000E0041', 'a hidden tag'), (E'👩\u200D', 'a joiner after the last emoji'), (E'1\uFE0F', 'an emoji sign after a number')) as bad(text, description);
select is(pg_temp.save(200 + n::int, text, array[text]), 'saved', 'accepted: ' || text)
from unnest(array['Niño', E'Nin\u0303o', 'José María', 'O''Brien-Cruz Jr.', '李小龍', 'محمد', '👩‍🚀', '👨‍👩‍👧', '❤️‍🔥 Ana', '🤷🏽‍♀️', '1️⃣', '🇵🇭', '☕️ + 🍜 @ 7pm!']) with ordinality as good(text, n);
select is(pg_temp.save(180, names => names), 'invalid_names', 'the same to the eye: ' || array_to_string(names, ', '))
from (values (array['Ana', E'Ana\u200B']), (array['Ana ❤', 'Ana ❤️']), (array['Niño', E'Nin\u0303o'])) as same(names);

-- The tables refuse the same, whichever function writes to them
reset role;
select throws_ok($$update public.plans set title = E'Ana\u200B' where id = pg_temp.uid(151)$$, '23514', null, 'the table refuses an invisible character in a title');
select throws_ok($$update public.travellers set name = E'Ana\u200B' where plan_id = pg_temp.uid(151)$$, '23514', null, 'and in a name');
select throws_ok($$insert into public.travellers (plan_id, position, name, area_id) values (pg_temp.uid(201), 2, 'Ana ❤', 'here'), (pg_temp.uid(201), 3, 'Ana ❤️', 'here')$$,
  '23505', null, 'and two names that look the same');

select * from finish();
rollback;
