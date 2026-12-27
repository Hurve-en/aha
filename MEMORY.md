# Project memory: AHA

The shared task board. The Orchestrator updates it at every handoff. After a crash or restart, read this first, then run `git worktree list`.

## Now
- **Current phase:** building slice 1
- **Last thing that ran:** 47 places and 8,695 travel times merged (B5). Before that, 128 searches over HTTP matched a separate calculation with the first 20 places
- **Next action:** finish T1 (simulator) and R1 (code and privacy review), fix what they find, then prepare the iPhone
- **Blocked by:** nothing in slice 1. Gmail tools don't load in the Claude session, so Hurveen reviews on private pages until they do

## Task board
States: todo, doing, checking, done, blocked. A task stops after 3 failed tries.

| ID | Task | Agent | Branch | State | Tries |
|---|---|---|---|---|---|
| P1 | PRD, roadmap and privacy notice | Product | `docs/product` | done | 1 |
| P2 | Architecture, API, database design, travel times, project rules | Architect | `docs/architecture` | done | 1 |
| P3 | First 20 Cebu places, one on an island | Place data | `data/first-places` | done | 1 |
| P4 | Design plan, then references | UI/UX designer | `design/references` | done | 1 |
| P6 | Design system and slice 1 screens | UI/UX designer | `design/system` | done | 1 |
| P5 | Check all planning results against each other | Manager | `docs/planning` | done | 1 |
| P7 | Grow the places to about 45, with a second source for the Suroy.ph-only ones | Place data | `data/more-places` | done | 1 |
| F1 | Foundation: project setup, shared API types, and GitHub Actions running types, lint and tests on every pull request | DevOps | `build/skeleton` | done | 1 |
| S1 | Slice 1: top 3. Split into the tasks below | Backend, Mobile | - | doing | 0 |
| S2 | Slice 2: accounts and saved plans | Backend, Mobile | - | todo | 0 |
| S3 | Slice 3: friend link and response page | Backend, Web | - | todo | 0 |
| S4 | Slice 4: ratings and trending | Backend, Mobile | - | todo | 0 |
| S5 | Slice 5: website | Web | - | todo | 0 |

### Slice 1 tasks
At most 4 agents at a time, including P7 and F1. Tasks in the same wave can run in parallel. A task starts when everything it depends on is merged into `dev`.

| Wave | ID | Task | Agent | Branch | Depends on | PRD checks | State | Tries |
|---|---|---|---|---|---|---|---|---|
| 1 | F1, P7 | F1 is done. See the board above | | | - | - | doing | 1 |
| 2 | B1 | Database: tables, read-only access, `list_categories`, `suggest_places`, input errors, and tests with made-up data | Backend | `build/s1-database` | F1 | S1.1, S1.2, S1.3, S1.4, S1.5, S1.8, S1.9 | done | 1 |
| 2 | B2 | 185 starting areas and the 5 ferry crossings | Backend | `build/s1-areas` | F1 | S1.3 | done | 1 |
| 2 | M1 | App base: theme, shared components, plan state, API calls with errors, sample answers, and an empty `TripMap` | Mobile | `build/s1-app-base` | F1 | S1.9 | done | 1 |
| 3 | B3 | Travel times tool, its tests, and the saved times | Backend | `build/s1-travel-times` | B2 | S1.3 | done | 1 |
| 3 | M2 | Home, friends and areas, area search | Mobile | `build/s1-group` | M1 | S1.2, S1.9 | done | 1 |
| 3 | M3 | Category and price | Mobile | `build/s1-choose` | M1 | S1.5, S1.8 | done | 1 |
| 3 | M4 | Top 3 list, everyone's times, and the loading, few, none, offline and failed states | Mobile | `build/s1-results` | M1 | S1.1 to S1.5, S1.6 (list part), S1.7, S1.8, S1.9 | done | 1 |
| 4 | B5 | Finish the 47 places: add a sourced Sumilon boat crossing, run the travel times again, and extend the OpenStreetMap licence note to names and travel times | Backend | `data/more-places` | P7, B3 | S1.3 | done | 1 |
| 4 | B4 | Seed from the real data | Backend | `build/s1-seed` | B1, B3 | S1.3, S1.8 | done | 1 |
| 4 | M5 | The map: area pins, place pins, chosen place | Mobile | `build/s1-map` | M1 | S1.6 | done | 1 |
| 5 | F2 | GitHub Actions also runs the database tests, and fails if `seed.sql` is out of date | DevOps | `build/s1-ci-database` | B1, B4 | - | done | 1 |
| 5 | T1 | Try every check in the iPhone simulator with the real backend. Failures become new tasks | Checker, not a builder | - | B4, M2, M3, M4, M5 | S1.1 to S1.9 | doing | 1 |
| 5 | R1 | Independent review of all slice 1 code, security and privacy | Reviewer, not a builder | - | B1 to M5 | - | done | 1 |
| 5 | R2 | Fix the review's app findings: "without traffic" in the evidence, check that areas come back in order, honest privacy line, failed link | Mobile | `build/s1-review-fixes` | R1 | S1.7 | done | 1 |

If a place is free early, start M5 or the next task whose dependencies are merged.

**Files each task owns.** Nobody else edits them. After a task is merged, only a new task on this board can change its files.

| ID | Owns |
|---|---|
| F1 | Everything in the root except the documents, `.github/`, `packages/api/`, `apps/mobile/` config files, `tools/package.json`, `tools/tsconfig.json`. The first `src/app/index.tsx` passes to M2 |
| P7 | `data/places.json`, `data/README.md` |
| B1 | `supabase/config.toml`, `supabase/migrations/`, `supabase/tests/` |
| B2 | `data/areas.json`, `data/crossings.json`, `tools/areas.test.ts` |
| B3 | `tools/travel-times.ts`, `tools/travel-times.test.ts`, `data/travel-times.csv` |
| B5 | On P7's branch: `data/`, and `tools/areas.test.ts` for the new crossing only |
| B4 | `tools/make-seed.ts`, `tools/make-seed.test.ts`, `supabase/seed.sql` |
| M1 | In `apps/mobile/src/`: `app/_layout.tsx`, `theme.ts`, `api.ts`, `plan.tsx`, `components/`, `fixtures/`. It also makes the empty `features/map/TripMap.tsx` with its final props, which then passes to M5 |
| M2 | In `apps/mobile/src/`: `app/index.tsx`, `app/group.tsx`, `features/group/`, and F1's sample test of the home screen |
| M3 | In `apps/mobile/src/`: `app/choose.tsx`, `features/choose/` |
| M4 | In `apps/mobile/src/`: `app/results.tsx`, `features/results/` |
| M5 | In `apps/mobile/src/`: `features/map/` |
| F2 | `.github/workflows/` |

**Notes for the builders**
- `packages/api/index.ts` is fixed once F1 lands. To change it, ask the Manager, who changes `ARCHITECTURE.md` first.
- F1 installs every package. A builder who needs another one asks the Orchestrator.
- Mobile builds against `fixtures/` and never waits for Backend. Put screen tests in the task's own feature folder.
- B1: start from the tested prototype SQL, slice 1 parts only, with the category change in `ARCHITECTURE.md`. Leave out `more_count`, rate limits and all plan tables. Made-up test data must include: S1.1's three places, a full tie decided by id, a missing travel time, an inactive place, a category with 2 places, unknown prices, a ferry trip beside a road trip, and 0, 1, 2, 3 and 4 matches.
- B2: the prototype used names as ids. Make the real ids described in `ARCHITECTURE.md`. The test checks that ids and names are unique, every point is inside Cebu, and all 53 cities and towns are covered.
- Adding or removing a place or area fails `npm test` until `node tools/travel-times.ts` is run again. This is on purpose. P7's branch needs it before merging.
- M2: show the city or town beside each area, and search the name, municipality and island. Otherwise "Olango" finds nothing.
- B4: a stopped local database keeps its data, so `supabase start` won't load a new `seed.sql`. Run `supabase db query --local --file supabase/seed.sql`.
- Going online: with CLI 2.117.0, `supabase db push --include-seed` doesn't reload a seed that changed (read in its source, not run). Use `db query --file`.
- F2: `npm test` already fails when `seed.sql` is out of date. F2 only needs the database tests, and loading the seed twice.
- Screens use the icon `wifi-off` for offline and unreachable, and `alert-circle-outline` for other failures.
- Map pins aren't tappable in slice 1. A place is chosen from its row.
- M4: the strip about left-out places uses a text link with a 44-point touch area, not `Button compact`.
- `fixtures/` is for tests only and never ships.
- Two friends may have the same name in slice 1. Slice 2's backend refuses it, so the app must block it by then.
- B3: starts with the places already in `dev`. When P7 is merged, run B3's and B4's tools again as a small new task.
- Only one worktree at a time can run the local Supabase, because they share its ports. B1 has it in wave 2, B4 in wave 4, T1 in wave 5.

## Change 1B: typed price and several stops
Asked for by Hurveen on 2026-12-27. It changes the finished slice 1, so slice 1 stays as it is on `dev` until 1B passes.

**What he asked for:** type any price instead of choosing a limit, and choose several things to do, because a group may go to a mall and then a cafe.

**Starting rules** (the Manager settles the details)
- A plan has 1 to 3 stops, each a different category, in the order they were picked. Malls become a category.
- The answer is up to 3 outings. Each has one place per stop, and no two start at the same place.
- Fair keeps its meaning: the shortest longest travel. For each person that is the trip to the first stop plus the travel between stops. The trip home isn't counted, and the app says so.
- With one stop, the order is exactly the same as in slice 1.
- The price is optional, in whole pesos, per person, for the whole outing. It needs a real price number for each place, because price levels can't answer "₱350".
- A place with no known price is still left out when a price is typed, and counted.

| ID | Task | Agent | Branch | State | Tries |
|---|---|---|---|---|---|
| C1 | Rules, checks and the task split | Manager | `docs/1b-plan` | doing | 1 |
| C2 | Database, API and travel between places | Architect | `docs/1b-architecture` | doing | 1 |
| C3 | Choose and results screens | UI/UX designer | `design/1b` | doing | 1 |
| C4 | Malls, and a price number for each place | Place data | `data/1b-malls-prices` | doing | 1 |

**Before the backend goes online** (from the slice 1 review)
- The public key can read `places` and `travel_times` nested inside each other, so one short request can return many megabytes. Make `suggest_places` and `list_categories` `security definer`, then stop public reading of those two tables.
- Add the OpenStreetMap licence line to `seed.sql`, through `make-seed.ts`.
- On the Mac, Docker opens the API (55321) and the database (55322) to everyone on the same Wi-Fi. Only run it on a trusted home network, and stop it afterwards.

## Waiting for Hurveen
Nothing in slice 1 waits for these.

| Needed before | Question | Recommendation |
|---|---|---|
| Trying slice 1 on his iPhone | Sign in to a free Expo account on the Mac and in Expo Go | Do it when he is back. The simulator is enough until then |
| Slice 3 with real friends | A lawyer reviews `PRIVACY.md`, and a paid Supabase plan at $25 a month | Yes to both. Building doesn't wait |
| Slice 4 | A Google billing account, with a hard limit on lookups | Yes, if he still wants ratings |
| Slice 4 | Keep the map while trending is on: Google Maps (needs the billing account), or hide Apple's map | Google Maps |
| Slice 4 | "Recent with many views": a person checks videos by hand, or videos are only shown | Check by hand, because he asked for it |
| Putting the backend online | Create the online database and run its migrations | Yes, after slice 2 passes on the Mac |
| Release | Apple's $99 a year, publishing, and each `dev` into `main` | Yes, after slice 5 |

## Decisions
| Date | Decision | Why | What we gave up |
|---|---|---|---|
| 2026-12-27 | Fair means the longest trip is the shortest. Ties go to the lower total travel time | "Equal" alone can pick a place that is far for everyone | Friends who live close together may travel more |
| 2026-12-27 | Cover the whole Cebu province, including islands. Mark trips that need a ferry | Hurveen's choice | Ferry waiting time is unreliable, so those times are less exact |
| 2026-12-27 | Travel times come from OSRM, run on the Mac. Calculate area-to-place times once and save them | No cost per search | No live traffic |
| 2026-12-27 | Friends' starting points are chosen from a list of Cebu areas, never exact addresses | Privacy, and it makes saved travel times possible | Less exact than GPS |
| 2026-12-27 | Places start from OpenStreetMap, with prices and gaps researched by us | Free, and may be stored with credit | Manual work to keep prices current |
| 2026-12-27 | Trending means recent with many views, or strong ratings and reviews. YouTube videos are shown beside a place but not scored | YouTube's rules limit combining its data. TikTok's research access isn't open to us | No automatic trending score |
| 2026-12-27 | Google ratings are looked up live for a short list and never stored | Google's rules, and a small free limit | Ratings can't rank every place |
| 2026-12-27 | Only the organizer has an account. Friends respond through an expiring link and see no areas or travel times | Quick to use, and private | Anyone with the link can respond |
| 2026-12-27 | Design: Departure board, with Guest list's answer buttons on the friends' page | Hurveen's choice. It makes fairness the biggest thing on screen | Less photo appeal |
| 2026-12-27 | The top 3 screen has a map with each friend's area and the 3 places. Choosing a place shows every friend's trip time | Hurveen's choice. It is the evidence that a place is fair | More data to load, so the list must work before the map does |
| 2026-12-27 | Only the organizer sees friends on the map, as area pins. The friends' page can show places only | Keeps starting points private | Friends can't check the fairness themselves |
| 2026-12-27 | Build in 5 slices, iPhone first. Replaces "Android first" | Hurveen only has an iPhone, so he can try every slice | Publishing costs $99 a year instead of $25 once. Android users wait |
| 2026-12-27 | Hurveen tries slices in Expo Go on his iPhone | Free, with no paid Apple account | Only libraries that Expo Go includes can be used until we make our own build |
| 2026-12-27 | Sign in only when saving or sharing a plan | People see a top 3 before being asked for anything | Unsaved plans are lost when the app closes |
| 2026-12-27 | Karting, games and karaoke form one category, "Games and activities" | Only one kart track was confirmed, and a category needs 3 places | Less specific choice |
| 2026-12-27 | Games, karting and karaoke are grouped in the database, in one generated column. The data file keeps the precise kind, and the app shows it on each row | Karting stays easy to see, and can become its own choice later | No kart-only filter yet |
| 2026-12-27 | Cafes are their own category, hidden until there are 3. "Food" is now "Restaurants" | Someone who wants a meal shouldn't get a coffee shop | Cafes may stay hidden for a while |
| 2026-12-27 | Price limits are Any, ₱200, ₱500 and ₱1,000. Rows show a price range | They match the price levels, so the limit is a safe promise. We have no exact price as a number | Less exact than "₱112 each" |
| 2026-12-27 | The top 3 screen always says "Longest trip, without traffic", and never "nobody travels more than" | Times are for empty roads, and real trips can take twice as long | The screen sounds less certain |
| 2026-12-27 | Friends answer "Works for me" or "Not this place" per place, and "I can't come" for the plan. All are saved. Their page lists places A to Z and names the organizer | It is the design Hurveen chose, and the fair order would hint at where people live | Friends don't see which place is fairest |
| 2026-12-27 | Moved out of slice 1: rate limits, place details, "map failed" screen, and moving map labels apart | None is needed to show a fair top 3 on the Mac, and the map library can't report failed tiles | Map labels may overlap in crowded areas |
| 2026-12-27 | Slice 1 is done when it passes in the iPhone simulator. Trying it on Hurveen's iPhone and comparing 10 real trips come after | Work continues while he is away | A problem only seen on a real iPhone is found later |
| 2026-12-27 | Tests use made-up places and times | The real list keeps changing, and can't show ties or missing times | A little more test data to write |
| 2026-12-27 | Until Hurveen chooses, slice 4 plans on Apple Maps, with the map hidden while the trending filter is on | It costs nothing, and Google bans its ratings beside another map | The map disappears when he filters by trending |

## How we work
- Branch from `dev` for every task. Checked work merges into `dev`. Pull requests into `main` no longer wait for Hurveen (his decision, 2026-12-27), but only checked and tested work goes there.
- Nobody approves their own work, and two builders never edit the same file.
- The repo is public: no keys, personal details or real friends' data.
- Ask Hurveen before spending money, publishing, deleting data or changing an online database.

## Things to know
- OpenStreetMap returned 1,123 named entries for Cebu on 2026-12-27, but no kart tracks, prices or ratings.
- The local Android emulator stalls while starting (tried 3 times on 2026-12-27). GitHub Actions can run Android emulators, and standard runners are free for public repos.
- 14 of the first 20 places rely only on Suroy.ph. They need a second source before launch (P7).
- A guard hook asks for approval before new packages, `supabase db reset` and `supabase migration up`, even for the local database. The first `supabase start` applies the migrations and seed without asking.
- The Android SDK is in `~/Library/Android/sdk`. `adb` and `emulator` are not on the PATH.
