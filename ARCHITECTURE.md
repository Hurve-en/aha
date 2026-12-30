# Architecture: AHA

Built from a working prototype on 2026-12-27. **[Tested]** means it ran on this Mac. **[Changed since the prototype]** means the Manager changed it afterwards, so it needs a new test. Links go to the official page that supports a claim. **[Not verified]** means exactly that.

## System design

- **Parts and what each one does:**

| Part | Job |
|---|---|
| `apps/mobile` (Expo) | The organizer's app: enter the group, see up to 5 outings, save, share |
| `apps/web` (Astro, static) | Explains AHA, and hosts the page where friends respond |
| Supabase Postgres | Holds the data **and the logic**. Every action is a database function called over HTTPS |
| Supabase Auth | Organizer login, from slice 2 |
| Supabase Edge Functions | Slice 4 only, because the Google key must stay on a server |
| `tools/` on the Mac | Calculates travel times with OSRM. Never runs online |

- **Main choice:** the ranking is one SQL function, used by the anonymous screen, saved plans and the friend link. There is no separate API server, and no ranking code in the app. We give up offline suggestions, and the logic is in SQL, not TypeScript.
- **PostGIS is not needed.** Everything looks up saved minutes, not distances. Don't enable it.
- **Launch order:** iPhone first, then Android from the same code.
- **Expected load:** tens of groups a week at first. Not measured.
- **What breaks first with more users:**
  1. The free Supabase project pauses when it is quiet (see "What can fail").
  2. Google ratings: 1,000 free lookups a month, from slice 4.
  3. Hand-checked prices going out of date.
  4. Database size is far away: 191 areas × 999 places is 27 MB of the [500 MB free limit](https://supabase.com/pricing), and a 10-person search took about 115 ms **[Tested]**.

### Repo layout

```text
apps/mobile/           Expo app
apps/web/              Astro site
packages/api/index.ts  The TypeScript types in this document. Types only
supabase/config.toml, migrations/, tests/, functions/ (slice 4)
data/places.json       Owned by the place data work
data/areas.json        Starting areas. Made once, then checked by a person
data/crossings.json    Ferry crossings
data/travel-times.csv  place_id,area_id,minutes,needs_ferry
data/place-travel-times.csv  from_place_id,to_place_id,minutes,needs_ferry (1B)
tools/travel-times.ts  Reads data/*.json, asks OSRM, writes the CSV
tools/make-seed.ts     Turns data/ into supabase/seed.sql, which is committed
tools/route-lines.ts   Asks OSRM for the road lines, writes supabase/route-lines.sql, which is committed
design/                Design system, tokens and screens
```

Use npm workspaces for `apps/*` and `packages/*`. [Expo sets up Metro for this by itself](https://docs.expo.dev/guides/monorepos/). `apps/web` starts with slice 5, the promo website. Slice 3 adds the friend page to the same site.

## Technical diagrams

### System
```mermaid
flowchart LR
  Organizer --> App["Expo app"]
  Friend --> Page["Friend page (Astro on Cloudflare)"]
  App -->|"database functions"| DB[("Supabase Postgres")]
  Page -->|"3 functions, token only"| DB
  App -->|"slice 4"| Edge["Edge Function"]
  Edge --> DB
  Edge --> Google["Google Places"]
  OSM["OpenStreetMap extract"] --> OSRM["OSRM on the Mac"]
  Data["data/*.json"] --> OSRM
  OSRM --> CSV["travel-times.csv"]
  CSV -->|"seed"| DB
```

### Main user flow
```mermaid
sequenceDiagram
  participant O as Organizer app
  participant D as Database
  participant F as Friend page
  O->>D: list areas and categories
  O->>D: suggest_outings(areas, categories, price)
  D-->>O: up to 5 outings, trips, map points
  O->>D: create_plan (slice 2)
  O->>D: create_share_link (slice 3)
  D-->>O: token
  O->>F: link sent in the group chat
  F->>D: get_shared_plan(token)
  D-->>F: names and places, no areas or times
  F->>D: respond(token, friend, one answer)
  D->>D: rank again if someone can or can't come
  O->>D: get_plan, then finalize_plan
```

## Travel times

**Result: it works, and it is small.** **[Tested]** with OSRM 26.11.0 and the Geofabrik extract dated 2026-12-26.

| Step | Result |
|---|---|
| Philippines extract | 618 MB downloaded, MD5 matched |
| Clip to Cebu (`123.20,9.35,124.65,11.45`) | 34 MB in 28 s |
| Prepare the routing data | 33 s, at most 585 MB of memory |
| Run the server | 122 MB of memory |
| 194 areas × 21 places | 0.3 s |

### Do the times look right?

From Fuente Osmeña, Cebu City:

| To | OSRM | Compare |
|---|---|---|
| Ayala Center (from IT Park) | 5 min | |
| Mactan Airport | 23 min | |
| Temple of Leah | 19 min | |
| Carcar | 51 min | |
| Moalboal | 84 min | [A travel guide](https://www.geckoroutes.com/philippines/cebu-to-moalboal/) says 2.5 to 3 hours by car |
| Oslob | 112 min | |
| Maya port | 153 min | |

**A check against other sources (2026-12-27):**
- In Metro Cebu, our times are often about **half** of daytime times.
- On country roads they are not wrong in one direction, so one factor for everything would make some of them worse.
- **We add no factor** until about 10 real trips are measured. A guessed one would only look exact.

They are times on **empty roads**, so real trips can take twice as long. Comparing places mostly works, but city trips are short by more than country trips, so a place in the city can look better than it is. Always label them "without traffic", and never promise an arrival time.

### Ferries: three traps found

1. **Wrong ferry times.** OSRM uses 5 km/h when a ferry has no duration in OpenStreetMap. Danao to Camotes came out as 383 minutes; [the operator listing](https://pamasahe.com/routes/danao-consuelo-jomalia-shipping-schedule-fares) says about 2 hours.
2. **A ferry that vanished.** Malapascua has almost no car roads, so OSRM moved the point 7.7 km to the mainland and said 4 minutes with no ferry.
3. **An island isn't always a ferry.** Mactan has bridges, so never work out the ferry flag from `island`.

So OSRM only calculates roads, with `exclude=ferry`, and we keep a short list of crossings ourselves:

| Crossing | Port 1 (lat, lon) | Port 2 (lat, lon) | Minutes | From |
|---|---|---|---|---|
| Hagnaya – Santa Fe (Bantayan) | 11.09355, 123.94537 | 11.16612, 123.80800 | 90 | OpenStreetMap |
| Danao – Consuelo (Camotes) | 10.52020, 124.03065 | 10.63735, 124.29708 | 120 | Operator listing |
| Maya – Malapascua | 11.27451, 124.06411 | 11.32969, 124.11280 | 35 | [Ferry guide](https://suroy.ph/northern-cebu-ferry-guide-hagnaya-maya-malapascua/) says 30 to 45 |
| Angasil (Mactan) – Santa Rosa (Olango) | 10.30173, 124.01901 | 10.27472, 124.04093 | 20 | OpenStreetMap |
| Pilar – Jagutapay, Tudela (Camotes) | 10.80570, 124.57134 | 10.68547, 124.49820 | 60 | [Operator listing](https://pamasahe.com/routes/jagutapay-pilar-jomalia-shipping-schedule-fares) |
| Bancogon, Oslob – Sumilon | 9.45653, 123.37791 | 9.43494, 123.39011 | 20 | [Guide](https://suroy.ph/sumilon-island-and-sandbar-in-cebu/) says 15 to 30 |

Times are sailing only. Waiting is not included, so the app marks the trip "needs a ferry" and says that waiting makes its time less exact.

### How `tools/travel-times.ts` works

1. Ask OSRM's `/table/v1/driving` with `exclude=ferry` for all legs from areas and ports to ports and places, 100 places at a time.
2. If OSRM moved a point more than **1 km** (`distance` in `sources` and `destinations`), ignore its times. Use straight-line walking at 4 km/h instead, and only for legs up to 3 km. Otherwise the leg is impossible.
3. If a road-only trip exists, use it: `needs_ferry = false`.
4. If not, find the shortest chain of road legs and crossings: `needs_ferry = true`.
5. Round the finished trip once, to whole minutes.
6. **Stop with an error** if any area and place pair has no time. Never write 0.

With these steps, Lahug to Kota Beach is 215 min with a ferry, Lahug to Santiago Bay 177 min with a ferry, and Malapascua Island to a Malapascua beach 7 min without one **[Tested]**.

```sh
# Run in a folder outside the repo that holds philippines-latest.osm.pbf. "osmium" is
# debian:stable-slim plus "apt-get install osmium-tool".
osmium extract -b 123.20,9.35,124.65,11.45 -s complete_ways philippines-latest.osm.pbf -o cebu.osm.pbf
OSRM="docker run --rm -v $PWD:/d ghcr.io/project-osrm/osrm-backend"
$OSRM osrm-extract -p /opt/car.lua /d/cebu.osm.pbf
$OSRM osrm-partition /d/cebu.osrm
$OSRM osrm-customize /d/cebu.osrm
docker run -d --rm --name aha-osrm -p 127.0.0.1:5055:5000 -v "$PWD:/d:ro" ghcr.io/project-osrm/osrm-backend \
  osrm-routed --algorithm mld --max-table-size 10000 /d/cebu.osrm
```

These are the commands that ran, from bash. In zsh, `$OSRM` is not split into words. Stop `aha-osrm` afterwards.

### Route lines

`tools/route-lines.ts` asks the same OSRM for the road behind every saved time, and writes `supabase/route-lines.sql`. The map draws them for an opened outing.

- **The same trip as the time.** It reuses the calculation in `travel-times.ts`, which also returns the legs it chose: road, ferry or walk. It stops if a time differs from the CSV files, if a road takes another time than its trip, or if a line is missing.
- **Roads** come from `/route/v1/driving` with `exclude=ferry`. **Ferries and walks** hold only their two ends, because we don't know the way between them. The app draws them dashed.
- **A line starts at the nearest road,** not exactly at the area's or place's point: 10 m away for half of the roads, under 48 m for 90%, and at most 703 m. The app leaves that gap open.
- **Detail:** points within 20 m of the line are dropped, and 4 decimals are kept, so a line is off by about 28 m at most.
- **Size:** 27,257 trips are 9.3 MB in `route-lines.sql` with their ids, and 1.3 MB when compressed, as Git stores it. It grows like the travel times do. Look at it again at 300 places.

| Dropped within | 5 decimals | 4 decimals |
|---|---|---|
| 10 m | 15.6 MB | 10.2 MB |
| **20 m** | 11.3 MB | **7.9 MB (chosen)** |
| 30 m | 9.2 MB | 6.7 MB |
| 50 m | 7.0 MB | 5.4 MB |

`route_lines` takes the areas and the stops of one outing and returns only their lines. A leg without a line is null, never a guess. Its tables are apart from the travel times, so search reads nothing more than before.

**Going online:** its migration, `20261228150000_route_lines.sql`, is dated between 1B's and slice 2's, so it can go online before slice 2 with a plain `supabase db push`. If slice 2 ever goes first, the push needs `--include-all`. A local database that already has slice 2 needs the same for `supabase migration up`. Load `seed.sql` first, then `route-lines.sql`, both with `supabase db query --file`. `supabase start` doesn't load the lines, also not locally: its seed loader needs 5 minutes for the 1.5 MB `seed.sql` **[Tested in GitHub's checks]**, and `db query` 2 seconds. Until the lines are loaded, `route_lines` answers null for every leg.


### Starting areas: 185

- **50 cities and towns,** each as one area at its OpenStreetMap town point.
- **The barangays of Cebu City, Mandaue and Lapu-Lapu,** because these are large or split by water.
- **Malapascua Island,** because it needs a ferry and its town doesn't.

Why not towns only? In Cebu City, using the city centre put a barangay's trip wrong by up to 45 minutes, and by more than 26 for 1 in 10. In the other towns we could check, the usual error was 0 to 9 minutes, with a worst case of 33 **[Tested]**.

Why not every barangay? OpenStreetMap has usable boundaries for only 14 of the 53 cities and towns, so most barangays can't be assigned reliably. A small barangay is also more revealing than a town. Size isn't the reason: about 1,200 areas × 1,000 places would be roughly 170 MB.

`data/areas.json` is an array of `{ id, name, municipality, island, lat, lon }`:
- `id` is `<municipality>` or `<municipality>-<barangay>`, in lowercase with hyphens: `talisay-city`, `cebu-city-lahug`. **Never change an id.**
- `name` is unique: "Basak, Mandaue City" and "Basak, Lapu-Lapu City".
- Barangays are the `place=suburb`, `quarter` and `village` points inside the city's boundary. Compare them with the official list and drop extras such as "Lupa" and "Soong 1".
- Leave out the islets Cawhagan, Pangan-an, Caubian and Gilutongan. They have no road or known crossing time. People there choose the nearest area.

### When a place is added

Add it to `places.json`, start OSRM, run `travel-times.ts`, `make-seed.ts` and `route-lines.ts`, and commit the CSV files, `seed.sql` and `route-lines.sql`. A new area works the same way. To hide a place that may still be open, set `"is_active": false` on it in `places.json` and run only `make-seed.ts`: its data, travel times and lines stay, and it comes back when the field is removed. If a place closes for good, remove it from `places.json`. Both ways the database gets `is_active = false`, so the app stops suggesting the place and old plans still open. Removed areas work the same way, and their travel times are kept. To load a new seed into a running local database, run `supabase db query --local --file supabase/seed.sql`, then the same with `supabase/route-lines.sql`. Refresh the map extract about twice a year.

## Categories

`data/places.json` has a precise `category` for each place, such as `karting`. The database stores it as `kind` and works out the choice shown in the app, in one generated column:

```sql
kind text not null check (kind in ('restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction', 'mall')),
category text not null generated always as (case when kind in ('karting', 'karaoke') then 'games' else kind end) stored
```

| `category` | App label | Kinds |
|---|---|---|
| `mall` | Malls | `mall` |
| `restaurant` | Restaurants | `restaurant` |
| `cafe` | Cafes | `cafe` |
| `games` | Games and activities | `games`, `karting`, `karaoke` |
| `beach` | Beaches | `beach` |
| `attraction` | Attractions | `attraction` |

- **3-place rule:** `list_categories` counts by `category`, so karting counts towards Games and activities. A category under 3 active places is hidden, and appears by itself once it has 3.
- **Cafes stay separate.** Someone who picks Restaurants wants a meal, not a coffee shop.
- **Karting stays visible:** the app shows the kind on each row in Games and activities. If one kind reaches 3 places, it can become its own choice by changing this one expression.
- The data file doesn't change. **[Changed since the prototype]**

## Change 1B: a typed price, and 1 to 3 stops

This replaced slice 1's search for one category and a price level. `suggest_places` and its types are gone.

### The price number

`data/places.json` gets one more field, **`price_pesos`**, right after `price_level`. The database column has the same name.

- A whole number: the typical spend for **one person, one visit**, using the "one visit" rules in `data/README.md`. If the source gives a range, use the top of it.
- `0` means free. `null` means unknown. Never write 0 for unknown.
- It is `null` exactly when `price_level` is `null`, and otherwise falls inside that level: 0–199, 200–499, 500–999, or 1,000 and up. `make-seed.ts` checks this.
- It covers what is paid at the place. Ferry fares and other transport are not included.
- **Malls** use a new `category` in the data file, `mall`. Going into a mall is free, so a mall is level 1 and `0`, unless a source shows an entrance fee.

An outing fits a typed price when its stops' prices, added up, are at most that price. The number is usually the top of a range, so the app says "Up to ₱360 each in total".

### The function

`suggest_outings` takes the areas, the stops and the price. Its types are in "Request and response types".

- **Errors, all 400:** `invalid_group_size` (not 1 to 10 areas), `unknown_area`, `invalid_stops` (0, more than 3, or repeated categories), `unknown_category`, `invalid_budget` (under 0 or over 99,999). They are checked in this order, before any other work.
- **`left_out_unknown_price` counts places,** not outings.
- **An outing with an unknown price** has `price_pesos: null`. The app adds up the known part from `stops`.

**Why there is no outing.** An empty answer always has exactly one of these two explanations, and an answer with outings has neither **[Tested]**. They name categories only, nothing about people.

| Example | `cheapest_pesos` | `blocked_stops` |
|---|---|---|
| Mall, then cafe for ₱119. The cheapest cafe is ₱120 | `120` | `[]` |
| Cafe, then games for ₱500. No games place has a known price | `null` | `[{ "category": "games", "reason": "no_known_price" }]` |
| Beach, then cafe. Every beach has closed | `null` | `[{ "category": "beach", "reason": "no_match" }]` |

- `cheapest_pesos` adds up the cheapest known price of each category.
- `no_match` means the category's places are all switched off. A category that never had a place is still the error `unknown_category`.

### Anything

`p_categories: ["anything"]` asks for one stop of any kind. It takes the fairest place of each kind and lists those, fairest first, up to 5. So the list shows different kinds instead of five restaurants.

- **It is always alone.** With another category it is `invalid_stops`. An empty list is still an error, because it could also mean that nobody picked anything.
- **Each stop keeps its real category,** such as `cafe`. `"anything"` is not in `list_categories`: the app draws that button itself.
- **Inside a kind, the ranking below decides,** with the typed price. A kind where nothing fits is skipped. The far-friend rule then compares each kind's place with the lowest total of any kind.
- **An empty answer** is explained as for one stop, over all kinds together: `cheapest_pesos` is the cheapest place of any kind, and a blocked stop is named `"anything"`.
- **Without the migration** the answer is `unknown_category`, so put it online before an app that sends `"anything"`. Older apps are not affected.
- **Time:** 10 people take about 74 ms in the database, against 20 ms for one kind and 59 ms for three stops **[Tested]**.

The SQL is in `20261228160000_anything.sql`. It adds to the `rank_outings` shown below.

### The ranking

A person's travel is their trip to the first stop plus the travel between stops.

1. **Shortest longest travel first,** then the lowest total for the group, then the place ids in stop order.
2. **One exception, for a friend who is very far away.** An outing goes below all others when its group total is **more than double** the lowest total **and** at least **30 minutes more per person** on average. It is moved down, never removed. Among the moved ones, rule 1 decides.
3. **Each first stop appears once,** with its quickest way on that fits the price. If two ways on take equally long, the place ids decide.
4. **Up to 5 outings.** A category is offered from 3 places, so **fewer than 5 is common**, and the app must say so instead of looking broken.
5. **The price filters whole outings.** The stops' prices added up must be at most the typed price. Picking the nearest second stop first and checking the price afterwards is wrong, because a farther, cheaper one may fit.
6. **No route.** The first stop needs a time from **every** person's area, or it is left out. A missing time never counts as 0.

Two friends from the same area count twice in the total. The ferry flag never changes the order.

**An example of rule 2 [Tested].** Three friends in Cebu City (Lahug, Banilad, Labangon) and one in Bantayan choose Beaches:

| Order | Beach | Minutes | Total | `moved_down` |
|---|---|---|---|---|
| 1 | Hermit's Cove | 77, 81, 68, 205 | 431 | false |
| 2 | Mactan Newtown | 29, 24, 34, 229 | 316 | false |
| 3 | Vaño Beach | 28, 24, 30, 230 | 312 | false |
| 4 | Hadsan Beach | 28, 24, 32, 230 | 314 | false |
| 5 | Basdaku White Beach | 100, 104, 91, 245 | 540 | false |
| 7, not shown | Bounty Beach | 202, 197, 207, 193 | 799 | true |

Without the rule, Bounty Beach is 2nd, above Mactan Newtown: it saves one friend 36 minutes and costs the other three almost 3 hours each.

- **The lowest total covers every outing still possible,** with the same stops and price, not only the 5 shown. In slice 2, declined places don't count. So declining one can move another outing back up.
- **`moved_down` is true only if the rule really put another outing above this one.** An outing that is far for most but would be last anyway is not marked, so the app never explains a move that didn't happen.
- **The first outing may not have the shortest longest travel.** The app must not say or assume that it does when it compares an outing with the first one.
- **With several stops, the limits still make sense.** The travel between stops makes "double" harder to reach, but the rule fires about as often. Measured with 3 friends in Cebu City or Mandaue and one in each town, 255 searches for each number of stops:

| Stops | Rule moves an outing | Rule changes the first one | First one kept, though 30+ minutes more each than the lowest |
|---|---|---|---|
| 1 | 10.2% | 2.4% | 4.7%, at most 69 more |
| 2 | 15.7% | 2.0% | 4.3%, at most 54 more |
| 3 | 12.2% | 1.2% | 4.7%, at most 53 more |

The travel between stops is the same for everyone, so the best way on from a first stop **doesn't depend on the group**.

**Why it stays fast, and why that is safe.**
- First it finds the lowest total, starting with the first stops that have the lowest totals. It ends when even the shortest possible legs can't beat the lowest one found.
- Then it starts with the fairest first stops. It ends only when it has 5 better outings **that aren't far for most**.
- It skips a single first stop only if that one is far for most even with the shortest possible legs, and 5 better ones exist.
- Checking every first stop instead is simpler, but took about 5 s with 1,000 places. Supabase stops a signed-out request [after 3 s](https://supabase.com/docs/guides/database/postgres/timeouts).

| 10 people, 3 stops | Time **[Tested]** |
|---|---|
| 47 places, whole answer | 33 to 34 ms, about 12 KB |
| 1,000 places, ranking only, 45 searches with 15 prices | 0.25 s for the slowest |
| 1,000 places, where nearly every outing is far for most | 0.19 s for the slowest |

This is the tested ranking. **It relies on every travel time being at least 1 minute,** so the table must check that. The number 5 is written once, where `suggest_outings` calls `private.rank_outings`. `p_left_out` is for slice 2: places to leave out, for every stop. The public function doesn't have it.

```sql
-- What the cheapest outing costs, whatever the travel. Null as soon as one category has no known price.
create function private.cheapest_pesos(p_categories text[], p_left_out text[] default '{}') returns int
language sql stable set search_path = '' as $$
  select case when count(cheapest) = cardinality(p_categories) then coalesce(sum(cheapest), 0)::int end
  from (
    select (
      select min(p.price_pesos) from public.places p
      where p.category = picked.category and p.is_active and p.id <> all (p_left_out)
    ) as cheapest
    from unnest(p_categories) as picked(category)
  ) as per_category
$$;

-- The quickest way to go on from one place within the price. Travel between stops is the same for everyone,
-- so this doesn't depend on the group. It tries nearer places first and stops when no farther one can win.
create function private.rest_of_outing(
  p_from text, p_categories text[], p_budget_pesos int, p_left_out text[], out place_ids text[], out minutes int
) language plpgsql stable set search_path = '' as $$
declare
  v_later text[] := p_categories[2:];
  v_pesos_for_next int := p_budget_pesos - private.cheapest_pesos(v_later, p_left_out);
  v_next record;
  v_rest record;
  v_minutes int;
  v_place_ids text[];
begin
  if cardinality(p_categories) = 0 then
    place_ids := '{}';
    minutes := 0;
    return;
  end if;
  for v_next in
    select p.id, leg.minutes, p.price_pesos
    from public.place_travel_times leg
    join public.places p on p.id = leg.to_place_id
    where leg.from_place_id = p_from and p.category = p_categories[1] and p.is_active and p.id <> all (p_left_out)
      and (p_budget_pesos is null or p.price_pesos <= v_pesos_for_next)
    order by leg.minutes, p.id collate "C"
  loop
    -- Every leg takes at least 1 minute.
    exit when v_next.minutes + cardinality(v_later) > minutes;
    v_rest := private.rest_of_outing(v_next.id, v_later, p_budget_pesos - v_next.price_pesos, p_left_out);
    continue when v_rest.place_ids is null;
    v_minutes := v_next.minutes + v_rest.minutes;
    v_place_ids := v_next.id || v_rest.place_ids;
    if minutes is null or v_minutes < minutes or (v_minutes = minutes and v_place_ids < place_ids collate "C") then
      minutes := v_minutes;
      place_ids := v_place_ids;
    end if;
  end loop;
end $$;

-- The first stops everyone can reach and that leave enough money for the later stops.
create function private.first_stops(p_area_ids text[], p_categories text[], p_budget_pesos int, p_left_out text[])
returns table (id text, price_pesos int, longest_minutes int, group_minutes int)
language sql stable set search_path = '' as $$
  select p.id, p.price_pesos, max(t.minutes)::int, sum(t.minutes)::int
  from public.places p
  cross join unnest(p_area_ids) as a(area_id)
  left join public.travel_times t on t.place_id = p.id and t.area_id = a.area_id
  where p.is_active and p.category = p_categories[1] and p.id <> all (p_left_out)
    and (p_budget_pesos is null
      or p.price_pesos <= p_budget_pesos - (select private.cheapest_pesos(p_categories[2:], p_left_out)))
  group by p.id
  having count(t.minutes) = cardinality(p_area_ids)
$$;

-- The lowest total for the group in any possible outing, not only the shown ones. Null if there is none.
create function private.lowest_group_minutes(p_area_ids text[], p_categories text[], p_budget_pesos int, p_left_out text[])
returns int language plpgsql stable set search_path = '' as $$
declare
  v_people int := cardinality(p_area_ids);
  v_later_legs int := cardinality(p_categories) - 1;
  v_first record;
  v_lowest int;
begin
  for v_first in
    select * from private.first_stops(p_area_ids, p_categories, p_budget_pesos, p_left_out) order by group_minutes
  loop
    exit when v_first.group_minutes + v_people * v_later_legs >= v_lowest;
    v_lowest := least(v_lowest, v_first.group_minutes + v_people * (
      select minutes from private.rest_of_outing(v_first.id, p_categories[2:], p_budget_pesos - v_first.price_pesos, p_left_out)));
  end loop;
  return v_lowest;
end $$;

-- True for an outing that is hard on nearly everyone, usually to help one person who is far away.
create function private.is_far_for_most(p_group_minutes int, p_lowest_minutes int, p_people int) returns boolean
language sql immutable set search_path = '' as $$
  select p_group_minutes > 2 * p_lowest_minutes and p_group_minutes - p_lowest_minutes >= 30 * p_people
$$;

-- The best outing for each first stop, fairest first stops first. It leaves out only what can't be among the best
-- p_count, so the caller still has to sort. Outings that are far for most go below all others.
create function private.possible_outings(p_area_ids text[], p_categories text[], p_budget_pesos int, p_count int, p_left_out text[])
returns table (place_ids text[], longest_minutes int, group_minutes int, far_for_most boolean)
language plpgsql stable set search_path = '' as $$
declare
  v_people int := cardinality(p_area_ids);
  v_later_legs int := cardinality(p_categories) - 1;
  v_lowest int := private.lowest_group_minutes(p_area_ids, p_categories, p_budget_pesos, p_left_out);
  v_all_longest int[] := '{}';
  v_near_longest int[] := '{}'; -- without the ones that are far for most
  v_first record;
  v_rest record;
begin
  for v_first in
    select * from private.first_stops(p_area_ids, p_categories, p_budget_pesos, p_left_out)
    order by longest_minutes, group_minutes, id collate "C"
  loop
    -- p_count better ones that aren't far for most: nothing after this can be shown.
    exit when v_first.longest_minutes + v_later_legs
      > (select f.minutes from unnest(v_near_longest) as f(minutes) order by f.minutes offset p_count - 1 limit 1);
    -- Far for most even with the shortest legs, and p_count better ones of any kind: this one can't be shown.
    continue when private.is_far_for_most(v_first.group_minutes + v_people * v_later_legs, v_lowest, v_people)
      and v_first.longest_minutes + v_later_legs
        > (select f.minutes from unnest(v_all_longest) as f(minutes) order by f.minutes offset p_count - 1 limit 1);
    v_rest := private.rest_of_outing(v_first.id, p_categories[2:], p_budget_pesos - v_first.price_pesos, p_left_out);
    continue when v_rest.place_ids is null;
    place_ids := v_first.id || v_rest.place_ids;
    longest_minutes := v_first.longest_minutes + v_rest.minutes;
    group_minutes := v_first.group_minutes + v_people * v_rest.minutes;
    far_for_most := private.is_far_for_most(group_minutes, v_lowest, v_people);
    v_all_longest := v_all_longest || longest_minutes;
    if not far_for_most then
      v_near_longest := v_near_longest || longest_minutes;
    end if;
    return next;
  end loop;
end $$;

-- The only ranking for outings. moved_down is true only if the rule put another outing above this one.
create function private.rank_outings(
  p_area_ids text[], p_categories text[], p_budget_pesos int, p_count int, p_left_out text[] default '{}'
) returns table (place_ids text[], longest_minutes int, group_minutes int, moved_down boolean)
language sql stable set search_path = '' as $$
  select place_ids, longest_minutes, group_minutes, far_for_most and position > position_without_rule
  from (
    select *,
      row_number() over (order by longest_minutes, group_minutes, place_ids collate "C") as position_without_rule,
      row_number() over (order by far_for_most, longest_minutes, group_minutes, place_ids collate "C") as position
    from private.possible_outings(p_area_ids, p_categories, p_budget_pesos, p_count, p_left_out)
  ) as ranked
  order by position
  limit p_count
$$;
```

### Travel between places

A new table, `place_travel_times`, filled from a new file, `data/place-travel-times.csv`:

```sql
create table public.place_travel_times (
  from_place_id text not null references public.places on delete cascade,
  to_place_id text not null references public.places on delete cascade,
  minutes smallint not null check (minutes >= 1),
  needs_ferry boolean not null,
  primary key (from_place_id, to_place_id),
  check (from_place_id <> to_place_id)
);
```

- **File:** the header is `from_place_id,to_place_id,minutes,needs_ferry`. It holds every place to every other place.
- **Both directions are stored,** because one-way streets make them differ: 539 of 1,081 pairs, by up to 8 minutes **[Tested]**.
- **`tools/travel-times.ts`:** its `calculateTravelTimes` already works with places as the starting points, so ferries follow the same rules. Leave out a place's trip to itself, and write the second file. The area times came out identical to the saved file **[Tested]**.
- **`tools/make-seed.ts`:** allow `mall`, check `price_pesos`, and stop if any pair is missing or repeated, as it does for areas.
- **Size:** it grows with the square of the number of places. 47 places are 2,162 rows, a 106 KB file and 0.1 s in OSRM **[Tested]**. 1,000 places are 999,000 rows and 212 MB in the database **[Tested]**, of the 500 MB free limit. **Look at this again at 300 places** (about 90,000 rows, 4 MB in the repo). Leaving out pairs in the same category is the first saving, because no outing uses them.

### Closing public reading

This goes in the same migration, because the review asked for it and these functions change anyway. The public key could read `places` and `travel_times` nested inside each other, so one short request could return megabytes.

- `suggest_outings` and `list_categories` become `security definer`.
- Drop the policies "Anyone can read places" and "Anyone can read travel times", and revoke `select` on both tables. `place_travel_times` has Row Level Security on and no policy or grant.
- Revoke the `private` schema and its functions from `anon` and `authenticated`. Nothing needs them any more.
- `areas` stays readable, because the app lists it directly.
- In `supabase/tests/access_test.sql`, the tests that places and travel times **can** be read must now say they **can't**. That is a changed rule, not a weaker test.

### What slice 4 needs

Every stop must be trending, and there are 5 outings to fill instead of 3, so one search uses more of the free lookups. 5 outings of 3 stops can need 15 lookups, more than today's stop after 10. Decide the new limit when slice 4 starts.

### What was tested for 1B

In a throwaway copy of the slice 1 database, with the real places and travel times but **made-up prices** inside each place's level:

- 1 to 3 stops, with and without a price: the same 5 outings, order and `moved_down` as trying every combination. 2,352 searches with the real times and 2,352 with made-up times where the rule often fires, half of each with places left out. Also 1,176 with times squeezed so that most outings tie. No differences.
- Two wrong versions were caught by the same comparison: ending early on all outings (the version before the far friend rule), and a lowest total that ignores the travel between stops.
- Slice 1's first 3 places, in all 1,425 searches: 1,412 the same, and 13 different only because of the far friend rule.
- The far friend rule: exactly double, one minute over double, just under 30 and exactly 30 minutes per person, all outings but one moved down, and one person alone.
- The table in the PRD (S1B.1, S1B.2, S1B.5, S1B.9), with a ferry only between stops.
- Why an answer is empty: 160 searches, 68 of them empty, each with exactly one explanation.
- 580 returned outings recalculated from the tables: order of people, totals, ferry marks and prices.
- As a signed-out user: the functions work, the three tables and `private` are refused, and every error above comes back.

**Not tested:** real mall places, over HTTP, hosted Supabase, or from the app.

## Slice 2: accounts and saved plans

Nothing here is built yet. The database part was tried in a throwaway container; see "What was tried for slice 2".

### Logging in

```mermaid
sequenceDiagram
  participant P as Phone
  participant A as Supabase Auth
  participant D as Database
  P->>P: keep the unsaved plan and its new id
  P->>A: signInWithOtp(email)
  A-->>P: always the same answer, then an email with an 8-digit code
  P->>A: verifyOtp(email, code, type "email")
  A-->>P: login, valid for 1 hour, and a key to renew it
  P->>P: keep the login in the phone's encrypted storage
  P->>D: create_plan(same id)
  D-->>P: PlanView
  P->>P: remove the unsaved plan
```

- **The id is made before login and kept with the unsaved plan.** It stays the same until `create_plan` answers, also if iOS closes the app in between. That is what makes saving twice give one plan.
- **The id is not a secret.** Every function checks the owner, so the id only has to be different from others.
- **A key outlives its account.** It works until it expires, up to 1 hour. So every slice 2 function first checks that the account still exists.
- Searching never needs a login.

### Rules every plan function follows

1. **First check the account,** in its own step: `private.my_id()` returns the caller's id, or fails with `signed_out`. Don't call it inside a `where`: when no plan has that id, Postgres may never run it, and the answer would be `not_found`.
2. **Then find the plan** by id, owner and `deletes_at > now()`. Anything else is `not_found`, always the same.
3. **Functions that change an existing plan lock its row** (`for update`) until they finish. So two changes at once run one after the other.
4. **A repeated request changes nothing** and returns the current plan.
5. **Only a real change** moves `deletes_at`. Opening a plan doesn't.
6. All changes return the whole `PlanView`, so the app never has to guess the new state. Only `keep_plan` returns the short `PlanSummary`, because nothing but the date changes.

### What each function must get right

- **`create_plan`:** checks the search input with `check_outing_input`, then the title and names. An empty id gets `id_already_used` before anything is written, because Postgres would log the title with its own error. If the id exists, it compares the whole request with the saved plan. The same owner and content returns that plan, also after places were declined. Anything else is `id_already_used`. An account holds at most 50 plans, open or final; the next one gets `too_many_plans`. Saves of one account run one after the other, so several at once can't pass the limit.
- **Names and titles** can't hold characters that nobody can see: control characters, line breaks, odd spaces, invisible ones and text direction. The answer is `invalid_names` or `invalid_title`. Emoji keep the invisible parts they are built with. `private.is_readable` is the only rule, for the functions and the tables. Two names are the same if they look the same, for example ❤ and ❤️ (`private.name_key`).
- **`get_plan`:** never runs `check_outing_input`. An area we later switch off would otherwise lock people out of their own plan.
- **`decline_places`:** takes 1 to 15 known places in the plan's categories, or answers `unknown_place`. An "Anything" plan takes places of any kind, and the next fairest place of a declined one's kind takes its turn. If no outing would be left, it answers `nothing_left` and saves nothing. Places already declined are ignored, so tapping "See more" twice, or on two phones with the same list, skips only one page.
- **`restore_places`:** brings back the places in the optional list, or everything without one. An empty list, or places that weren't declined, change nothing.
- **`finalize_plan`:** takes every stop, so nobody can finalize something they didn't see. If that outing is no longer among the 5 shown, it answers `outing_not_suggested`.
- **Declining, bringing places back, or finalizing something else on a final plan** answers `plan_final`.
- **`keep_plan`:** sets `deletes_at` to 30 days after the tap, also for a final plan. It never adds 30 days to what is left, so tapping again doesn't add up, and a plan never lasts longer than 30 days without another tap. A plan past its time can't be brought back: `not_found`.
- **`delete_plan`** answers the same whether it deleted a plan or not.
- **`outings` stays filled in when a plan is final,** so undoing needs no second answer shape. The app shows only `final_outing`.
- **`suggest_outings` and saved plans share `private.search_answer`.** A plan passes its declined places, and both the ranking and the price explanation leave them out.

### What the app does with each error

| `code` | The app |
|---|---|
| `signed_out`, or any 401 | Forgets the login that sent the request, keeps the unsaved plan, and asks to log in. A newer login stays |
| `not_found` | "This plan isn't there anymore", then the list |
| `id_already_used` | Makes a new id and tries once more |
| `invalid_title`, `invalid_names` | Points at the field. The app checks first, so this is rare |
| `unknown_area`, `unknown_category` while saving | Asks to choose it again |
| `too_many_plans` | Says that 50 plans is the most, and offers the list to delete one. Keeps the unsaved plan |
| `nothing_left` | "There are no more", and keeps the list |
| `outing_not_suggested`, `plan_final`, `unknown_place` | Loads the plan again and says that it changed |
| `rate_limited` | "Wait a few minutes" |

### Changed from the first slice 2 plan

| Was | Now | Why |
|---|---|---|
| The app lists and deletes plans straight from the table | `list_plans` and `delete_plan` | No plan table is open at all, so there is one way in to check. A deleted account gets `signed_out` instead of an empty list, and lists count towards the request limit |
| `p_travellers` as a list of objects | `p_names` beside `p_area_ids` | The same shape as a search, so the same input check works. Matching by position is already how trips work |
| `finalize_plan` with null undoes it | `undo_final` | A missing value can never undo by accident |
| `deleted_on`, a date | `deletes_at`, an exact time, checked by every function | A plan disappears when we said, even if the daily job is late or the project is paused |
| - | `declined_count` | The app must know when to offer "Start again from the fairest" |
| - | `id_already_used`, `plan_final`, `unknown_place`, `invalid_title`, `invalid_names` | Without them the app can only say that something went wrong |

### Holes checked

| Situation | What happens |
|---|---|
| Saving twice, or two phones at once with the same id | One plan, and the same answer twice |
| The first answer is lost, then the form changes | `id_already_used` if the app wrongly keeps the id. The first plan stays |
| "See more" on two phones with the same list | One page is skipped, and both show the same new list |
| One phone finalizes while the other declines | The second gets `plan_final` |
| One phone shows an old final outing and undoes it | It undoes whatever is final now. Accepted: it is the same person, and easy to pick again |
| Someone else's plan id | `not_found`, or `id_already_used` when creating. Nothing of the plan is returned |
| A deleted account whose key still works | `signed_out` everywhere |
| The account is deleted while another phone saves | Nothing is saved. The other phone gets a general error once, then `signed_out` |
| A place closes in an open plan | It leaves by itself. If it was just picked as final: `outing_not_suggested` |
| A place closes in a final plan | The outing stays, and `closed_place_ids` names it |
| An area is switched off | Saved plans still open. Copying one asks to choose that area again |
| New places have no time from a switched-off area | They don't appear in that plan. If nothing is left, the answer may have no explanation, so the app needs a general text |
| A plan reaches 30 days while it is open on a phone | The next tap gets `not_found`. A change made just before keeps it: the daily job waits for that change, then leaves the plan alone |

### No passwords

AHA only uses codes sent by email. Supabase Auth also accepts a password from anyone who types an email address, before the owner of that address ever logs in, and we found no setting that turns this off. So a trigger on `auth.users` empties every password before it is saved. Signing up with a password still answers as if it worked, but the password never opens an account. **Never remove this trigger while email login is on.** The password reset email says that AHA has no passwords, and has no link.

### No extra login data

Supabase Auth also takes extra data from anyone who asks for a code, and puts it in every login token of that account. With 100,000 letters of it, a stranger made every request of a new account fail (security check, 2026-12-30). So a second trigger, `remove_login_data`, keeps that field empty. AHA uses none of it.

### Going online

- The search database goes online first, in the owner's project. **Saved plans go online only after the security checks N13 to N15.** `supabase db push` sends every migration in the folder, so run it only from a branch without slice 2's migrations until then.
- Until then, **turn off new sign-ups in the online project.** Supabase Auth is there from the start, and anyone with the public key could otherwise make accounts we don't expect.
- **Before saved plans go online,** in the online project:
  1. Sign-ups are still off, every migration is applied, and Supabase's security and performance advice is read.
  2. Find out which address header can be trusted, from two networks and with a faked one. Then switch on the request limit in a new migration: request 301 within 5 minutes is refused, also with a faked header.
  3. The daily job runs once without an error.
  4. Login settings: email confirmation on, 8-digit codes for 10 minutes, 60 seconds between emails. Anonymous, phone and social logins off.
  5. Our own email sender and domain. Codes reach two email providers and not the spam folder. Set our own texts, without a login link, for the two code emails, the password reset and the email change. `config.toml` only covers the local ones.
  6. Switch off the database copy of Auth's log (`auth.audit_log_entries`). It holds email addresses. Find out how long Supabase keeps Auth's logs, and write it in `PRIVACY.md`.
  7. Switch sign-ups on for a short test with made-up accounts:
     - Wrong codes are refused after about 30 in 5 minutes. Locally they never are, because the login server skips this limit when no address header is set.
     - A password set before or after the first login is refused.
     - Extra login data stays empty, and that person can use every function.
     - One account can't open the other's plan. A deleted account leaves nothing.
  8. In our own iPhone build, not Expo Go: `Cache.db` and its `-wal` file hold no token or names after a login and a save.
  9. `PRIVACY.md` has a contact, the email company, and a lawyer's review.

**Why 8 digits:** the hosted limit is 30 tries per 5 minutes for each address. With 1,000 addresses, a 6-digit code could be guessed within its 10 minutes about 9 times in 100, an 8-digit code about 9 times in 10,000.

### What was tried for slice 2

**Tried,** in a throwaway Postgres 17.6 with the real migrations and places:
- One person creating, repeating, declining until nothing is left, starting again, finalizing, undoing, and deleting the account.
- Every function that takes a plan id, called by a second person with the first person's id. Reading the tables and `private` directly, as the owner. Signed out: only `create_plan`, `list_plans` and the `plans` table.
- A closed place, a switched-off area, and a plan just past its time.
- Six cases of two connections at the same moment, from the table above.

**Not tried:** login, emails, the phone's storage, anything over HTTP, and the app. The test database has only a simple stand-in for Supabase Auth, so **deleting an account must be tried again with the real one.**

## Slice 3: the friend link and answers

**State:** the database part is built and tested locally: `20261230120000_share_links.sql` and `20261230130000_friend_link.sql`. Nothing of slice 3 is online. This section is the contract for the app and the page too. The tasks and the tests (T1 to T47) are in [docs/slice-3-plan.md](docs/slice-3-plan.md).

**The hard rule:** the friend's page never receives areas, travel times (also between stops), ferry marks, route lines, the fair order or other people's answers. Hiding them on the page is not enough.

### What is saved

| Where | What |
|---|---|
| `plans.starts_at` | When the first stop starts. Null until the plan is shared |
| `plans.share_token` | The link's token. Set together with `starts_at`, never one without the other |
| `plans.changed_at` | The organizer's last change. `list_plans` sorts by it. For plans that exist already, the migration sets it to `deletes_at` minus 30 days |
| `travellers.id` | A random UUID, so a friend can be named in a request. `plan_id` + `position` stays the key |
| `travellers.cannot_come` | False until a friend, or the organizer for them, says so |
| `travellers.answer_changed` | See "Answers" |
| `place_answers` | One row for each friend and place |

There is no table for links: a plan has at most one, so it is a column.

### What each function does

All five lock the plan's row before they change anything, so changes to one plan run one after the other. Rules 1 to 5 of slice 2 also hold for the organizer's two.

| Function | Allows | Refuses | Returns |
|---|---|---|---|
| `create_share_link` | The owner. Also when the plan is final: friends then see the final outing | In this order: `not_found`, `link_expired` (this plan's link has ended; copy the plan), `friend_required` (nobody but the organizer in the plan), `start_time_required` | `ShareLink` |
| `set_attendance` | The owner, while no outing is final, in both directions, also after the start time | `not_found`, `plan_final`, `invalid_answer` (a friend who isn't in the plan anymore, or the organizer) | `PlanView` |
| `get_shared_plan` | Anyone with the token, until the link expires | `link_expired` | `SharedPlan` |
| `respond` | Anyone with the token, while the link is open | In this order: `link_expired`, `responses_closed`, `invalid_answer` | `SharedPlan` |
| `delete_friend_data` | Anyone with the token, until the link expires, also when it is closed | `link_expired`, `invalid_answer` (the organizer) | Nothing. A friend who is already gone is not an error |

The three friend functions are granted to `anon` only. The other two are granted to `authenticated` only.

### Sharing and the start time

- **`p_starts_at`** must be in the future and at most 90 days ahead. Otherwise the answer is `start_time_required`, also when the plan never had one and none is sent.
- **Without `p_starts_at`,** or with the time the plan already has, nothing changes and the same token comes back. This is how the app sends the link again. `get_plan` never returns the token.
- **Another start time** keeps the token. Closing, expiry and deletion follow the new time, so a link that closed because of the time opens again.
- **`p_replace: true`** makes a new token. The old one is overwritten and works like a wrong one.
- The app and the page both show the start in Philippine time (`Asia/Manila`), whatever the phone is set to.
- **The message** is one general sentence and the link: "Which of these works for you?" No names, places, areas or times.

### Open, closed and expired

| State | When | What still works |
|---|---|---|
| Open | No outing is final, and it is before the start | Everything |
| Closed | An outing is final, or it is the start time or later | Reading the plan, and "Delete my data" |
| Expired | 24 hours after the start, or later | Nothing. Everything answers `link_expired` |

- `undo_final` opens the answers again, but only before the start time.
- One small function in `private` decides this from the start time, whether the plan is final, and a time it is given. So a test can ask about the exact second.
- Give it `clock_timestamp()`, read **after** the lock. `now()` is the [start of the transaction](https://www.postgresql.org/docs/17/functions-datetime.html), so a request that waited for the lock could still save after closing.
- An unknown, replaced, empty and expired token all give the same `link_expired`, with no names or places.

### Answers

- **Each tap sends one change:** one place with `works`, `not_this` or `clear`, or `cannot_come` or `can_come` for the whole plan. What isn't sent stays as it was, so a page that lost its saved answers can't erase the earlier ones. Repeating a request is safe.
- **One answer for each place,** also when it is in two outings.
- **A real place that isn't shown now** is not saved, without an error. The reply holds the new list, so the page must not mark a place that isn't in it. An unknown place, a place answer without a place, or any other `p_answer` is `invalid_answer`.
- **`p_friend_id` is text, not a UUID.** Postgres would refuse a wrong UUID with its own error instead of `invalid_answer`.
- **A place answer from someone who can't come** is saved, and they still can't come.
- **`answer_changed`** becomes true when a saved place answer is changed or cleared, or when a friend says `can_come` after "I can't come". A first answer and the organizer's own `set_attendance` never set it. It stays true.
- **Answers to places that aren't shown now** stay, in case the place comes back.
- **"No response"** is a friend who can come and has no saved answer.
- **Answers never choose or remove a place.** Only the organizer declines and finalizes.
- **Answers don't change `changed_at` or `deletes_at`,** so the organizer's list doesn't jump.

### Someone can't come

- `outings`, `origins`, `trips`, `names` and `final_outing` cover only the people who can come, so they still match by position. The organizer is always first. `friends` lists every friend, with their answers.
- The outings are ranked again without that person. Declined places stay out. If no friend can come, they are ranked for the organizer alone.
- A copy of the plan has only the people who can come.
- **Trap 1:** `private.area_ids` is also used by `create_plan`, which compares a repeated save with the whole group. Leave it, and add a second helper for the people who can come. `plan_view` (areas and names), `decline_places` and `finalize_plan` use the new one.
- **"Delete my data"** removes the friend's row, and with it the name, area and answers. The places are ranked again. A final outing stays final. A plan can then have only the organizer left, and its link still works, with no names.

### When a shared plan is deleted

- **30 days after the start time.** `PRIVACY.md` promises friends that date, so only a new start time moves it.
- **Trap 2:** `decline_places`, `restore_places`, `finalize_plan`, `undo_final` and `keep_plan` all set `deletes_at = default`, 30 days from now. Use one `private` function in all of them, and in `create_share_link`: 30 days after the start time, or after now when there is none.
- So `keep_plan` changes nothing on a shared plan, not even `changed_at`. The app hides "Keep 30 more days" when `starts_at` is set.
- The same five functions, `create_share_link` and `set_attendance` set `changed_at`, only for a real change.

### What a friend sees

`SharedPlan` is the full list of allowed fields.

- **Build it from nothing.** Never take `private.outing_json` and remove fields: it holds trips, ferry marks and `from_previous_stop`. A new field there would leak by itself.
- **Outings are A to Z by the name of their first stop,** ignoring capitals, then by its id. Friends are A to Z too, and always all of them, so nobody sees who can't come.
- **"Anything" plans** need nothing extra. Each outing is one place with its real category. They are mixed A to Z, not grouped by kind, and nothing says that the organizer asked for anything.
- **Left out on purpose:** `lat` and `lon` (there is no map), `island` (it hints at a ferry), the title, the price limit, and `moved_down`.
- **A final place that closed since** stays in `final_stops`. Only the organizer is told, and can undo it.
- **Route lines never reach the page.** They start at someone's area. The page calls only its three functions, never `route_lines` or `suggest_outings`.

**The test that must exist:** the keys of `get_shared_plan` and `respond`, at every depth, are exactly those in `SharedPlan`. One more key fails. A list of forbidden names gets old, a list of allowed ones doesn't. A second test gives every area a unique name and every time an odd number, and finds none of them in the answer.

**What stays possible: guessing an area from the places.** The search is public, so someone who knows their own area can try every other area and see which ones give the same places. Calculated from today's travel times, 60 random groups for each row:

| Search | Group | Areas that still fit, of 185 (median) | 5 or fewer left |
|---|---|---|---|
| Restaurants | 2 people | 16 | 14 of 60 |
| Restaurants | 3 people, 1 unknown | 58.5 | 16 of 60 |
| Anything | 2 people | 6.5 | 26 of 60 |
| Anything | 3 people, 1 unknown | 30 | 16 of 60 |

It is worst for 2 people and for "Anything", and every change of the list tells a little more. Any list of fair places does this, so A to Z only makes it harder. `PRIVACY.md` must say so, and the owner and the lawyer must accept it before real friends get a link.

### The page

- **Address:** `https://<site>/r#<token>`, without a slash after `r`. The site builds one file per page (`r.html`), so `/r/` would need a redirect. Browsers don't send the part after `#`, so Cloudflare never receives the token. Check that it survives Messenger's built-in browser **[Not verified]**.
- The page sends the token only in the body of a POST request, never in an address.
- **It keeps the friend's own answers in this browser,** separately for each link and chosen name. The database never sends any answer back, not even their own, because anyone with the link can pick any name. It removes them after "Delete my data" and after `link_expired`.
- **After `invalid_answer` or `responses_closed`** it loads the plan again.
- **When the plan is closed,** the final outing comes first. The names appear only after a tap on "Delete my data".
- **Headers** for `/r`: `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` in a [`_headers` file](https://developers.cloudflare.com/workers/static-assets/headers/), and the same two in the page itself. No analytics, and nothing from another company.
- The website's test refuses every script today. The friend's page needs one, so allow only its own script, on that page only.

### Settings

| Name | Where | Holds |
|---|---|---|
| `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY` | `apps/web` | The backend's address and the publishable key. Astro only gives the browser names that [start with `PUBLIC_`](https://docs.astro.build/en/guides/environment-variables/) |
| `EXPO_PUBLIC_WEB_URL` | `apps/mobile` | The website's address, without a slash at the end |

### What the app and the page do with each new error

| `code` | Where | What happens |
|---|---|---|
| `start_time_required` | App | Asks for a start time, at most 90 days ahead. The app checks first, so this is rare |
| `friend_required` | App | Says that sharing needs at least one friend, and offers to copy the plan |
| `link_expired` | App | Says that the link ended, and offers to copy the plan |
| `link_expired` | Page | Only "This link has expired" |
| `responses_closed` | Page | Loads again: the final outing, or "This plan is closed" |
| `invalid_answer` | App | Loads the plan again and says that it changed |
| `invalid_answer` | Page | Loads again. If the name is gone: "That name isn't in this plan anymore" |

**Order for going online:** the migrations first, then the app, then the page. A new app on an old database gets no `friends`.

## Data model

`places` holds the fields of `data/places.json`, except that its `category` is stored as `kind` (see "Categories"). `is_active` is optional in the file: left out means active, `false` hides the place, and the seed tool refuses anything but `true` or `false`. For areas it exists only in the database.

| Table | Important fields | Related to |
|---|---|---|
| `areas` | `id`, `name`, `municipality`, `island`, `lat`, `lon`, `is_active` | |
| `places` | the place shape with `kind`, `category` (generated), `is_active`. From 1B also `price_pesos` and the kind `mall` | |
| `travel_times` | `place_id` + `area_id` (key), `minutes`, `needs_ferry` | `places`, `areas` |
| `place_travel_times` (1B) | `from_place_id` + `to_place_id` (key), `minutes`, `needs_ferry` | `places` twice |
| `plans` (slice 2) | `id` (made by the app), `organizer_id`, `title` (1–80), `categories` (1–3, in order), `budget_pesos`, `final_place_ids` (in stop order, null while open), `deletes_at`. From slice 3 `starts_at`, `share_token` (unique) and `changed_at` | `auth.users`, deleted with the account |
| `travellers` (slice 2) | `plan_id` + `position` (key; 1 is the organizer), `name` (1–40, unique in the plan ignoring capitals and outer spaces), `area_id`. From slice 3 `id` (random, unique), `cannot_come` and `answer_changed` | `plans`, deleted with it |
| `declined_places` (slice 2) | `plan_id` + `place_id` (key) | `plans`, deleted with it |
| `place_answers` (slice 3) | `traveller_id` + `place_id` (key), `works_for_me` (true: "Works for me", false: "Not this place") | `travellers`, deleted with it |
| `private.rate_limits` (before going online) | `ip`, `request_at` | |

- A plan is **open** until `final_place_ids` is set. There is no status column to get out of step.
- **The suggested outings are not stored.** They are calculated from the plan each time, so they always follow the current places.
- **`deletes_at`** is 30 days after the last change, or after the last tap on "Keep 30 more days". It is the date the app shows and every check needs. From slice 3, a shared plan is deleted 30 days after its start time instead, so `changed_at` keeps the order of the list.
- `final_place_ids` is a list, so the database can't check it against `places`. That is safe because places are switched off, never deleted.

## API

All calls are `POST /rest/v1/rpc/<name>`, or `supabase.rpc(name, args)`. A "traveller" is the organizer or a friend.

| Function | What it does | Who can use it | Slice |
|---|---|---|---|
| `GET /rest/v1/areas?select=id,name,municipality,island,lat,lon&order=name` | Lists areas | Anyone | 1 |
| `list_categories` | Categories with at least 3 active places | Anyone | 1 |
| `suggest_outings` | Up to 5 outings of 1 to 3 stops, or the fairest place of each kind. Saves nothing | Anyone | 1B |
| `route_lines` | The lines on the map for one opened outing | Anyone | After 1B |
| `create_plan` | Saves a plan. The same request twice gives one plan | Signed in | 2 |
| `list_plans` | My plans, last changed first | Signed in | 2 |
| `get_plan` | One plan, with its outings calculated now | Owner | 2 |
| `decline_places` | "See more", or replace one place | Owner | 2 |
| `restore_places` | "Start again from the fairest": forgets all declined places. With a list, only those, to undo the last decline | Owner | 2 |
| `finalize_plan` | Picks one shown outing | Owner | 2 |
| `undo_final` | Opens the plan again | Owner | 2 |
| `keep_plan` | "Keep 30 more days". Takes `PlanRequest`, returns `PlanSummary` | Owner | 2 |
| `delete_plan` | Deletes the plan and everything in it | Owner | 2 |
| `delete_account` | Deletes the login, and every plan with it | Signed in | 2 |
| `create_share_link` | Makes the link, or returns the same one. Sets or changes the start time. `p_replace: true` makes a new link | Owner | 3 |
| `set_attendance` | Marks a friend as not coming, or undoes it. The name stays | Owner | 3 |
| `get_shared_plan` | What a friend sees | Anyone with the token | 3 |
| `respond` | One change to a friend's answers | Anyone with the token | 3 |
| `delete_friend_data` | "Delete my data" | Anyone with the token | 3 |

### Request and response types

These are in `packages/api/index.ts`.

```ts
export type Area = { id: string; name: string; municipality: string; island: string | null; lat: number; lon: number };
export type CategoryId = "mall" | "restaurant" | "cafe" | "games" | "beach" | "attraction";
export type Category = { category: CategoryId; place_count: number }; // what list_categories returns

/** Safe to show anyone. */
export type PublicPlace = {
  id: string; name: string; category: CategoryId; tags: string[];
  kind: CategoryId | "karting" | "karaoke";
  lat: number; lon: number; municipality: string; island: string | null;
  price_level: 1 | 2 | 3 | 4 | null; price_note: string | null; price_checked_on: string | null; // YYYY-MM-DD
  price_pesos: number | null; // typical spend per person, whole pesos. 0 is free, null is unknown
};

/** ORGANIZER ONLY from here on. Never send any of it to a friend's page. */
export type Trip = { minutes: number; needs_ferry: boolean };
export type Origin = { area_id: string; name: string; lat: number; lon: number }; // the area's point, never an address

// list_categories takes {} and returns Category[]

export type OutingStop = PublicPlace & {
  from_previous_stop: Trip | null; // the same for everyone. null for the first stop
};
export type OutingTrip = {
  to_first_stop: Trip;
  total_minutes: number; // to_first_stop plus the travel between stops. The trip home isn't counted
};
export type Outing = {
  stops: OutingStop[];           // in the order they were picked. stops[0].id is different in every outing, so use it as the key
  trips: OutingTrip[];           // trips[i] belongs to origins[i], so to p_area_ids[i]
  longest_total_minutes: number; // the biggest total_minutes. The lowest comes first, except for moved_down
  group_total_minutes: number;   // everyone's total_minutes added up. Breaks ties, and decides moved_down
  moved_down: boolean;           // true: put below others because it is much more travel for the group as a whole.
                                 // Its longest_total_minutes can then be lower than that of outings above it
  needs_ferry: boolean;          // someone's trip, or any leg between stops
  price_pesos: number | null;    // the stops' prices added up. null if any of them is unknown
};

// suggest_outings
export type SuggestOutingsRequest = {
  p_area_ids: string[];           // 1 to 10
  p_categories: CategoryId[] | ["anything"]; // 1 to 3 different ones, in visiting order. "anything" is always alone
  p_budget_pesos?: number | null; // per person for the whole outing. Whole pesos, 0 to 99999. null is any price, 0 is free only
};
export type BlockedStop = {
  category: CategoryId | "anything";
  reason: "no_match" | "no_known_price"; // no places at all, or a budget was typed and none of its places has a price
};
export type SuggestOutingsResponse = {
  outings: Outing[];              // 0 to 5, best first. Fewer than 5 is common. Keep this order, never sort again
  origins: Origin[];              // one per p_area_ids item, same order
  left_out_unknown_price: number; // places in the chosen categories without a price. 0 when there is no budget
  cheapest_pesos: number | null;  // only when the budget is too low for any outing: what the cheapest one costs
  blocked_stops: BlockedStop[];   // the chosen categories that made an outing impossible, in the picked order
};

// route_lines, asked for when an outing is opened. The lists and the times work without it
export type RouteLinesRequest = {
  p_area_ids: string[];  // 1 to 10, as in the search
  p_place_ids: string[]; // the outing's stops in order, 1 to 3
};
/** Only a road line may look like a route. A ferry or walk line goes straight from end to end: draw it dashed. */
export type RoutePart = {
  kind: "road" | "ferry" | "walk";
  line: string;          // points as an encoded polyline with 4 decimals, not the usual 5. decodeLine in tools/route-lines.test.ts reads it
};
export type RouteLinesResponse = {
  to_first_stop: (RoutePart[] | null)[]; // one per p_area_ids item, same order. null: no line is known, so draw nothing
  between_stops: (RoutePart[] | null)[]; // from each stop to the next. [] with one stop
};

// ---- Slice 2: saved plans. Signed in only, and only the organizer's own ----

// create_plan returns PlanView
export type CreatePlanRequest = SuggestOutingsRequest & {
  p_id: string;      // UUID made by the app. Same id for every retry, a new one as soon as anything in the request changes
  p_title: string;   // 1 to 80 characters, none of them invisible
  p_names: string[]; // p_names[i] belongs to p_area_ids[i]. The organizer first, with their real name. 1 to 40 characters, none invisible, all different
};

/** The search answer for a saved plan, calculated again each time, plus the plan itself. */
export type PlanView = SuggestOutingsResponse & {
  id: string; title: string;
  names: string[];             // names[i] belongs to origins[i] and to trips[i]. names[0] is the organizer. Only people who can come
  friends: PlanFriend[];       // everyone but the organizer, also those who can't come. In the order they were typed
  starts_at: string | null;    // ISO 8601. null: not shared yet. Set: hide "Keep 30 more days"
  categories: CategoryId[] | ["anything"]; // in visiting order
  budget_pesos: number | null;
  declined_count: number;      // declined places. Above 0: offer "Start again from the fairest"
  final_outing: Outing | null; // null: still open. Its moved_down is always false
  closed_place_ids: string[];  // stops of final_outing that closed since
  deletes_at: string;          // ISO 8601. From this moment the plan is gone. 30 days after the last change, or after starts_at
};
export type PlanSummary = Pick<PlanView, "id" | "title" | "categories" | "budget_pesos" | "deletes_at"> & { is_final: boolean };

// list_plans takes {} and returns PlanSummary[], last changed first
// get_plan and undo_final return PlanView. keep_plan returns PlanSummary. delete_plan returns nothing, also when there was no such plan
export type PlanRequest = { p_plan_id: string };
// decline_places returns PlanView. "See more" sends the first place of every shown outing
export type DeclinePlacesRequest = PlanRequest & { p_place_ids: string[] }; // 1 to 15
// restore_places returns PlanView. To undo the last decline, send the places it declined. Without a list, everything comes back
export type RestorePlacesRequest = PlanRequest & { p_place_ids?: string[] };
// finalize_plan returns PlanView
export type FinalizePlanRequest = PlanRequest & { p_place_ids: string[] };  // every stop of one shown outing, in order
// delete_account takes {} and returns nothing

// ---- Slice 3: the friend link ----

export type PlaceAnswer = { place_id: string; works_for_me: boolean }; // false: "Not this place"
/** ORGANIZER ONLY, like all of PlanView. */
export type PlanFriend = {
  id: string; name: string;
  cannot_come: boolean;
  answer_changed: boolean; // a saved answer was changed or taken back
  answers: PlaceAnswer[];  // also for places that aren't shown now. Empty, and cannot_come false: "no response"
};

// create_share_link
export type ShareLinkRequest = PlanRequest & {
  p_starts_at?: string; // ISO 8601 with time zone, at most 90 days ahead. Needed the first time. Leave it out to get the same link again
  p_replace?: boolean;  // true: a new link, and the old one stops working
};
export type ShareLink = { token: string; starts_at: string; deletes_at: string };
// set_attendance returns PlanView
export type SetAttendanceRequest = PlanRequest & { p_friend_id: string; p_cannot_come: boolean };

/** PUBLIC: SharedPlan is everything a friend's browser ever receives. ARCHITECTURE.md, "What a friend sees", before adding a field. */
export type SharedStop = Pick<PublicPlace, "id" | "name" | "category" | "kind" | "municipality" | "price_pesos">;
export type SharedPlan = {
  status: "open" | "closed";
  organizer_name: string;
  starts_at: string;                       // ISO 8601. Show it in Philippine time
  friends: { id: string; name: string }[]; // A to Z, without the organizer. Also those who can't come
  outings: { stops: SharedStop[] }[];      // A to Z by the first stop, never the fair order. Stops in visiting order. [] when closed
  final_stops: SharedStop[] | null;        // null: nothing is final
};
// get_shared_plan returns SharedPlan
export type SharedPlanRequest = { p_token: string };
// respond returns SharedPlan. One change for each request. What isn't sent stays as it was
export type RespondRequest = SharedPlanRequest & { p_friend_id: string } & (
  | { p_answer: "works" | "not_this" | "clear"; p_place_id: string }
  | { p_answer: "cannot_come" | "can_come" }
);
// delete_friend_data returns nothing, also when the friend was already gone
export type DeleteFriendDataRequest = SharedPlanRequest & { p_friend_id: string };

export type ShareErrorCode = "friend_required" | "start_time_required" | "link_expired" | "invalid_answer"; // for the organizer
export type FriendErrorCode = "link_expired" | "responses_closed" | "invalid_answer" | "rate_limited";      // for the friend's page

/** What the slice 2 functions add to suggest_outings' errors. ARCHITECTURE.md says what the app does with each. */
export type PlanErrorCode =
  | "signed_out" | "not_found" | "invalid_title" | "invalid_names" | "id_already_used"
  | "too_many_plans" | "unknown_place" | "nothing_left" | "outing_not_suggested" | "plan_final" | "rate_limited";

export type ApiError = { code: string; message: string };
```

### Errors

| Status | `code` |
|---|---|
| 400 | `invalid_group_size`, `unknown_area`, `unknown_category`, `invalid_stops` (1B), `invalid_budget`. Slice 2: `invalid_title`, `invalid_names`, `unknown_place`. Slice 3: `invalid_answer` |
| 401 | `signed_out`, and any other 401, such as an expired login |
| 404 | `not_found` (also for someone else's plan, and one past its deletion time). Slice 3: `link_expired` (also for a wrong or replaced token) |
| 405 | `use_post`: a function was called with GET or HEAD. The app always uses POST |
| 409 | Slice 2: `id_already_used`, `too_many_plans`, `nothing_left`, `outing_not_suggested`, `plan_final`. Slice 3: `responses_closed`, `start_time_required`, `friend_required` |
| 429 | `rate_limited` |

Functions raise these with `sqlstate 'PGRST'`, a JSON `message` holding `code` and `message`, and a JSON `detail` holding `status` and `headers`. The app shows its own text for each code, and one general message for any other.

In the app, `api.ts` gives up after 10 seconds, never retries by itself, and reports one of five failures: `offline`, `unreachable`, `timeout`, `server` or `invalid_input`. Telling `offline` from `unreachable` relies on the English text of an iOS error, so on a phone in another language, being offline shows "Can't reach AHA".

## Organizer view and friend view

| | Organizer | Friend link |
|---|---|---|
| Places | On a map and in a list | In a list, with the town. No map |
| Start time | Yes | Yes |
| Friends' names | Yes | Yes, to pick their own |
| Areas and their map points | Yes | **Never** |
| Trip minutes, totals, ferry flags, route lines | Yes | **Never** |
| The fair order | Yes | **Never** |
| Other people's answers | Yes | **Never** |

The rules, the test and what can still be guessed are in "What a friend sees".

## The map

The results screen shows a pin for each starting area and each place. Selecting an outing shows everyone's travel.

- **Pins, times and calculated road lines.** A road line comes from `route_lines`, always labelled "without traffic". Never draw a straight line that looks like a road: a ferry or a walk is straight from end to end, so it is dashed. If a line is missing, draw nothing for that trip.
- **A line starts at the area's point,** or the nearest road to it. Never at a person's location, which AHA doesn't know.
- Friends from the same area share one pin with all their names.
- Say on the map that friends are "shown by area", so nobody thinks a pin is an address.
- **The list is the main result.** It loads first and holds every fact the map shows, including each person's minutes.

| Option | Key or billing | Expo Go on iPhone | Limits | Problem |
|---|---|---|---|---|
| **`react-native-maps` with Apple Maps (chosen)** | None in Expo Go | [Yes, no setup](https://docs.expo.dev/versions/latest/sdk/map-view/) | None listed there | Google ratings may not be used with it (slice 4) |
| `react-native-maps` with Google | Key and [billing account](https://developers.google.com/maps/documentation/android-sdk/usage-and-billing) for a store build | With Google on iPhone: not verified. A store build needs a key | [Mobile map use is unlimited at no charge](https://developers.google.com/maps/billing-and-pricing/pricing) | A payment card |
| MapLibre with [OpenFreeMap](https://openfreemap.org/) | None | [No, needs a custom build](https://maplibre.org/maplibre-react-native/docs/setup/expo) | None, but no uptime promise | Same Google ratings rule |
| `tile.openstreetmap.org` | None | Depends on the library | [No offline use, and access can be withdrawn](https://operations.osmfoundation.org/policies/tiles/) | Not made to back an app |

- **Android later:** the same component uses Google Maps. It works in Expo Go without setup; a store build needs the Google key, restricted to our app.
- **Credit:** leave the map provider's logo and legal link visible. "© OpenStreetMap contributors" still appears with our place list, because the data comes from there.
- **Slice 1 merges pins** for the same area and for areas closer than 22 points, and uses initials from 7 areas. See `design/DESIGN_SYSTEM.md`.
- **Offline or no map tiles:** the [library's documentation](https://github.com/react-native-maps/react-native-maps/blob/master/docs/mapview.md) lists no tile error event, so the app can't detect this reliably. Pins may sit on a blank background, and the list still works. So slice 1 has no "map failed" screen.

## Slice 1 before accounts exist

`suggest_outings` is anonymous and saves nothing. **Names never leave the phone;** only area ids are sent. The app matches `trips[i]` to its own list of names by position. Slice 2 sends the names too, but only when the organizer saves the plan.

### Running it on the owner's iPhone

No paid Apple account is needed for slices 1 to 4.

1. **Use Expo SDK 58.** Expo Go on an iPhone runs [one SDK version only](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/), the latest. On 2026-12-27 the Philippine App Store listed Expo Go 58.0.9, and [SDK 58 was the current version](https://docs.expo.dev/versions/latest/).
2. Expo CLI and Expo Go must be [signed in to the same free Expo account](https://docs.expo.dev/get-started/set-up-your-environment/).
3. Put the iPhone and Mac on the same Wi-Fi. On the phone, `localhost` means the phone, so use the Mac's address, from `ipconfig getifaddr en0`:

   ```sh
   # apps/mobile/.env.local, not committed
   EXPO_PUBLIC_SUPABASE_URL=http://<mac address>:55321
   EXPO_PUBLIC_SUPABASE_KEY=<local publishable key>
   ```

   Restart Expo after changing it. The address can change when the Mac rejoins Wi-Fi.
4. In `supabase/config.toml`, set `api.port = 55321` and move the other ports to 5532x. Another Supabase project on this Mac may use the defaults.
5. To save memory in slice 1, start only what is needed: `supabase start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`. The names come from the CLI's help; this command has not been run.

**The iPhone simulator is where slice 1 is checked.** It needs no Expo account or Wi-Fi setup, and reaches the Mac at `127.0.0.1`. The owner's iPhone comes after: it needs him to sign in to Expo, and Expo Go reaching the Mac over plain HTTP is **[Not verified]**. No slice 1 task waits for it.

**Without a Mac:** the "iPhone screenshots" workflow on GitHub (`.github/workflows/iphone.yml`) opens the app in an iPhone simulator, goes through the slice 1 screens with made-up friends and places from `tools/iphone/server.ts`, and saves a picture of each. It is started by hand, and GitHub shows its button only once the file is on `main`. It doesn't check the database, sign-in or a real iPhone.

**If Expo Go stops working:** SDK 59 is in beta, and the App Store version will follow it. Either upgrade the project, or install with Xcode and a free Apple account. [Free installs expire after 7 days](https://developer.apple.com/support/compare-memberships/). Xcode 26.5 and an iPhone simulator are on this Mac. So use only packages marked "Included in Expo Go".

## Security

- **Login and permissions:** email with an 8-digit code (`signInWithOtp`, `verifyOtp`). It works in Expo Go and needs no other account. Google login on an iPhone app would also require [a second, private login option](https://developer.apple.com/app-store/review/guidelines/#login-services). Hosted Supabase sends [only 2 emails an hour](https://supabase.com/docs/guides/auth/rate-limits) until we add an email service. Locally, Mailpit catches the emails.
- **Private data, and who can see it:** see "Organizer view and friend view".
- **Input checks:** inside each database function, plus table constraints. The app's checks are only for convenience.
- **Where secrets are kept:** the [publishable key](https://supabase.com/docs/guides/api/api-keys) may be in the app and website. The secret key and Google key live only in Supabase secrets. `EXPO_PUBLIC_` values are [readable by anyone with the app](https://docs.expo.dev/guides/environment-variables/).

### Row Level Security

Enabled on every table. "Own" means `plans.organizer_id` is the caller, and the account still exists.

| Table | Signed out | Signed in |
|---|---|---|
| `areas` | Read | Read |
| `places`, `travel_times`, `place_travel_times` | Nothing, from 1B. Only through the functions | Nothing, from 1B |
| `plans`, `travellers`, `declined_places`, `place_answers` | Nothing | Nothing. Only through the functions |
| `private.rate_limits` | Nothing | Nothing |

- The plan tables have no policy and no grant, so nobody reads or writes them directly, not even their owner.
- `suggest_outings`, `list_categories` and `route_lines` are `security definer`, because the tables they read are closed. They return only public facts.
- All slice 2 and 3 functions are `security definer`. They skip Row Level Security, so each one checks the owner or token itself.
- Slice 2's functions, `create_share_link` and `set_attendance` are granted to `authenticated` only. The three friend functions are granted to `anon` only.
- Every function sets `search_path = ''`. Revoke the default execute right, then [grant each function only to the roles that need it](https://supabase.com/docs/guides/database/functions).
- Helper functions live in the `private` schema, which the API doesn't expose.
- Leave public functions `volatile`, even those that only read. PostgREST runs `stable` ones in a read-only transaction, and the rate limiter then fails with error 25006 **[Tested]**.

### The friend link

How it works is in "Slice 3". What protects it:

- **Token:** 16 random bytes from `gen_random_bytes`, written as 32 characters. Too many to guess, and that is the only protection against guessing, because failed requests aren't counted by the request limit. It is stored readable so the organizer can share it again; someone who can read our database can already read the plans.
- **Identity:** friends pick their name, and the latest answer counts. Anyone with the link can answer or delete for someone else. The organizer sees "answer changed" and can undo an absence, but not a deletion. If the link leaks, `p_replace: true` makes a new one.

### Rate limits

**Add this in the first migration after slice 1, before the backend goes online.** Slice 1 only runs on the Mac, so it isn't needed yet.

Supabase's [documented check](https://supabase.com/docs/guides/api/securing-your-api), run before every API request: at most **300 POST, PATCH or DELETE requests per IP in 5 minutes**, then status 429 **[Tested locally]**. The limit is generous because phones on one mobile network can share an address. GET requests can't be counted this way; they only return public lists or the owner's own rows. **This is not flood protection:** a request that fails is undone together with its count, so failed requests don't count.

### Keeping and deleting data

| Data | Deleted |
|---|---|
| Plan, with its names, areas, answers and link | 30 days after the last change or the last tap on "Keep 30 more days", or after the start time once the plan is shared (slice 3). From that moment nobody can open it. The daily job then removes it, within a day |
| A login that never entered its code | Older than 1 day, removed by the daily job |
| Emails in Supabase Auth's own log, `auth.audit_log_entries` | At once with the account, and otherwise older than 1 day, removed by the daily job |
| Emails in the login service's own server logs | Not by us. AHA's code never logs an email, but Supabase Auth does. How long they are kept online is **not known yet** |
| Logins | On logout, with the account, or after 60 days without use, removed by the daily job. Each holds an IP address and device name |
| One friend's data | At once, with "Delete my data", then the places are recalculated |
| Everything of an organizer | At once, when they delete the plan or account |
| IP addresses for rate limits | Within about 25 hours: older than 1 hour, removed by the daily job. In the privacy notice |

`private.delete_old_data()` runs daily with [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart): `cron.schedule('delete-old-data', '0 19 * * *', ...)`, which is 3:00 in Cebu. It deletes the whole plan, so organizers have no long-term history. After the link expires, a deletion request must be done by hand.

## Ratings and trending (slice 4)

### Google ratings

- Store only Google's place ID, which [may be kept](https://developers.google.com/maps/documentation/places/web-service/policies), in a new `places.google_place_id` column. Match each place once and have a person check it.
- The Edge Function `place-ratings` takes at most 15 place ids (5 outings of 3 stops) and asks Google for `rating`, `userRatingCount` and `googleMapsUri`. It returns them without saving or logging them. Show the Google Maps credit beside them.
- [1,000 lookups a month are free](https://developers.google.com/maps/billing-and-pricing/pricing), and a [billing account is required](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing). Set a hard limit of 32 a day. The trending filter shares this limit. **Ask the owner first.**

```ts
export type RatingsRequest = { place_ids: string[] };
export type RatingsResponse = { ratings: Record<string, { rating: number; review_count: number; google_maps_url: string } | null> };

export type TrendingRequest = SuggestOutingsRequest;
export type TrendingResponse = SuggestOutingsResponse & {
  trending: "checked" | "unavailable"; // unavailable: normal results, not filtered
  checked_count: number;               // "3 of the 10 nearest places we checked"
};
```

### Trending is a filter

The Edge Function `suggest-trending` goes through the matching places in fair order and keeps those with at least 4.5 stars and 100 reviews. With one stop, it ends at 5 places or after 10 checks. The limit for several stops is decided in slice 4. If any lookup fails or the daily limit is reached, it returns `unavailable` and the normal top 5. At 10 lookups each, the free limit covers about **3 searches a day**.

For a saved plan, store only that the filter is on. When a friend drops out, the database can't ask Google, so it saves the normal ranking and marks the plan. The organizer's app runs the filter again when opened.

### What the rules allow

Checked again on the official pages on 2026-12-27. This is our careful reading, not legal advice.

- **The YouTube API can't feed the filter.** [Policy III.E.4.h](https://developers.google.com/youtube/terms/developer-policies) says apps must not "access or use API Data to create new or derived data or metrics", and we read a yes/no trending result as one.
- **The ratings half can't check "recent".** Google's rating covers all time. So the filter says "Highly rated by many people".
- **We can't rank or pre-calculate by rating,** because Google bans storing ratings.
- **Ratings from Google's Places API and Apple Maps can't be used together.** [Terms 15.2](https://cloud.google.com/maps-platform/terms/maps-service-terms): not "in conjunction with a non-Google map". Without any map they are allowed (15.1).

The owner asked for both halves of trending, and for a map on the results screen. Dropping either is his decision. **It must be made before slice 4 starts, and nothing earlier waits for it.**

| Question | Option | Trade-off |
|---|---|---|
| How to keep "recent with many views" | **Recommended:** a person finds the videos on YouTube, without the API, and records the link, the post date, that it passed the limit, and the date checked. The filter accepts either half | Needs checking about once a month. YouTube's general terms not checked yet |
| | Show videos, but don't filter by them | Loses half of what he asked for |
| Ratings and the map | **Recommended:** Google Maps on iPhone, with a hard limit on lookups | A key and a payment card. Probably our own build instead of Expo Go **[Not verified]** |
| | Apple Maps. Ratings only on a page without a map, and the map hidden while the filter is on | Free map, but it disappears when he filters |
| | Google's [Places UI Kit](https://cloud.google.com/maps-platform/terms/maps-service-terms), allowed beside "a non-Google Map" (16.1) | Shows ratings, but whether the app may read them to filter, and whether it runs in Expo Go, is **[Not verified]** |

Until he decides, the Apple Maps option is the plan, because it costs nothing.

### YouTube videos

These are shown beside a place, and never change the order. Start without the YouTube API: a person adds up to 2 video links per place, and the app opens them in YouTube. No key, limit or storage rule applies. If this is too much work, the API allows [100 searches a day](https://developers.google.com/youtube/v3/determine_quota_cost), and results may be kept for at most 30 days.

## OpenStreetMap licence

OpenStreetMap uses the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), which has a share-alike rule. The OSM Foundation's [Collective Database Guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) decides our case:

- **Our prices are not affected.** Adding a property is fine when it "uses either all OSM data or no OSM data for that property". So never copy a price from OpenStreetMap. The same goes for Google place IDs and video links.
- **The list of places probably is.** We mix OpenStreetMap restaurants with ones we found, and the guideline says a merged list like that "may be subject to the ODbL share-alike terms".
- **What we do:** treat the names, positions and travel times as ODbL. The public repo already offers `places.json`, and will offer the CSV. `data/README.md` must state this licence for names and travel times too, not only coordinates.
- **Credit:** show "© OpenStreetMap contributors", linked to openstreetmap.org/copyright, on the results screen, the friend page and the website's About page. [Routing results need credit too](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).

This is our reading, not legal advice.

## Costs

| Item | Cost | Needed for |
|---|---|---|
| Slices 1 to 4 on the owner's iPhone | ₱0, except that Google ratings, and Google Maps if chosen, need a billing account | Now |
| Website and friend page | [Free, unlimited static requests](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Slices 3 and 5 |
| Supabase Pro | From $25 a month | Before real users |
| Apple Developer Program | $99 a year | TestFlight and App Store |
| Google Play | $25 once | Android, later |

## What can fail

| Failure | What the user sees | How it recovers |
|---|---|---|
| **Supabase pauses** after [a week of little activity](https://supabase.com/docs/guides/platform/free-project-pausing) | App and friend links stop working | Resume it in the dashboard, possible for 1 year. Links work again if they haven't expired |
| **Scheduled deletion stops** during a pause, so data is kept past 30 days | Nothing | Run `delete_old_data()` right after resuming. While testing, call `list_categories` a few times a day from a scheduled job. **Before real friends use AHA, move to the paid plan** |
| A saved plan was deleted, or changed on another phone | "This plan isn't there anymore", or the new list | The app loads the plan or the list again |
| No internet during a search | "You're offline", with a retry button. What they typed is kept | Retry. `create_plan` is safe to repeat |
| The iPhone can't reach the Mac | "Can't reach AHA" | Same Wi-Fi, current address, local network permission |
| Nothing matches | What the cheapest outing costs, or which stop has no places or known prices | Change the stops or the price |
| A travel time is missing | That place is left out | The import stops before this can happen |
| A friend answers as the wrong person | The organizer sees "answer changed" | The organizer undoes it, or the friend answers again |
| Plan becomes final while a friend's page is open | The final outing, after the next tap | The database refuses the answer, and the page loads again |
| Google fails or hits its limit | "Rating unavailable", never 0 stars | Works again later; the fair order is unaffected |
| Map doesn't load | A blank map; the list still works | Nothing to do |
| Expo Go moves to a newer SDK | The project won't open on the iPhone | Upgrade, or install with Xcode |

## What was tested, and what wasn't

**Tested:** 56 checks over HTTP against Supabase's Postgres 17.6 image and PostgREST 16.2, with the first 20 places and real travel times: ranking, budget, errors, one organizer blocked from another's plan, the friend link, recalculation, closing, expiry, deletion and rate limits. The test containers have been removed.

**Not tested:** anything on a phone, hosted Supabase, the Edge Functions, Cloudflare, or whether the travel times are right on real roads. After slice 1, compare 10 trips the owner knows with the saved times. This matters: city trips are probably short by more than country trips, which could favour city places.
