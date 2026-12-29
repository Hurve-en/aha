-- Every address and account here is made up. The addresses are ranges reserved for documentation.
begin;
select plan(41);

truncate private.rate_limits;

-- Plays the part of PostgREST, which sets these settings and then runs the check before every request.
create function pg_temp.send(forwarded_for text, method text default 'POST', path text default '/rpc/anything') returns text language plpgsql as $$
declare v_detail text;
begin
  perform set_config('request.method', method, true), set_config('request.path', path, true),
    set_config('request.headers', json_strip_nulls(json_build_object('x-forwarded-for', forwarded_for))::text, true);
  perform gateway.check_request();
  return 'ok';
exception when sqlstate 'PGRST' then
  get stacked diagnostics v_detail = pg_exception_detail;
  return concat_ws(' ', v_detail::json ->> 'status', sqlerrm::json ->> 'code');
end $$;
create function pg_temp.send_many(times int, forwarded_for text, method text default 'POST') returns text language sql as $$
  select string_agg(distinct pg_temp.send(forwarded_for, method), ', ') from generate_series(1, times)
$$;
grant execute on function pg_temp.send, pg_temp.send_many to anon, authenticated;

-- Change this test only in the migration that switches the limit on, after the address check on the online project.
select is_empty($$select 1 from pg_db_role_setting, unnest(setconfig) as setting where setting like 'pgrst.db_pre_request=%'$$,
  'the migrations do not switch the limit on');

-- Who can reach it
select is(has_function_privilege(role, 'gateway.check_request()', 'execute') and has_schema_privilege(role, 'gateway', 'usage'), true, role || ' can run the check')
from unnest(array['anon', 'authenticated', 'service_role']) as role;
select table_privs_are('private', 'rate_limits', role, '{}', role || ' has no access to the stored addresses')
from unnest(array['anon', 'authenticated']) as role;
select ok(relrowsecurity, 'the stored addresses have Row Level Security') from pg_class where oid = 'private.rate_limits'::regclass;
select is(proconfig, '{"search_path=\"\""}', 'the check has an empty search_path') from pg_proc where oid = 'gateway.check_request'::regproc;

-- The limit
set local role anon;
select is(pg_temp.send_many(299, '192.0.2.1'), 'ok', '299 changes are fine');
select is(pg_temp.send('192.0.2.1'), 'ok', 'the 300th is fine');
select is(pg_temp.send('192.0.2.1'), '429 rate_limited', 'the 301st is refused');
select is(pg_temp.send('192.0.2.1', method), '429 rate_limited', method || ' counts as a change') from unnest(array['PATCH', 'PUT', 'DELETE']) as method;
select is(pg_temp.send('192.0.2.1', method, '/areas'), 'ok', method || ' on a table still works at the limit') from unnest(array['GET', 'HEAD']) as method;
select is(pg_temp.send('192.0.2.3', method, path), '405 use_post', method || ' is refused for ' || path)
from unnest(array['GET', 'HEAD']) as method, unnest(array['/rpc/suggest_outings', '/rest/v1/rpc/suggest_outings', '/%72pc/suggest_outings']) as path;
select is(pg_temp.send('192.0.2.3', 'GET', path), 'ok', 'GET works for ' || path) from unnest(array['/', '/rpcs']) as path;
select is(pg_temp.send('192.0.2.2'), 'ok', 'another address still works');
select is(pg_temp.send('192.0.2.2, 192.0.2.1'), '429 rate_limited', 'an address the caller puts in front changes nothing');
set local role authenticated;
select is(pg_temp.send('192.0.2.1'), '429 rate_limited', 'signing in does not reset the limit');
reset role;

select is(count(*)::int, 300, 'refused requests and reads are not stored') from private.rate_limits where ip = '192.0.2.1';
update private.rate_limits set request_at = now() - interval '4 minutes 59 seconds' where ip = '192.0.2.1';
select is(pg_temp.send('192.0.2.1'), '429 rate_limited', 'still refused just before 5 minutes');
update private.rate_limits set request_at = now() - interval '5 minutes' where ip = '192.0.2.1';
select is(pg_temp.send('192.0.2.1'), 'ok', 'works again after 5 minutes');

-- Unusual addresses
select is(pg_temp.send_many(300, '2001:db8:1:2::1'), 'ok', 'an IPv6 address gets the same limit');
select is(pg_temp.send('2001:db8:1:2:ffff::9'), '429 rate_limited', 'one IPv6 network shares a limit, because one phone can use many of its addresses');
select is(pg_temp.send('2001:db8:1:3::1'), 'ok', 'another IPv6 network still works');
select is(pg_temp.send_many(300, null), 'ok', 'requests without an address work');
select is(pg_temp.send(header), '429 rate_limited', 'they share one limit with the address: ' || header) from unnest(array['', 'unknown', '192.0.2.9,']) as header;
do $$ begin perform pg_temp.send('::ffff:192.0.2.1'); end $$;
select is(count(*)::int, 302, 'an IPv4 address written as IPv6 is the same address') from private.rate_limits where ip = '192.0.2.1';

-- The daily job, run the way the scheduler runs it
truncate private.rate_limits;
insert into private.rate_limits (ip, request_at) values ('192.0.2.1', now() - interval '61 minutes'), ('192.0.2.2', now() - interval '59 minutes');
insert into auth.users (id, email, created_at, email_confirmed_at) values
  (gen_random_uuid(), 'unfinished-25h@example.com', now() - interval '25 hours', null),
  (gen_random_uuid(), 'unfinished-23h@example.com', now() - interval '23 hours', null),
  (gen_random_uuid(), 'finished@example.com', now() - interval '90 days', now() - interval '90 days');
select is(schedule, '0 19 * * *', 'the job runs daily, at 3:00 in Cebu') from cron.job where jobname = 'delete-old-data' and active;
do $$ begin execute (select command from cron.job where jobname = 'delete-old-data'); end $$;
select results_eq('select host(ip) from private.rate_limits', $$values ('192.0.2.2')$$, 'addresses older than 1 hour are deleted');
select results_eq($$select email::text from auth.users where email like '%@example.com' order by email$$,
  $$values ('finished@example.com'), ('unfinished-23h@example.com')$$, 'only an account that never entered its code is deleted, after 1 day');

select * from finish();
rollback;
