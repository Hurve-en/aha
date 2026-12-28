-- Fixes from the security check of slice 2.

-- AHA only uses codes sent by email. But Supabase Auth also takes a password from anyone who types an email address,
-- and has no setting to turn that off. So no account ever keeps one, and no password can open an account.
create function private.remove_password() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.encrypted_password := '';
  return new;
end $$;
create trigger remove_password before insert or update of encrypted_password on auth.users
  for each row execute function private.remove_password();
update auth.users set encrypted_password = '' where encrypted_password <> '';

-- Like before, and logins that weren't used for 60 days. refreshed_at is in UTC, and empty until the first refresh.
create or replace function private.delete_old_data() returns void
language sql set search_path = '' as $$
  delete from private.rate_limits where request_at < now() - interval '1 hour';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 day';
  delete from auth.audit_log_entries where created_at < now() - interval '1 day';
  delete from public.plans where deletes_at <= now();
  delete from auth.sessions where coalesce(refreshed_at at time zone 'UTC', created_at) < now() - interval '60 days';
$$;

-- False if a text has a character that nobody can see: control, line break, odd space, invisible or text direction.
-- Emoji may keep the ones they are built with, so those are taken out first: 1️⃣, ❤️ and 👩‍🚀.
create function private.is_readable(p_text text) returns boolean
language sql immutable set search_path = '' as $$
  select regexp_replace(p_text,
    '[0-9#*]\uFE0F\u20E3'
    '|[\u00A9\u00AE\u203C\u2049\u2122\u2139\u2190-\u27BF\u2900-\u2BFF\u3030\u303D\u3297\u3299\U0001F000-\U0001FAFF]'
    '(\uFE0F|\uFE0F?\u200D(?=[\u2190-\u27BF\u2900-\u2BFF\U0001F000-\U0001FAFF]))', '', 'g')
    !~ ('[\u0001-\u001F\u007F-\u00A0\u00AD\u034F\u061C\u115F\u1160\u1680\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F'
      '\u205F-\u206F\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFC\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U00013430-\U0001343F\U000E0000-\U000E0FFF]')
$$;

-- Two names with the same key look the same. ❤ and ❤️ differ only in an invisible character.
create function private.name_key(p_name text) returns text
language sql immutable set search_path = '' as $$
  select lower(normalize(translate(p_name, U&'\200D\FE0F', ''), NFKC))
$$;

alter table public.plans add constraint plans_title_readable check (private.is_readable(title));
alter table public.travellers add constraint travellers_name_readable check (private.is_readable(name));

drop index public.travellers_different_names;
create unique index travellers_different_names on public.travellers (plan_id, private.name_key(name));

-- Like before, with readable names and titles, and at most 50 saved plans per account.
create or replace function public.create_plan(
  p_id uuid, p_title text, p_names text[], p_area_ids text[], p_categories text[], p_budget_pesos int default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.my_id();
  v_title text := btrim(p_title);
  v_names text[];
  v_plan public.plans;
begin
  perform private.check_outing_input(p_area_ids, p_categories, p_budget_pesos);
  if coalesce(char_length(v_title), 0) not between 1 and 80 or not private.is_readable(v_title) then
    perform private.fail('invalid_title', 400);
  end if;
  select array_agg(btrim(name) order by position) into v_names from unnest(p_names) with ordinality as n(name, position);
  -- One name per area, each 1 to 40 readable characters, and no two that look the same.
  if cardinality(v_names) is distinct from cardinality(p_area_ids) or cardinality(p_area_ids) <> (
    select count(distinct private.name_key(name)) from unnest(v_names) as n(name) where char_length(name) between 1 and 40 and private.is_readable(name)
  ) then
    perform private.fail('invalid_names', 400);
  end if;
  -- Without this, Postgres would refuse the empty id and write the title to its log.
  if p_id is null then
    perform private.fail('id_already_used', 409);
  end if;
  -- One save at a time per account, so saves at the same moment can't pass the limit together.
  perform pg_advisory_xact_lock(hashtextextended(v_me::text, 0));
  insert into public.plans (id, organizer_id, title, categories, budget_pesos)
  values (p_id, v_me, v_title, p_categories, p_budget_pesos)
  on conflict (id) do nothing returning * into v_plan;
  if found then
    if (select count(*) from public.plans where organizer_id = v_me and deletes_at > now()) > 50 then
      perform private.fail('too_many_plans', 409);
    end if;
    insert into public.travellers (plan_id, position, name, area_id)
    select p_id, position, name, area_id from unnest(v_names, p_area_ids) with ordinality as t(name, area_id, position);
    return private.plan_view(v_plan);
  end if;
  -- The same request again, because its first answer got lost. Anything else needs its own id.
  select * into v_plan from public.plans
  where id = p_id and organizer_id = v_me and deletes_at > now() and title = v_title
    and categories = p_categories and budget_pesos is not distinct from p_budget_pesos
    and (select array_agg(name order by position) from public.travellers where plan_id = p_id) = v_names
    and private.area_ids(p_id) = p_area_ids;
  if not found then
    perform private.fail('id_already_used', 409);
  end if;
  return private.plan_view(v_plan);
end $$;
