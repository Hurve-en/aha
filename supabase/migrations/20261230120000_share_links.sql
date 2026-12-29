-- Slice 3: the start time, the link, who can come, and the friends' answers. The friends' own functions come later.

alter table public.plans
  add column starts_at timestamptz,
  add column share_token text unique,
  add column changed_at timestamptz not null default now(),
  add constraint plans_link_has_start check ((starts_at is null) = (share_token is null));
update public.plans set changed_at = deletes_at - interval '30 days';

alter table public.travellers
  add column id uuid not null default gen_random_uuid() unique,
  add column cannot_come boolean not null default false,
  add column answer_changed boolean not null default false;

create table public.place_answers (
  traveller_id uuid not null references public.travellers (id) on delete cascade,
  place_id text not null references public.places,
  works_for_me boolean not null,
  primary key (traveller_id, place_id)
);
-- No policy and no grant, on purpose, like the other plan tables.
alter table public.place_answers enable row level security;

-- Every real change by the organizer goes through here. A shared plan is deleted 30 days after its start: friends were promised that date.
create function private.mark_changed(p_plan_id uuid) returns public.plans
language sql set search_path = '' as $$
  update public.plans set changed_at = now(), deletes_at = coalesce(starts_at, now()) + interval '30 days' where id = p_plan_id returning *
$$;

-- The caller gives the time, read with clock_timestamp() after locking the plan. now() is when the request started.
create function private.link_state(p_starts_at timestamptz, p_is_final boolean, p_at timestamptz) returns text
language sql stable set search_path = '' as $$
  select case
    when p_at >= p_starts_at + interval '24 hours' then 'expired'
    when p_is_final or p_at >= p_starts_at then 'closed'
    else 'open' end
$$;

-- Only the people who can come. private.area_ids stays the whole group: create_plan compares a repeated save with it.
create function private.coming_area_ids(p_plan_id uuid) returns text[]
language sql stable set search_path = '' as $$
  select array_agg(area_id order by position) from public.travellers where plan_id = p_plan_id and not cannot_come
$$;

create or replace function private.plan_view(p_plan public.plans) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_area_ids text[] := private.coming_area_ids(p_plan.id);
  v_declined text[] := private.declined_ids(p_plan.id);
begin
  return private.search_answer(v_area_ids, p_plan.categories, p_plan.budget_pesos, v_declined) || jsonb_build_object(
    'id', p_plan.id, 'title', p_plan.title, 'categories', p_plan.categories, 'budget_pesos', p_plan.budget_pesos,
    'starts_at', p_plan.starts_at, 'deletes_at', p_plan.deletes_at, 'declined_count', cardinality(v_declined),
    'names', (select jsonb_agg(name order by position) from public.travellers where plan_id = p_plan.id and not cannot_come),
    'friends', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'cannot_come', t.cannot_come, 'answer_changed', t.answer_changed, 'answers', (
          select coalesce(jsonb_agg(jsonb_build_object('place_id', a.place_id, 'works_for_me', a.works_for_me) order by a.place_id), '[]')
          from public.place_answers a where a.traveller_id = t.id)
      ) order by t.position), '[]') from public.travellers t where t.plan_id = p_plan.id and t.position > 1),
    'final_outing', case when p_plan.final_place_ids is not null then
      private.outing_json(p_plan.final_place_ids, v_area_ids) || jsonb_build_object('moved_down', false) end,
    'closed_place_ids', (
      select coalesce(jsonb_agg(id), '[]') from public.places where id = any (p_plan.final_place_ids) and not is_active));
end $$;

create or replace function public.list_plans() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.my_id();
begin
  return (
    select coalesce(jsonb_agg(private.plan_summary(p) order by p.changed_at desc, p.id), '[]')
    from public.plans p where p.organizer_id = v_me and p.deletes_at > now()
  );
end $$;

-- 30 days from this tap, never 30 on top of what is left. A shared plan keeps its own date.
create or replace function public.keep_plan(p_plan_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.starts_at is null then
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return private.plan_summary(v_plan);
end $$;

create or replace function public.decline_places(p_plan_id uuid, p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
  v_declined text[] := private.declined_ids(p_plan_id);
  v_new text[];
begin
  if coalesce(cardinality(p_place_ids), 0) not between 1 and 15 or exists (
    select 1 from unnest(p_place_ids) as asked(id)
    where not exists (
      select 1 from public.places p where p.id = asked.id and (p.category = any (v_plan.categories) or v_plan.categories = '{anything}')
    )
  ) then
    perform private.fail('unknown_place', 400);
  end if;
  select array_agg(distinct id) into v_new from unnest(p_place_ids) as asked(id) where id <> all (v_declined);
  if v_new is not null then
    if not exists (
      select 1 from private.rank_outings(private.coming_area_ids(p_plan_id), v_plan.categories, v_plan.budget_pesos, 1, v_declined || v_new)
    ) then
      perform private.fail('nothing_left', 409);
    end if;
    insert into public.declined_places (plan_id, place_id) select p_plan_id, unnest(v_new);
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return private.plan_view(v_plan);
end $$;

-- Without a list, everything comes back. An empty list brings back nothing.
create or replace function public.restore_places(p_plan_id uuid, p_place_ids text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
begin
  delete from public.declined_places where plan_id = p_plan_id and (p_place_ids is null or place_id = any (p_place_ids));
  if found then
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return private.plan_view(v_plan);
end $$;

create or replace function public.finalize_plan(p_plan_id uuid, p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.final_place_ids = p_place_ids then
    return private.plan_view(v_plan);
  end if;
  if v_plan.final_place_ids is not null then
    perform private.fail('plan_final', 409);
  end if;
  if not exists (
    select 1 from private.rank_outings(
      private.coming_area_ids(p_plan_id), v_plan.categories, v_plan.budget_pesos, 5, private.declined_ids(p_plan_id)) as shown
    where shown.place_ids = p_place_ids
  ) then
    perform private.fail('outing_not_suggested', 409);
  end if;
  update public.plans set final_place_ids = p_place_ids where id = p_plan_id;
  return private.plan_view(private.mark_changed(p_plan_id));
end $$;

create or replace function public.undo_final(p_plan_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
begin
  if v_plan.final_place_ids is not null then
    update public.plans set final_place_ids = null where id = p_plan_id;
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return private.plan_view(v_plan);
end $$;

-- Without a start time, or with the one it has, a shared plan gives the same link again.
create function public.create_share_link(p_plan_id uuid, p_starts_at timestamptz default null, p_replace boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_plan(p_plan_id);
  v_now timestamptz := clock_timestamp();
  v_starts_at timestamptz := coalesce(p_starts_at, v_plan.starts_at);
  v_token text := v_plan.share_token;
begin
  if private.link_state(v_plan.starts_at, false, v_now) = 'expired' then
    perform private.fail('link_expired', 404);
  end if;
  if not exists (select 1 from public.travellers where plan_id = p_plan_id and position > 1) then
    perform private.fail('friend_required', 409);
  end if;
  if v_starts_at is null or (v_starts_at is distinct from v_plan.starts_at
    and (v_starts_at <= v_now or v_starts_at > v_now + interval '90 days')) then
    perform private.fail('start_time_required', 409);
  end if;
  if v_token is null or p_replace then
    v_token := encode(extensions.gen_random_bytes(16), 'hex');
  end if;
  if v_starts_at is distinct from v_plan.starts_at or v_token is distinct from v_plan.share_token then
    update public.plans set starts_at = v_starts_at, share_token = v_token where id = p_plan_id;
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return jsonb_build_object('token', v_plan.share_token, 'starts_at', v_plan.starts_at, 'deletes_at', v_plan.deletes_at);
end $$;

-- p_friend_id is text, so a wrong id gets our error and not one from Postgres.
create function public.set_attendance(p_plan_id uuid, p_friend_id text, p_cannot_come boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans := private.lock_my_open_plan(p_plan_id);
begin
  if p_cannot_come is null or not exists (
    select 1 from public.travellers where plan_id = p_plan_id and position > 1 and id::text = p_friend_id
  ) then
    perform private.fail('invalid_answer', 400);
  end if;
  update public.travellers set cannot_come = p_cannot_come
  where plan_id = p_plan_id and id::text = p_friend_id and cannot_come <> p_cannot_come;
  if found then
    v_plan := private.mark_changed(p_plan_id);
  end if;
  return private.plan_view(v_plan);
end $$;

grant execute on function public.create_share_link, public.set_attendance to authenticated;
