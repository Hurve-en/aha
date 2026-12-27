create schema private;

-- Start closed: anything new must be granted by name.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

create table public.areas (
  id text primary key,
  name text not null,
  municipality text not null,
  island text,
  lat double precision not null,
  lon double precision not null,
  is_active boolean not null default true
);

create table public.places (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction')),
  category text not null generated always as (case when kind in ('karting', 'karaoke') then 'games' else kind end) stored,
  tags text[] not null default '{}',
  lat double precision not null,
  lon double precision not null,
  municipality text not null,
  island text,
  price_level smallint check (price_level between 1 and 4),
  price_note text,
  price_checked_on date,
  osm_id text,
  sources jsonb not null default '[]',
  is_active boolean not null default true
);

create table public.travel_times (
  place_id text not null references public.places on delete cascade,
  area_id text not null references public.areas,
  minutes smallint not null check (minutes >= 0),
  needs_ferry boolean not null,
  primary key (place_id, area_id)
);

alter table public.areas enable row level security;
alter table public.places enable row level security;
alter table public.travel_times enable row level security;

create policy "Anyone can read areas in use" on public.areas for select to anon, authenticated using (is_active);
create policy "Anyone can read places" on public.places for select to anon, authenticated using (true);
create policy "Anyone can read travel times" on public.travel_times for select to anon, authenticated using (true);

grant select on public.areas, public.places, public.travel_times to anon, authenticated;

-- PostgREST turns this into an HTTP error with this status and code.
create function private.fail(p_code text, p_status int) returns void
language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PGRST' using
    message = json_build_object('code', p_code, 'message', p_code)::text,
    detail = json_build_object('status', p_status, 'headers', json_build_object())::text;
end $$;

create function private.check_request_input(p_area_ids text[], p_category text, p_budget_pesos int) returns void
language plpgsql set search_path = '' as $$
begin
  if coalesce(cardinality(p_area_ids), 0) not between 1 and 10 then
    perform private.fail('invalid_group_size', 400);
  end if;
  if exists (
    select 1 from unnest(p_area_ids) as requested(id)
    where not exists (select 1 from public.areas a where a.id = requested.id and a.is_active)
  ) then
    perform private.fail('unknown_area', 400);
  end if;
  if not exists (select 1 from public.places where category = p_category and is_active) then
    perform private.fail('unknown_category', 400);
  end if;
  if p_budget_pesos < 200 then
    perform private.fail('invalid_budget', 400);
  end if;
end $$;

-- The only ranking in AHA. With a budget, unknown prices are returned so the caller can count them.
create function private.rank_places(p_area_ids text[], p_category text, p_budget_pesos int)
returns table (place_id text, unknown_price boolean)
language sql stable set search_path = '' as $$
  select p.id, p.price_level is null
  from public.places p
  cross join unnest(p_area_ids) as a(area_id)
  left join public.travel_times t on t.place_id = p.id and t.area_id = a.area_id
  where p.is_active and p.category = p_category
    and (p_budget_pesos is null or p.price_level is null or p.price_level <=
         case when p_budget_pesos >= 1000 then 3 when p_budget_pesos >= 500 then 2 else 1 end)
  group by p.id
  having count(t.minutes) = cardinality(p_area_ids)
  order by max(t.minutes), sum(t.minutes), p.id collate "C"
$$;

create function private.suggested_place(p_place_id text, p_area_ids text[]) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'category', p.category, 'kind', p.kind, 'tags', p.tags,
    'lat', p.lat, 'lon', p.lon, 'municipality', p.municipality, 'island', p.island,
    'price_level', p.price_level, 'price_note', p.price_note, 'price_checked_on', p.price_checked_on,
    'longest_trip_minutes', max(t.minutes), 'total_trip_minutes', sum(t.minutes), 'needs_ferry', bool_or(t.needs_ferry),
    'trips', jsonb_agg(jsonb_build_object('minutes', t.minutes, 'needs_ferry', t.needs_ferry) order by a.position))
  from public.places p
  cross join unnest(p_area_ids) with ordinality as a(area_id, position)
  join public.travel_times t on t.place_id = p.id and t.area_id = a.area_id
  where p.id = p_place_id
  group by p.id
$$;

create function public.list_categories() returns table (category text, place_count int)
language sql set search_path = '' as $$
  select category, count(*)::int from public.places where is_active group by category having count(*) >= 3 order by category
$$;

create function public.suggest_places(p_area_ids text[], p_category text, p_budget_pesos int default null) returns jsonb
language plpgsql set search_path = '' as $$
begin
  perform private.check_request_input(p_area_ids, p_category, p_budget_pesos);
  return (
    with ranked as (
      select place_id, position, p_budget_pesos is not null and unknown_price as left_out
      from private.rank_places(p_area_ids, p_category, p_budget_pesos) with ordinality as r(place_id, unknown_price, position)
    ), top_3 as (
      select place_id, position from ranked where not left_out order by position limit 3
    )
    select jsonb_build_object(
      'places', (select coalesce(jsonb_agg(private.suggested_place(place_id, p_area_ids) order by position), '[]') from top_3),
      'origins', (
        select jsonb_agg(jsonb_build_object('area_id', a.id, 'name', a.name, 'lat', a.lat, 'lon', a.lon) order by requested.position)
        from unnest(p_area_ids) with ordinality as requested(id, position)
        join public.areas a using (id)),
      'left_out_unknown_price', (select count(*) from ranked where left_out))
  );
end $$;

grant usage on schema private to anon, authenticated;
grant execute on function private.fail, private.check_request_input, private.rank_places, private.suggested_place to anon, authenticated;
grant execute on function public.list_categories, public.suggest_places to anon, authenticated;

-- TEMPORARY: proves that GitHub Actions fails. Removed in the next commit.
create function private.broken_on_purpose() returns trigger
language plpgsql set search_path = '' as $$
declare v_unused int;
begin
  new.name := new.name || '!';
  return new;
end $$;
create trigger broken_on_purpose before update on public.areas for each row execute function private.broken_on_purpose();
create function private.lint_me() returns int
language plpgsql set search_path = '' as $$
declare v_unused int;
begin
  return 1;
end $$;
