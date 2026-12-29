-- A saved "Anything" plan, from saving to undoing the final place. Every person, area and place here is made up.
begin;
select no_plan();

truncate public.plans, public.areas, public.places cascade;
insert into public.areas (id, name, municipality, lat, lon) values ('town', 'Town', 'Testville', 10.5, 123.5);
insert into public.places (id, name, kind, lat, lon, municipality, price_pesos)
select id, id, kind, 10, 123, 'Testville', 100 from (values
  ('eat-1', 'restaurant'), ('eat-2', 'restaurant'), ('cafe-1', 'cafe'), ('sing-1', 'karaoke')) as made_up(id, kind);
insert into public.travel_times (place_id, area_id, minutes, needs_ferry)
select id, 'town', minutes, false from (values ('eat-1', 10), ('eat-2', 25), ('cafe-1', 20), ('sing-1', 30)) as made_up(id, minutes);

create function pg_temp.plan_id() returns uuid language sql immutable as $$ select '00000000-0000-4000-8000-000000000011'::uuid $$;
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-8000-000000000001', 'person-1@example.com', now());
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}', true);
create function pg_temp.shown(answer jsonb) returns text language sql as $$
  select coalesce(string_agg(outing #>> '{stops,0,id}', ', ' order by n), 'none')
  from jsonb_array_elements(answer -> 'outings') with ordinality as o(outing, n) $$;
create function pg_temp.error_code(query text) returns text language plpgsql as $$
begin
  execute query;
  return 'no error';
exception when sqlstate 'PGRST' then
  return sqlerrm::json ->> 'code';
end $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select is(pg_temp.shown(public.create_plan(pg_temp.plan_id(), 'Any', '{Ana}', '{town}', '{anything}')), 'eat-1, cafe-1, sing-1', 'saved with the fairest of each kind');
select is(public.get_plan(pg_temp.plan_id()) -> 'categories', '["anything"]'::jsonb, 'it opens as an Anything plan');
select is(public.list_plans() #> '{0,categories}', '["anything"]'::jsonb, 'and is listed as one');
select is(pg_temp.shown(public.decline_places(pg_temp.plan_id(), '{eat-1}')), 'cafe-1, eat-2, sing-1', 'the next restaurant takes the turn of the declined one');
select is(pg_temp.error_code($$select public.decline_places(pg_temp.plan_id(), '{nowhere}')$$), 'unknown_place', 'a place that does not exist is refused');
select is(pg_temp.shown(public.decline_places(pg_temp.plan_id(), '{cafe-1,sing-1}')), 'eat-2', 'a kind with nothing left is skipped');
select is(pg_temp.error_code($$select public.decline_places(pg_temp.plan_id(), '{eat-2}')$$), 'nothing_left', 'the last place cannot be declined');
select is(pg_temp.shown(public.restore_places(pg_temp.plan_id(), '{cafe-1,sing-1}')), 'cafe-1, eat-2, sing-1', 'undoing the last decline');
select is(pg_temp.shown(public.restore_places(pg_temp.plan_id())), 'eat-1, cafe-1, sing-1', 'starting again');
select is(pg_temp.error_code($$select public.finalize_plan(pg_temp.plan_id(), '{eat-2}')$$), 'outing_not_suggested', 'a place that is not shown cannot be final');
select is(public.finalize_plan(pg_temp.plan_id(), '{cafe-1}') #>> '{final_outing,stops,0,category}', 'cafe', 'the final place keeps its real category');
select is(public.undo_final(pg_temp.plan_id()) -> 'final_outing', 'null'::jsonb, 'undoing the final place');

select * from finish();
rollback;
