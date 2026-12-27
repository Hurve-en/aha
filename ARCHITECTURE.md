# Architecture: AHA

Built from a working prototype on 2026-12-27. **[Tested]** means it ran on this Mac. **[Changed since the prototype]** means the Manager changed it afterwards, so it needs a new test. Links go to the official page that supports a claim. **[Not verified]** means exactly that.

## System design

- **Parts and what each one does:**

| Part | Job |
|---|---|
| `apps/mobile` (Expo) | The organizer's app: enter the group, see the top 3, save, share |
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
tools/travel-times.ts  Reads data/*.json, asks OSRM, writes the CSV
tools/make-seed.ts     Turns data/ into supabase/seed.sql, which is committed
design/                Design system, tokens and screens
```

Use npm workspaces for `apps/*` and `packages/*`. [Expo sets up Metro for this by itself](https://docs.expo.dev/guides/monorepos/). Create `apps/web` in slice 3, not before.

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
  O->>D: suggest_places(areas, category, budget)
  D-->>O: up to 3 places, trips, map points
  O->>D: create_plan (slice 2)
  O->>D: create_share_link (slice 3)
  D-->>O: token
  O->>F: link sent in the group chat
  F->>D: get_shared_plan(token)
  D-->>F: names and places, no areas or times
  F->>D: respond(token, friend, cannot_come)
  D->>D: recalculate without that friend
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

They are times on **empty roads**, so real trips can take twice as long. Comparing places still mostly works, because every trip is short by some amount, but city trips are probably short by more than country trips. Always label them "without traffic", and never promise an arrival time.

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

Add it to `places.json`, start OSRM, run both tools, and commit the CSV and `seed.sql`. It takes seconds. A new area works the same way. If a place closes, remove it from `places.json`; the seed then sets `is_active = false`, so old plans still open. Removed areas work the same way, and their travel times are kept. To load a new seed into a running local database, run `supabase db query --local --file supabase/seed.sql`. Refresh the map extract about twice a year.

## The top 3

Input: 1 to 10 areas (the organizer's is included; a saved plan needs at least 2), one category, and an optional budget.

1. **Check the input.** Unknown area or category, wrong group size, or a budget under ₱200 is an error.
2. **Filter.** Keep active places in the category that aren't already shown or declined in this plan.
3. **Budget.** It is the most each person wants to spend. The level's **top** price must fit, so the promise is safe. The app offers four choices:

   | Budget | Levels allowed |
   |---|---|
   | ₱200 | 1 |
   | ₱500 | 1, 2 |
   | ₱1,000 | 1, 2, 3 |
   | Any | All, including unknown prices |

   Level 4 has no top price, so it only appears with "Any". The app sends only these amounts; any other amount rounds down. Unknown prices are left out and counted.
4. **No route.** A place needs a time for **every** traveller, or it is left out. A missing time never counts as 0.
5. **Rank** by longest trip, then total of all trips, then place `id`. Times are already whole minutes.
6. **Return the first 3,** or fewer if fewer match. Never fill up with places that don't match.

Two friends from the same area count twice in the total. The ferry flag never changes the order.

This is the tested query. For travellers at 20/50, 40/40 and 10/40 minutes it returns C, B, A, as PRD check S1.1 asks **[Tested]**.

```sql
select p.id, max(t.minutes)::int, sum(t.minutes)::int, bool_or(t.needs_ferry), p.price_level is null as unknown_price
from public.places p
cross join unnest(p_area_ids) as a(area_id)
left join public.travel_times t on t.place_id = p.id and t.area_id = a.area_id
where p.is_active and p.category = p_category and p.id <> all (p_exclude)
  and (p_budget_pesos is null or p.price_level is null or p.price_level <=
       case when p_budget_pesos >= 1000 then 3 when p_budget_pesos >= 500 then 2 else 1 end)
group by p.id
having count(t.minutes) = cardinality(p_area_ids)
order by 2, 3, p.id collate "C";
```

### Categories

`data/places.json` has a precise `category` for each place, such as `karting`. The database stores it as `kind` and works out the choice shown in the app, in one generated column:

```sql
kind text not null check (kind in ('restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction')),
category text not null generated always as (case when kind in ('karting', 'karaoke') then 'games' else kind end) stored
```

| `category` | App label | Kinds |
|---|---|---|
| `restaurant` | Restaurants | `restaurant` |
| `cafe` | Cafes | `cafe` |
| `games` | Games and activities | `games`, `karting`, `karaoke` |
| `beach` | Beaches | `beach` |
| `attraction` | Attractions | `attraction` |

- **3-place rule:** `list_categories` counts by `category`, so karting counts towards Games and activities. A category under 3 active places is hidden, and appears by itself once it has 3.
- **Cafes stay separate.** Someone who picks Restaurants wants a meal, not a coffee shop.
- **Karting stays visible:** the app shows the kind on each row in Games and activities. If one kind reaches 3 places, it can become its own choice by changing this one expression.
- The data file doesn't change. **[Changed since the prototype]**

With a budget, rows where `unknown_price` is true are counted, not shown.

**Show more (slice 2).** Each declined place is swapped for the next best and never returns to that plan. If there is no replacement, the place stays and its id comes back in `kept_place_ids`, so the app can say there are no more.

**A friend can't come.** Drop them, forget the shown places, and rank again without the declined ones. If they change their answer, or the organizer undoes it, do the same. If every friend drops out, rank for the organizer alone.

## Change 1B: a typed price, and 1 to 3 stops

Slice 1 above stays as it is until the app has moved over.

### The price number

`data/places.json` gets one more field, **`price_pesos`**, right after `price_level`. The database column has the same name.

- A whole number: the typical spend for **one person, one visit**, using the "one visit" rules in `data/README.md`. If the source gives a range, use the top of it.
- `0` means free. `null` means unknown. Never write 0 for unknown.
- It is `null` exactly when `price_level` is `null`, and otherwise falls inside that level: 0–199, 200–499, 500–999, or 1,000 and up. `make-seed.ts` checks this.
- It covers what is paid at the place. Ferry fares and other transport are not included.
- **Malls** use a new `category` in the data file, `mall`. Going into a mall is free, so a mall is level 1 and `0`, unless a source shows an entrance fee.

An outing fits a typed price when its stops' prices, added up, are at most that price. The numbers are typical, so say "about ₱350", never a promise.

### Types

```ts
export type StopCategory = CategoryId | "mall";
export type StopCategoryCount = { category: StopCategory; place_count: number }; // what list_categories returns from 1B on

/** Safe to show anyone. */
export type StopPlace = Omit<PublicPlace, "category" | "kind"> & {
  category: StopCategory; kind: PublicPlace["kind"] | "mall";
  price_pesos: number | null; // typical spend per person, whole pesos. 0 is free, null is unknown
};

/** ORGANIZER ONLY from here to SuggestOutingsResponse. */
export type OutingStop = StopPlace & {
  from_previous_stop: Trip | null; // the same for everyone. null for the first stop
};
export type OutingTrip = {
  to_first_stop: Trip;
  total_minutes: number; // to_first_stop plus the travel between stops. The trip home isn't counted
};
export type Outing = {
  stops: OutingStop[];           // in the order they were picked. stops[0].id is different in every outing, so use it as the key
  trips: OutingTrip[];           // trips[i] belongs to origins[i], so to p_area_ids[i]
  longest_total_minutes: number; // the biggest total_minutes. This is what makes an outing fair
  group_total_minutes: number;   // everyone's total_minutes added up. Breaks ties
  needs_ferry: boolean;          // someone's trip, or any leg between stops
  price_pesos: number | null;    // the stops' prices added up. null if any of them is unknown
};

// suggest_outings
export type SuggestOutingsRequest = {
  p_area_ids: string[];           // 1 to 10
  p_categories: StopCategory[];   // 1 to 3 different ones, in visiting order
  p_budget_pesos?: number | null; // per person for the whole outing. Whole number, 0 or more. null is any price
};
export type SuggestOutingsResponse = {
  outings: Outing[];              // 0 to 3, best first
  origins: Origin[];              // one per p_area_ids item, same order
  left_out_unknown_price: number; // places in the chosen categories without a price. 0 when there is no budget
};
```

## Data model

`places` holds the fields of `data/places.json`, except that its `category` is stored as `kind` (see "Categories"). `is_active` exists only in the database.

| Table | Important fields | Related to |
|---|---|---|
| `areas` | `id`, `name`, `municipality`, `island`, `lat`, `lon`, `is_active` | |
| `places` | the place shape with `kind`, `category` (generated), `is_active` | |
| `travel_times` | `place_id` + `area_id` (key), `minutes`, `needs_ferry` | `places`, `areas` |
| `plans` (slice 2) | `id` (made by the app), `organizer_id`, `title` (1–80), `category`, `budget_pesos`, `starts_at`, `final_place_id`, `created_at`, `updated_at` | `auth.users`, deleted with the account |
| `travellers` (slice 2) | `id`, `plan_id`, `position`, `name` (1–40, unique in the plan ignoring case), `area_id`, `is_organizer`, `answer` (null, `coming`, `cannot_come`), `answer_count`, `answered_at` | `plans`, deleted with it |
| `plan_places` (slice 2) | `plan_id` + `place_id` (key), `state` (`shown`, `declined`) | `plans`, deleted with it |
| `place_answers` (slice 3) | `traveller_id` + `place_id` (key), `works_for_me` (true: "Works for me", false: "Not this place") | `travellers`, deleted with it |
| `share_links` (slice 3) | `plan_id` (key), `token` (unique), `created_at` | `plans`, deleted with it |
| `private.rate_limits` (before going online) | `ip`, `request_at` | |

A plan is **open** until `final_place_id` is set. There is no status column to get out of step.

## API

All calls are `POST /rest/v1/rpc/<name>`, or `supabase.rpc(name, args)`. A "traveller" is the organizer or a friend.

| Function | What it does | Who can use it | Slice |
|---|---|---|---|
| `GET /rest/v1/areas?select=id,name,municipality,island,lat,lon&order=name` | Lists areas | Anyone | 1 |
| `list_categories` | Categories with at least 3 active places | Anyone | 1 |
| `suggest_places` | The top 3. Saves nothing | Anyone | 1 |
| `create_plan` | Saves a plan and its top 3. Sending the same `p_id` twice gives one plan | Signed in | 2 |
| `GET /rest/v1/plans?select=id,title,starts_at,final_place_id&order=created_at.desc` | Lists my plans | Owner | 2 |
| `get_plan` | One plan | Owner | 2 |
| `PATCH /rest/v1/plans?id=eq.<id>` | Changes `title` or `starts_at` while open. No row back means not allowed | Owner | 2 |
| `DELETE /rest/v1/plans?id=eq.<id>` | Deletes the plan and everything in it | Owner | 2 |
| `decline_places` | Show more, or replace one place | Owner | 2 |
| `finalize_plan` | Picks the final place and closes responses | Owner | 2 |
| `create_share_link` | Makes the link, or returns the same one | Owner | 3 |
| `set_attendance` | Organizer removes a friend or undoes "I can't come" | Owner | 3 |
| `get_shared_plan` | What a friend sees | Anyone with the token | 3 |
| `respond` | A friend's answer | Anyone with the token | 3 |
| `delete_friend_data` | "Delete my data" | Anyone with the token | 3 |

### Request and response types

These go in `packages/api/index.ts`.

```ts
export type Area = { id: string; name: string; municipality: string; island: string | null; lat: number; lon: number };
export type CategoryId = "restaurant" | "cafe" | "games" | "beach" | "attraction";
export type Category = { category: CategoryId; place_count: number };

/** Safe to show anyone. */
export type PublicPlace = {
  id: string; name: string; category: CategoryId; tags: string[];
  kind: CategoryId | "karting" | "karaoke";
  lat: number; lon: number; municipality: string; island: string | null;
  price_level: 1 | 2 | 3 | 4 | null; price_note: string | null; price_checked_on: string | null; // YYYY-MM-DD
};

/** ORGANIZER ONLY from here to PlanView. */
export type Trip = { minutes: number; needs_ferry: boolean };
export type SuggestedPlace = PublicPlace & {
  longest_trip_minutes: number; total_trip_minutes: number; needs_ferry: boolean;
  trips: Trip[]; // same order as origins, or as trip_traveller_ids in a saved plan
};
export type Origin = { area_id: string; name: string; lat: number; lon: number }; // the area's point, never an address

// suggest_places
export type SuggestRequest = { p_area_ids: string[]; p_category: CategoryId; p_budget_pesos?: number | null };
export type SuggestResponse = {
  places: SuggestedPlace[];        // 0 to 3, best first
  origins: Origin[];               // one per p_area_ids item, same order
  left_out_unknown_price: number;  // 0 when there is no budget
};

// list_categories takes {} and returns Category[]

// create_plan returns PlanView
export type CreatePlanRequest = {
  p_id: string; // UUID made by the app, reused when retrying
  p_title: string; p_category: CategoryId;
  p_travellers: { name: string; area_id: string; is_organizer?: boolean }[]; // 2 to 10, exactly one organizer, with their real name instead of "You"
  p_budget_pesos?: number | null; p_starts_at?: string | null; // ISO 8601 with time zone
};
export type Answer = "coming" | "cannot_come";
export type PlaceAnswer = { place_id: string; works_for_me: boolean }; // false means "Not this place"
export type PlanView = {
  id: string; title: string; category: CategoryId; budget_pesos: number | null;
  starts_at: string | null; final_place_id: string | null;
  travellers: {
    id: string; name: string; is_organizer: boolean; area: Origin;
    answer: Answer | null; answer_changed: boolean; place_answers: PlaceAnswer[]; // answer null means "no response"
  }[];
  trip_traveller_ids: string[]; // who is counted, in the same order as trips
  places: SuggestedPlace[];     // the shown places, best first
  has_more: boolean;
};

export type GetPlanRequest = { p_plan_id: string };                                 // returns PlanView
export type DeclineRequest = { p_plan_id: string; p_place_ids: string[] };
export type DeclineResponse = { plan: PlanView; kept_place_ids: string[] };         // kept: nothing left to replace them
export type FinalizeRequest = { p_plan_id: string; p_place_id: string };            // returns PlanView
export type SetAttendanceRequest = { p_plan_id: string; p_traveller_id: string; p_coming: boolean }; // returns PlanView
export type ShareLinkRequest = { p_plan_id: string; p_replace?: boolean };          // true cancels the old link
export type ShareLinkResponse = { token: string; expires_at: string };

/** PUBLIC. Everything a friend's browser ever receives. */
export type SharedPlan = {
  title: string; organizer_name: string; category: CategoryId; starts_at: string; is_open: boolean; final_place_id: string | null;
  friends: { id: string; name: string }[]; // not the organizer
  places: PublicPlace[];                   // A to Z by name, then id. Never in fair order. Only the final place once final
};
export type GetSharedPlanRequest = { p_token: string };                             // returns SharedPlan
export type RespondRequest = {
  p_token: string; p_friend_id: string; p_answer: Answer; p_place_answers?: PlaceAnswer[]; // the full list every time; it replaces the old one
}; // returns SharedPlan. Any place answer goes with "coming". "cannot_come" clears the place answers
export type DeleteFriendDataRequest = { p_token: string; p_friend_id: string };     // returns nothing, status 204

export type ApiError = { code: string; message: string };
```

**Friend's page rules (slice 3) [Changed since the prototype]:**
- Every tap sends the whole answer again, so repeating a request is safe. Clearing "Works for me" leaves that place out of the list.
- The page keeps this friend's own answers in the browser. The database never sends any answer back, not even their own, because anyone with the link can pick any name.
- Places come A to Z, because the fair order would hint at where people live.

### Errors

| Status | `code` |
|---|---|
| 400 | `invalid_group_size`, `unknown_area`, `unknown_category`, `invalid_budget`, `invalid_travellers`, `duplicate_or_blank_name`, `invalid_answer` |
| 401 or 403 | Not signed in, or not allowed |
| 404 | `not_found` (also for someone else's plan), `link_expired` (also for a wrong token) |
| 409 | `plan_closed`, `responses_closed`, `place_not_suggested`, `start_time_required` |
| 429 | `rate_limited` |

Functions raise these with `sqlstate 'PGRST'`, a JSON `message` holding `code` and `message`, and a JSON `detail` holding `status` and `headers`. The app shows its own text for each code, and one general message for any other.

In the app, `api.ts` gives up after 10 seconds, never retries by itself, and reports one of five failures: `offline`, `unreachable`, `timeout`, `server` or `invalid_input`. Telling `offline` from `unreachable` relies on the English text of an iOS error, so on a phone in another language, being offline shows "Can't reach AHA".

## Organizer view and friend view

| | Organizer | Friend link |
|---|---|---|
| Places on a map or in a list | Yes | Yes |
| Friends' names | Yes | Yes, to pick their own |
| Areas and their map points | Yes | **Never** |
| Trip minutes, totals, ferry flags | Yes | **Never** |
| Other people's answers | Yes | **Never** |

**The test that must exist:** collect every key, at every depth, in the responses of `get_shared_plan` and `respond`. Fail if any of these appears: `area`, `area_id`, `origins`, `trips`, `minutes`, `longest_trip_minutes`, `total_trip_minutes`, `needs_ferry`, `answer`, `place_answers`, `trip_traveller_ids`. Also check that places are A to Z, and that no area name appears in the friends list. The prototype passed this before the friend's page rules changed.

One limit we accept: if a friend drops out and the places change, someone could guess roughly where that friend was coming from.

## The map

The top 3 screen shows a pin for each starting area and each place. Selecting a place shows everyone's trip time.

- **Pins and times only.** Don't draw straight lines; they look like routes.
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
- **Real route lines later:** a simplified line averages 154 bytes, so 190 areas × 1,000 places adds about 30 MB **[Tested on 3,156 routes]**. Ferry legs would need drawing by hand. Not in the first version.

## Slice 1 before accounts exist

`suggest_places` is anonymous and saves nothing. **Names never leave the phone;** only area ids are sent. The app matches `trips[i]` to its own list of names by position. Slice 2 sends the same list to `create_plan`.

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

**If Expo Go stops working:** SDK 59 is in beta, and the App Store version will follow it. Either upgrade the project, or install with Xcode and a free Apple account. [Free installs expire after 7 days](https://developer.apple.com/support/compare-memberships/). Xcode 26.5 and an iPhone simulator are on this Mac. So use only packages marked "Included in Expo Go".

## Security

- **Login and permissions:** email with a 6-digit code (`signInWithOtp`, `verifyOtp`). It works in Expo Go and needs no other account. Google login on an iPhone app would also require [a second, private login option](https://developer.apple.com/app-store/review/guidelines/#login-services). Hosted Supabase sends [only 2 emails an hour](https://supabase.com/docs/guides/auth/rate-limits) until we add an email service. Locally, Mailpit catches the emails.
- **Private data, and who can see it:** see "Organizer view and friend view".
- **Input checks:** inside each database function, plus table constraints. The app's checks are only for convenience.
- **Where secrets are kept:** the [publishable key](https://supabase.com/docs/guides/api/api-keys) may be in the app and website. The secret key and Google key live only in Supabase secrets. `EXPO_PUBLIC_` values are [readable by anyone with the app](https://docs.expo.dev/guides/environment-variables/).

### Row Level Security

Enabled on every table. "Own" means `plans.organizer_id = (select auth.uid())`.

| Table | Signed out | Signed in |
|---|---|---|
| `areas`, `places`, `travel_times` | Read | Read |
| `plans` | Nothing | Read and delete own. Update only `title` and `starts_at` of own open plans |
| `travellers`, `plan_places`, `place_answers`, `share_links` | Nothing | Read those of own plans |
| `private.rate_limits` | Nothing | Nothing |

- Nobody writes to the plan tables directly, except for the update and delete above. All other changes go through functions.
- `create_plan`, `decline_places`, `finalize_plan`, `set_attendance`, `create_share_link`, `get_shared_plan`, `respond` and `delete_friend_data` are `security definer`. They skip Row Level Security, so each one checks the owner or token itself.
- `get_plan` and `suggest_places` are not, so Row Level Security protects them.
- Every function sets `search_path = ''`. Revoke the default execute right, then [grant each function only to the roles that need it](https://supabase.com/docs/guides/database/functions).
- Helper functions live in the `private` schema, which the API doesn't expose.
- Leave public functions `volatile`, even those that only read. PostgREST runs `stable` ones in a read-only transaction, and the rate limiter then fails with error 25006 **[Tested]**.

### The friend link

- **Address:** `https://<site>/r/#<token>`. Browsers don't send the part after `#` to the server, so Cloudflare never receives the token. Check that it survives Messenger's built-in browser **[Not verified]**.
- **Token:** 16 random bytes from `gen_random_bytes`, written as 32 characters. Too many to guess. It is stored readable so the organizer can share it again; someone who can read our database can already read the plans.
- **Sharing needs a start time** in the future.
- **Responses close** when the place is final or the start time arrives.
- **The link expires 24 hours after the start.** A wrong, replaced or expired token gives the same `link_expired`, with no names or places.
- **Identity:** friends pick their name, and the latest answer counts. Anyone with the link can answer or delete for someone else. The organizer sees "answer changed" and can undo an absence. If the link leaks, `p_replace: true` makes a new one.
- **Page headers:** set `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` for `/r/*` in a [`_headers` file](https://developers.cloudflare.com/workers/static-assets/headers/). Load no analytics there.

### Rate limits

**Add this in the first migration after slice 1, before the backend goes online.** Slice 1 only runs on the Mac, so it isn't needed yet.

Supabase's [documented check](https://supabase.com/docs/guides/api/securing-your-api), run before every API request: at most **300 POST, PATCH or DELETE requests per IP in 5 minutes**, then status 429 **[Tested locally]**. The limit is generous because phones on one mobile network can share an address. GET requests can't be counted this way; they only return public lists or the owner's own rows.

### Keeping and deleting data

| Data | Deleted |
|---|---|
| Plan, with its names, areas, answers and link | 30 days after `starts_at`, or after the last change if there is no start time |
| One friend's data | At once, with "Delete my data", then the places are recalculated |
| Everything of an organizer | When they delete the plan or account |
| IP addresses for rate limits | Within about 25 hours: older than 1 hour, removed by the daily job. In the privacy notice |

`private.delete_old_data()` runs daily with [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart): `cron.schedule('delete-old-data', '0 19 * * *', ...)`, which is 3:00 in Cebu. It deletes the whole plan, so organizers have no long-term history. After the link expires, a deletion request must be done by hand.

## Ratings and trending (slice 4)

### Google ratings

- Store only Google's place ID, which [may be kept](https://developers.google.com/maps/documentation/places/web-service/policies), in a new `places.google_place_id` column. Match each place once and have a person check it.
- The Edge Function `place-ratings` takes at most 3 place ids and asks Google for `rating`, `userRatingCount` and `googleMapsUri`. It returns them without saving or logging them. Show the Google Maps credit beside them.
- [1,000 lookups a month are free](https://developers.google.com/maps/billing-and-pricing/pricing), and a [billing account is required](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing). Set a hard limit of 32 a day. The trending filter shares this limit. **Ask the owner first.**

```ts
export type RatingsRequest = { place_ids: string[] };
export type RatingsResponse = { ratings: Record<string, { rating: number; review_count: number; google_maps_url: string } | null> };

export type TrendingRequest = SuggestRequest;
export type TrendingResponse = SuggestResponse & {
  trending: "checked" | "unavailable"; // unavailable: normal results, not filtered
  checked_count: number;               // "3 of the 10 nearest places we checked"
};
```

### Trending is a filter

The Edge Function `suggest-trending` goes through the matching places in fair order and keeps those with at least 4.5 stars and 100 reviews. It stops at 3 places or after 10 checks. If any lookup fails or the daily limit is reached, it returns `unavailable` and the normal top 3. At 10 lookups each, the free limit covers about **3 searches a day**.

For a saved plan, store only that the filter is on. When a friend drops out, the database can't ask Google, so it saves the normal ranking and marks the plan. The organizer's app runs the filter again when opened.

### What the rules allow

Checked again on the official pages on 2026-12-27. This is our careful reading, not legal advice.

- **The YouTube API can't feed the filter.** [Policy III.E.4.h](https://developers.google.com/youtube/terms/developer-policies) says apps must not "access or use API Data to create new or derived data or metrics", and we read a yes/no trending result as one.
- **The ratings half can't check "recent".** Google's rating covers all time. So the filter says "Highly rated by many people".
- **We can't rank or pre-calculate by rating,** because Google bans storing ratings.
- **Ratings from Google's Places API and Apple Maps can't be used together.** [Terms 15.2](https://cloud.google.com/maps-platform/terms/maps-service-terms): not "in conjunction with a non-Google map". Without any map they are allowed (15.1).

The owner asked for both halves of trending, and for a map on the top 3 screen. Dropping either is his decision. **It must be made before slice 4 starts, and nothing earlier waits for it.**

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
| No internet during a search | "You're offline", with a retry button. What they typed is kept | Retry. `create_plan` is safe to repeat |
| The iPhone can't reach the Mac | "Can't reach AHA" | Same Wi-Fi, current address, local network permission |
| Nothing matches | "No places match", and an offer to change the filters | Change the category or budget |
| A travel time is missing | That place is left out | The import stops before this can happen |
| A friend answers as the wrong person | The organizer sees "answer changed" | The organizer undoes it, or the friend answers again |
| Plan becomes final while a friend's page is open | "Responses are closed" | The page reloads |
| Google fails or hits its limit | "Rating unavailable", never 0 stars | Works again later; the fair order is unaffected |
| Map doesn't load | A blank map; the list still works | Nothing to do |
| Expo Go moves to a newer SDK | The project won't open on the iPhone | Upgrade, or install with Xcode |

## What was tested, and what wasn't

**Tested:** 56 checks over HTTP against Supabase's Postgres 17.6 image and PostgREST 16.2, with the first 20 places and real travel times: ranking, budget, errors, one organizer blocked from another's plan, the friend link, recalculation, closing, expiry, deletion and rate limits. The test containers have been removed.

**Not tested:** anything on a phone, hosted Supabase, the Edge Functions, Cloudflare, or whether the travel times are right on real roads. After slice 1, compare 10 trips the owner knows with the saved times. This matters: city trips are probably short by more than country trips, which could favour city places.
