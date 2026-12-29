create table public.plans (
  id uuid primary key,
  organizer_id uuid not null references auth.users on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 80),
  categories text[] not null check (cardinality(categories) between 1 and 3),
  budget_pesos int check (budget_pesos between 0 and 99999),
  final_place_ids text[] check (cardinality(final_place_ids) = cardinality(categories)),
  deletes_at timestamptz not null default now() + interval '30 days'
);
create index on public.plans (organizer_id);

create table public.travellers (
  plan_id uuid not null references public.plans on delete cascade,
  position smallint not null check (position between 1 and 10),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  area_id text not null references public.areas,
  primary key (plan_id, position)
);
create unique index travellers_different_names on public.travellers (plan_id, lower(normalize(name, NFKC)));

create table public.declined_places (
  plan_id uuid not null references public.plans on delete cascade,
  place_id text not null references public.places,
  primary key (plan_id, place_id)
);

-- No policies and no grants, on purpose: only the functions below reach these tables, also for the owner.
alter table public.plans enable row level security;
alter table public.travellers enable row level security;
alter table public.declined_places enable row level security;

-- A key still works for up to an hour after its account is deleted.
create function private.my_id() returns uuid
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid()) then
    perform private.fail('signed_out', 401);
  end if;
  return auth.uid();
end $$;

-- Locks my plan until this request ends, so two changes can't mix. Someone else's plan, an unknown one and one past
-- its deletion time all look the same.
create function private.lock_my_plan(p_plan_id uuid) returns public.plans
language plpgsql set search_path = '' as $$
declare
  v_me uuid := private.my_id();
  v_plan public.plans;
begin
  select * into v_plan from public.plans
  where id = p_plan_id and organizer_id = v_me and deletes_at > now()
  for update;
  if not found then
    perform private.fail('not_found', 404);
  end if;
  return v_plan;
end $$;

create function private.plan_summary(p_plan public.plans) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p_plan.id, 'title', p_plan.title, 'categories', p_plan.categories,
    'is_final', p_plan.final_place_ids is not null, 'deletes_at', p_plan.deletes_at)
$$;

create function public.list_plans() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.my_id();
begin
  return (
    select coalesce(jsonb_agg(private.plan_summary(p) order by p.deletes_at desc, p.id), '[]')
    from public.plans p where p.organizer_id = v_me and p.deletes_at > now()
  );
end $$;

-- 30 days from this tap, never 30 on top of what is left. So nobody can keep a plan for longer without tapping again.
create function public.keep_plan(p_plan_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  update public.plans set deletes_at = default where id = v_plan.id returning * into v_plan;
  return private.plan_summary(v_plan);
end $$;

create function public.delete_plan(p_plan_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.my_id();
begin
  delete from public.plans where id = p_plan_id and organizer_id = v_me;
end $$;

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.my_id();
begin
  delete from auth.users where id = v_me;
  -- Supabase Auth also writes the email here, and it would stay.
  delete from auth.audit_log_entries where payload ->> 'actor_id' = v_me::text;
end $$;

grant execute on function public.list_plans, public.keep_plan, public.delete_plan, public.delete_account to authenticated;

create or replace function private.delete_old_data() returns void
language sql set search_path = '' as $$
  delete from private.rate_limits where request_at < now() - interval '1 hour';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 day';
  delete from auth.audit_log_entries where created_at < now() - interval '1 day';
  delete from public.plans where deletes_at <= now();
$$;
