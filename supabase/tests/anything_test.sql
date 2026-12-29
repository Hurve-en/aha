-- "Anything": the fairest place of each kind. Every place and area here is made up.
begin;
select no_plan();

truncate public.place_travel_times, public.travel_times, public.places, public.areas cascade;
insert into public.areas (id, name, municipality, lat, lon) select id, id, 'Testville', 10, 123 from unnest(array['ana', 'ben', 'far']) as id;
insert into public.places (id, name, kind, lat, lon, municipality, price_pesos)
select id, id, kind, 10, 123, 'Testville', pesos from (values
  ('eat-1', 'restaurant', 300), ('eat-2', 'restaurant', 100), ('eat-3', 'restaurant', 100), ('cafe-1', 'cafe', 150), ('cafe-2', 'cafe', 90),
  ('mall-1', 'mall', 0), ('kart-1', 'karting', null), ('sing-1', 'karaoke', 400), ('beach-1', 'beach', null), ('sight-1', 'attraction', 50)
) as made_up(id, kind, pesos);
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select id, area_id, minutes, false from (values
  ('eat-1', 10, 12, 100), ('eat-2', 11, 13, 100), ('eat-3', 14, 14, 100), ('cafe-1', 20, 5, 100), ('cafe-2', 30, 30, 100),
  ('mall-1', 15, 15, 60), ('kart-1', 16, 16, 100), ('sing-1', 40, 10, 100), ('beach-1', 90, 90, 70), ('sight-1', 20, 4, 100)
) as made_up(id, ana, ben, far), lateral (values ('ana', ana), ('ben', ben), ('far', far)) as trip(area_id, minutes);

-- "eat-1 12, mall-1 15" for each outing with its longest trip, best first. "moved" is added when it was moved down.
create function pg_temp.summary(answer jsonb) returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', outing #>> '{stops,0,id}', outing ->> 'longest_total_minutes',
    case when (outing ->> 'moved_down')::boolean then 'moved' end), ', ' order by n), 'none')
  from jsonb_array_elements(answer -> 'outings') with ordinality as o(outing, n) $$;
create function pg_temp.anything(area_ids text[], pesos int default null) returns text
language sql as $$select pg_temp.summary(public.suggest_outings(area_ids, '{anything}', pesos))$$;
create function pg_temp.reasons(pesos int) returns jsonb
language sql as $$select public.suggest_outings('{ana}', '{anything}', pesos) - 'outings' - 'origins'$$;
create function pg_temp.error_code(query text) returns text language plpgsql as $$
begin
  execute query;
  return 'no error';
exception when sqlstate 'PGRST' then
  return sqlerrm::json ->> 'code';
end $$;
grant execute on all functions in schema pg_temp to anon;

set local role anon;
select is(pg_temp.anything('{ana,ben}'), 'eat-1 12, mall-1 15, kart-1 16, sight-1 20, cafe-1 20',
  'the fairest of each kind, fairest first, at most 5, and the lower group total wins a tie. The other restaurants and the sixth kind are left out');
select is(pg_temp.anything('{ana}'), 'eat-1 10, mall-1 15, kart-1 16, cafe-1 20, sight-1 20', 'one person');
select is(pg_temp.anything(array_fill('ben'::text, array[10])), 'sight-1 4, cafe-1 5, sing-1 10, eat-1 12, mall-1 15', '10 people');
select is(pg_temp.anything('{ana,ben}', 100), 'eat-2 13, mall-1 15, sight-1 20, cafe-2 30',
  'with a price, the next restaurant that fits takes its turn, and kinds without a fit are skipped');
select is(pg_temp.anything('{ana,ben,far}'), 'mall-1 60, eat-1 100, sight-1 100, cafe-1 100, kart-1 100',
  'with a friend far away, the longest trip still counts first, then the group total');
select is(pg_temp.reasons(100), '{"left_out_unknown_price": 2, "cheapest_pesos": null, "blocked_stops": []}'::jsonb, 'places without a price are counted over all kinds');
select is(pg_temp.reasons(null), '{"left_out_unknown_price": 0, "cheapest_pesos": null, "blocked_stops": []}'::jsonb, 'without a price nothing is left out');
select is(public.suggest_outings('{ana}', '{anything}') #>> '{outings,0,stops,0,category}', 'restaurant', 'a stop says its own category');
select is(pg_temp.error_code(query), 'invalid_stops', 'refused: ' || query) from unnest(array[
  $$select public.suggest_outings('{ana}', '{anything,cafe}')$$, $$select public.suggest_outings('{ana}', '{anything,anything}')$$,
  $$select public.suggest_outings('{ana}', '{}')$$, $$select public.suggest_outings('{ana}', null)$$]) as query;

reset role;
-- For saved plans: declined places are left out, and the next of that kind takes its turn
create function pg_temp.ranked(area_ids text[], left_out text[]) returns text language sql as $$
  select string_agg(concat_ws(' ', place_ids[1], longest_minutes, case when moved_down then 'moved' end), ', ' order by n)
  from private.rank_outings(area_ids, '{anything}', null, 5, left_out) with ordinality as r(place_ids, longest_minutes, group_minutes, moved_down, n) $$;
select is(pg_temp.ranked('{ana,ben}', '{eat-1,kart-1}'), 'eat-2 13, mall-1 15, sight-1 20, cafe-1 20, sing-1 40', 'the next of the same kind takes the turn of a declined place');

-- The far-friend rule also compares kinds with each other: the beach is easier for one friend, and much harder for the other four
update public.travel_times set minutes = case when area_id = 'far' then 95 else 90 end where place_id = 'beach-1';
select is(pg_temp.ranked('{ana,ana,ben,ben,far}', '{cafe-1,cafe-2,sight-1,sing-1}'), 'mall-1 60, eat-1 100, kart-1 100, beach-1 95 moved',
  'a kind that is far for most goes below the others');

update public.places set is_active = id in ('sing-1', 'beach-1');
set local role anon;
select is(pg_temp.anything('{ana,ben}'), 'sing-1 40, beach-1 90', 'two kinds give two outings');
select is(pg_temp.anything('{ana}', 399), 'none', 'nothing fits');
select is(pg_temp.reasons(399), '{"left_out_unknown_price": 1, "cheapest_pesos": 400, "blocked_stops": []}'::jsonb, 'it says what the cheapest place costs');
reset role;
update public.places set is_active = id = 'beach-1';
set local role anon;
select is(pg_temp.reasons(500) -> 'blocked_stops', '[{"category": "anything", "reason": "no_known_price"}]', 'no place has a known price');

select * from finish();
rollback;
