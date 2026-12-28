create unlogged table private.rate_limits (
  ip inet not null,
  request_at timestamptz not null default now()
);
create index on private.rate_limits (ip, request_at);
alter table private.rate_limits enable row level security;

-- The last address is the one the local gateway adds. Any before it come from the caller and can be fake.
-- Requests without a usable address share 0.0.0.0, so leaving it out doesn't avoid the limit.
create function private.request_address() returns inet
language sql stable set search_path = '' as $$
  select case
    when not coalesce(pg_input_is_valid(address, 'inet'), false) then '0.0.0.0'
    when family(address::inet) = 6 then network(set_masklen(address::inet, 64))::inet
    else address::inet
  end
  from (select regexp_replace(trim(split_part(
    current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', -1)), '^::ffff:(?=\d+\.)', '', 'i')) as last_hop(address)
$$;

-- Callers need to run the check, but private stays closed to them and public would offer it in the API.
create schema gateway;

create function gateway.check_request() returns void
language plpgsql security definer set search_path = '' as $$
declare v_ip inet := private.request_address();
begin
  -- Reads run in a read-only transaction, so they can't be counted. Functions do the heavy work, so they need POST.
  if current_setting('request.method', true) in ('GET', 'HEAD') then
    -- The path arrives still encoded, so /%72pc/ is /rpc/ too. No table name needs a %.
    if current_setting('request.path', true) ~ '(^|/)rpc/|%' then
      perform private.fail('use_post', 405);
    end if;
    return;
  end if;
  if (select count(*) from private.rate_limits where ip = v_ip and request_at > now() - interval '5 minutes') >= 300 then
    perform private.fail('rate_limited', 429);
  end if;
  insert into private.rate_limits (ip) values (v_ip);
end $$;

grant usage on schema gateway to anon, authenticated, service_role;
grant execute on function gateway.check_request to anon, authenticated, service_role;

-- NOT switched on here, on purpose. Online, more than one proxy handles a request, and the last address could be
-- one of theirs: everyone would then share one limit. Check this on the online project first:
--   1. Add a temporary function that returns only the caller's own x-forwarded-for, cf-connecting-ip and x-real-ip.
--   2. Call it with made-up X-Forwarded-For and CF-Connecting-IP values, from Wi-Fi and from mobile data.
--   3. Trust the entry that shows the real public address both times. If it isn't the last X-Forwarded-For address,
--      change private.request_address().
--   4. Drop the function, then switch the check on in a new migration. On a local database, run it by hand:
--        alter role authenticator set pgrst.db_pre_request = 'gateway.check_request';
--        notify pgrst, 'reload config';

create function private.delete_old_data() returns void
language sql set search_path = '' as $$
  delete from private.rate_limits where request_at < now() - interval '1 hour';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 day';
$$;

create extension if not exists pg_cron with schema pg_catalog;
-- 19:00 UTC is 3:00 in Cebu.
select cron.schedule('delete-old-data', '0 19 * * *', 'select private.delete_old_data()');
