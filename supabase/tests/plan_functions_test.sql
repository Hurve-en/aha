-- Saving, opening and changing a plan. Every person, area and place here is made up.
begin;
select no_plan();

truncate public.plans, public.areas, public.places cascade;
insert into public.areas (id, name, municipality, lat, lon)
select id, initcap(id), 'Testville', 10.5, 123.5 from unnest(array['town', 'far', 'inn']) as id;

-- From "far" and "town". With 1 person in "far" and 4 in "town", the totals are: city 204, side 411, late 810, middle 990.
insert into public.places (id, name, kind, lat, lon, municipality, price_pesos)
select id, initcap(id), kind, 10, 123, 'Testville', pesos from (values
  ('city', 'restaurant', 100), ('side', 'restaurant', 100), ('late', 'restaurant', 100), ('middle', 'restaurant', null),
  ('cafe-a', 'cafe', 50), ('cafe-b', 'cafe', 60), ('beach', 'beach', null),
  ('g1', 'games', null), ('g2', 'games', null), ('g3', 'games', null), ('g4', 'games', null), ('g5', 'games', null), ('g6', 'games', null)
) as made_up(id, kind, pesos);
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select id, area_id, minutes, false from (values
  ('city', 200, 1), ('side', 199, 53), ('late', 210, 150), ('middle', 198, 198)
) as made_up(id, far, town), lateral (values ('far', far), ('town', town)) as trip(area_id, minutes)
union all select 'g' || n, 'inn', 10 + n, false from generate_series(1, 6) as n;
insert into public.place_travel_times (from_place_id, to_place_id, minutes, needs_ferry)
select p.id, c.id, case c.id when 'cafe-a' then 5 else 9 end, false
from public.places p, public.places c where p.category = 'restaurant' and c.category = 'cafe';

create function pg_temp.uid(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id, email, email_confirmed_at) select pg_temp.uid(n), 'person-' || n || '@example.com', now() from generate_series(1, 2) as n;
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
-- "city+cafe-a, side+cafe-a moved"
create function pg_temp.shown(answer jsonb) returns text language sql as $$
  select coalesce(string_agg((select string_agg(stop ->> 'id', '+' order by s) from jsonb_array_elements(outing -> 'stops') with ordinality as x(stop, s))
    || case when (outing ->> 'moved_down')::boolean then ' moved' else '' end, ', ' order by n), 'none')
  from jsonb_array_elements(answer -> 'outings') with ordinality as o(outing, n) $$;
-- Saves plan n: 1 person in "far" and 4 in "town", looking for a restaurant.
create function pg_temp.save(n int, title text default 'Dinner', names text[] default '{Ana,Ben,Cai,Dee,Eli}', categories text[] default '{restaurant}', pesos int default null)
returns jsonb language sql as $$ select public.create_plan(pg_temp.uid(n), title, names, '{far,town,town,town,town}', categories, pesos) $$;
-- Runs as the test's own role: makes plan n end in 3 days, or says whether a change moved it back to 30.
create function pg_temp.age(n int) returns void language sql security definer as $$
  update public.plans set deletes_at = now() + interval '3 days' where id = pg_temp.uid(n) $$;
create function pg_temp.days_left(n int) returns int language sql security definer as $$
  select extract(day from deletes_at - now())::int from public.plans where id = pg_temp.uid(n) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

create temp table calls (query text) on commit drop;
insert into calls values
  ('select public.get_plan(pg_temp.uid(11))'),
  ($$select public.decline_places(pg_temp.uid(11), '{city}')$$),
  ('select public.restore_places(pg_temp.uid(11))'),
  ($$select public.finalize_plan(pg_temp.uid(11), '{city}')$$),
  ('select public.undo_final(pg_temp.uid(11))');
grant select, insert on calls to anon, authenticated;

set local role authenticated;
select pg_temp.log_in(1);

-- Saving
select is(pg_temp.save(11, '  Dinner ', '{" Ana ",Ben,Cai,Dee,Eli}', pesos => 500) - 'outings' - 'friends',
  jsonb_build_object('id', pg_temp.uid(11), 'title', 'Dinner', 'names', '["Ana", "Ben", "Cai", "Dee", "Eli"]'::jsonb,
    'categories', '["restaurant"]'::jsonb, 'budget_pesos', 500, 'deletes_at', now() + interval '30 days', 'declined_count', 0,
    'final_outing', null, 'starts_at', null, 'closed_place_ids', '[]'::jsonb, 'left_out_unknown_price', 1, 'cheapest_pesos', null, 'blocked_stops', '[]'::jsonb,
    'origins', (select jsonb_agg(jsonb_build_object('area_id', id, 'name', initcap(id), 'lat', 10.5, 'lon', 123.5) order by n)
      from unnest('{far,town,town,town,town}'::text[]) with ordinality as o(id, n))),
  'saving returns the whole plan, with spaces around the title and names removed');
select is(jsonb_path_query_array(public.get_plan(pg_temp.uid(11)), '$.friends[*].name'), '["Ben", "Cai", "Dee", "Eli"]', 'the friends are everyone but the organizer');
select is(public.get_plan(pg_temp.uid(11)) -> 'outings',
  public.suggest_outings('{far,town,town,town,town}', '{restaurant}', 500) -> 'outings', 'a saved plan shows the same outings as the search');
select is(public.list_plans() #> '{0,budget_pesos}', '500', 'the list shows the budget');
select is(public.decline_places(pg_temp.uid(11), '{middle}') -> 'left_out_unknown_price', '0', 'a declined place is no longer counted as one without a price');

select is(pg_temp.api_error(query), expected, expected || ': ' || query) from (values
  ($$select pg_temp.save(12, '   ')$$, '400 invalid_title'),
  ($$select pg_temp.save(12, null)$$, '400 invalid_title'),
  ($$select pg_temp.save(12, repeat('x', 81))$$, '400 invalid_title'),
  ($$select pg_temp.save(12, names => null)$$, '400 invalid_names'),
  ($$select pg_temp.save(12, names => '{Ana,Ben,Cai,Dee}')$$, '400 invalid_names'),
  ($$select pg_temp.save(12, names => '{Ana,Ben,Cai,Dee,null}')$$, '400 invalid_names'),
  ($$select pg_temp.save(12, names => '{Ana,Ben,Cai,Dee," "}')$$, '400 invalid_names'),
  ($$select pg_temp.save(12, names => array['Ana', 'Ben', 'Cai', 'Dee', repeat('x', 41)])$$, '400 invalid_names'),
  ($$select pg_temp.save(12, names => '{Ana,Ben,Cai,Dee,ＡＮＡ}')$$, '400 invalid_names'),
  ($$select pg_temp.save(12, categories => '{nope}')$$, '400 unknown_category'),
  ($$select pg_temp.save(null)$$, '409 id_already_used'),
  ($$select pg_temp.save(11, pesos => 400)$$, '409 id_already_used'),
  ($$select pg_temp.save(11, 'Lunch', pesos => 500)$$, '409 id_already_used'),
  ($$select pg_temp.save(11, names => '{Ben,Ana,Cai,Dee,Eli}', pesos => 500)$$, '409 id_already_used'),
  ($$select public.create_plan(pg_temp.uid(11), 'Dinner', '{Ana,Ben,Cai,Dee,Eli}', '{town,far,town,town,town}', '{restaurant}', 500)$$, '409 id_already_used')
) as wrong(query, expected);

-- The far-friend rule is worked out again after every decline
select is(pg_temp.shown(pg_temp.save(12)), 'city, middle moved, side moved, late', 'before any decline, middle and side are far for most');
select pg_temp.age(12);
select is(pg_temp.shown(public.decline_places(pg_temp.uid(12), '{city}')), 'side, late, middle moved',
  'after the best is declined, side is fine again and rises above middle, which is still far for most');
select is(pg_temp.days_left(12), 30, 'declining keeps the plan 30 more days');
select is(pg_temp.shown(public.decline_places(pg_temp.uid(12), '{side}')), 'middle, late', 'after side is declined, middle moves back up');

-- Declining
select pg_temp.age(12);
select is(public.decline_places(pg_temp.uid(12), '{city,side}') -> 'declined_count', '2', 'the same places again change nothing');
select is(pg_temp.save(12) -> 'declined_count', '2', 'saving again after declines returns the plan as it is now');
select is(pg_temp.api_error(format('select public.decline_places(pg_temp.uid(12), %L)', ids)), expected, expected || ' for ' || coalesce(ids, 'null')) from (values
  (null, '400 unknown_place'), ('{}', '400 unknown_place'), ('{late,nope}', '400 unknown_place'), ('{late,null}', '400 unknown_place'), ('{late,beach}', '400 unknown_place'),
  ('{' || repeat('late,', 15) || 'late}', '400 unknown_place'), ('{late,middle}', '409 nothing_left')
) as wrong(ids, expected);
select is(public.get_plan(pg_temp.uid(12)) -> 'declined_count', '2', 'a refused decline saves nothing');

-- Bringing places back
select is(public.restore_places(pg_temp.uid(12), '{}') -> 'declined_count', '2', 'an empty list brings nothing back');
select is(public.restore_places(pg_temp.uid(12), '{late}') -> 'declined_count', '2', 'a place that was not declined changes nothing');
select is(pg_temp.days_left(12), 3, 'none of these moved the end date');
select is(pg_temp.shown(public.restore_places(pg_temp.uid(12), '{side,late}')), 'side, late, middle moved', 'undoing the last decline keeps the earlier one');
select is(pg_temp.days_left(12), 30, 'bringing a place back keeps the plan 30 more days');
select is(pg_temp.shown(public.restore_places(pg_temp.uid(12))), 'city, middle moved, side moved, late', 'without a list everything comes back');

-- Outings with 2 stops
select is(pg_temp.shown(pg_temp.save(13, categories => '{restaurant,cafe}', pesos => 155)), 'side+cafe-a, city+cafe-a, late+cafe-a', 'a plan with 2 stops and a budget: the cafe adds 5 minutes for everyone, so side is no longer far for most');
select is(pg_temp.api_error($$select public.decline_places(pg_temp.uid(13), '{cafe-a}')$$), '409 nothing_left', 'the budget still counts after a decline');

-- Making it final
select is(pg_temp.api_error(format('select public.finalize_plan(pg_temp.uid(13), %L)', ids)), '409 outing_not_suggested', 'cannot make final: ' || coalesce(ids, 'null'))
from unnest(array[null, '{}', '{city}', '{cafe-a,city}', '{city,cafe-b}']) as ids;
select public.create_plan(pg_temp.uid(14), 'Games', '{Ana}', '{inn}', '{games}');
select is(pg_temp.api_error($$select public.finalize_plan(pg_temp.uid(14), '{g6}')$$), '409 outing_not_suggested', 'the sixth outing was never shown');
select pg_temp.age(13);
select is(pg_temp.shown(jsonb_build_object('outings', jsonb_build_array(public.finalize_plan(pg_temp.uid(13), '{side,cafe-a}') -> 'final_outing'))),
  'side+cafe-a', 'the final outing has every stop in order');
select is(pg_temp.days_left(13), 30, 'making it final keeps the plan 30 more days');
select pg_temp.age(13);
select is(public.finalize_plan(pg_temp.uid(13), '{side,cafe-a}') -> 'deletes_at', to_jsonb(now() + interval '3 days'), 'the same final again changes nothing');
select is(pg_temp.shown(public.get_plan(pg_temp.uid(13))), 'side+cafe-a, city+cafe-a, late+cafe-a', 'the other outings stay filled in');
select is(pg_temp.api_error(query), '409 plan_final', 'on a final plan: ' || query) from unnest(array[
  $$select public.finalize_plan(pg_temp.uid(13), '{city,cafe-a}')$$, $$select public.finalize_plan(pg_temp.uid(13), null)$$,
  $$select public.decline_places(pg_temp.uid(13), '{city}')$$, $$select public.restore_places(pg_temp.uid(13))$$]) as query;

-- Places close and an area is switched off
reset role;
update public.places set is_active = false where id in ('side', 'g1');
update public.areas set is_active = false where id = 'far';
set local role authenticated;
select is(public.get_plan(pg_temp.uid(13)) #>> '{final_outing,stops,0,id}' || (public.get_plan(pg_temp.uid(13)) ->> 'closed_place_ids'), 'side["side"]',
  'a closed place stays in the final outing and is named');
select is(pg_temp.api_error($$select public.finalize_plan(pg_temp.uid(14), '{g1}')$$), '409 outing_not_suggested', 'a place that just closed cannot be made final');
select is(jsonb_array_length(public.get_plan(pg_temp.uid(12)) -> 'origins'), 5, 'a plan still opens after its area is switched off');

-- Undoing
select is(public.undo_final(pg_temp.uid(13)) -> 'final_outing', 'null', 'the plan is open again');
select is(pg_temp.days_left(13), 30, 'undoing keeps the plan 30 more days');
select pg_temp.age(13);
select is(public.undo_final(pg_temp.uid(13)) -> 'deletes_at', to_jsonb(now() + interval '3 days'), 'undoing an open plan changes nothing');

-- Someone else, a plan past its time, a deleted account, and signed out
select pg_temp.log_in(2);
select is(pg_temp.api_error(query), '404 not_found', 'someone else: ' || query) from calls;
select is(pg_temp.api_error($$select public.create_plan(pg_temp.uid(14), 'Games', '{Ana}', '{inn}', '{games}')$$), '409 id_already_used', 'someone else cannot reach a plan by saving it again');
reset role;
update public.plans set deletes_at = now() where id = pg_temp.uid(11);
set local role authenticated;
select pg_temp.log_in(1);
select is(pg_temp.api_error(query), '404 not_found', 'past its time: ' || query) from calls;
insert into calls values ($$select public.create_plan(pg_temp.uid(15), 'Games', '{Ana}', '{inn}', '{games}')$$);
select pg_temp.log_in(9);
select is(pg_temp.api_error(query), '401 signed_out', 'deleted account: ' || query) from calls;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(query, '42501', null, 'signed out: ' || query) from calls;

select * from finish();
rollback;
