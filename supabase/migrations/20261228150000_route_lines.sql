-- The lines the map draws for a trip. Kept apart from the travel times, so searching stays as fast as it was.
-- parts holds the trip in travel order, split by spaces: R (road), F (ferry) or W (walk), then the encoded polyline.
create table public.travel_lines (
  place_id text not null,
  area_id text not null,
  parts text not null check (parts ~ '^[RFW][\x3F-\x7E]+( [RFW][\x3F-\x7E]+)*$'),
  primary key (place_id, area_id),
  foreign key (place_id, area_id) references public.travel_times on delete cascade
);
create table public.place_travel_lines (
  from_place_id text not null,
  to_place_id text not null,
  parts text not null check (parts ~ '^[RFW][\x3F-\x7E]+( [RFW][\x3F-\x7E]+)*$'),
  primary key (from_place_id, to_place_id),
  foreign key (from_place_id, to_place_id) references public.place_travel_times on delete cascade
);
-- No policies and no grants, on purpose: only route_lines reads these tables.
alter table public.travel_lines enable row level security;
alter table public.place_travel_lines enable row level security;

create function private.line_parts(p_parts text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_agg(jsonb_build_object(
    'kind', case left(part, 1) when 'R' then 'road' when 'F' then 'ferry' when 'W' then 'walk' end, 'line', substr(part, 2)) order by n)
  from string_to_table(p_parts, ' ') with ordinality as split(part, n)
$$;

-- The lines for one opened outing. A leg without a line, or with an unknown id, is null: the map then draws nothing for it.
create function public.route_lines(p_area_ids text[], p_place_ids text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(cardinality(p_area_ids), 0) not between 1 and 10 then
    perform private.fail('invalid_group_size', 400);
  end if;
  if coalesce(cardinality(p_place_ids), 0) not between 1 and 3 or array_ndims(p_place_ids) <> 1 then
    perform private.fail('invalid_stops', 400);
  end if;
  return jsonb_build_object(
    'to_first_stop', (
      select jsonb_agg(private.line_parts(l.parts) order by a.position)
      from unnest(p_area_ids) with ordinality as a(id, position)
      left join public.travel_lines l on l.place_id = p_place_ids[1] and l.area_id = a.id),
    'between_stops', (
      select coalesce(jsonb_agg(private.line_parts(l.parts) order by s.position), '[]')
      from unnest(p_place_ids[2:]) with ordinality as s(id, position)
      left join public.place_travel_lines l on l.from_place_id = p_place_ids[s.position] and l.to_place_id = s.id));
end $$;
grant execute on function public.route_lines to anon, authenticated;
