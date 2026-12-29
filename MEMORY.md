# Project memory: AHA

The shared task board. The Orchestrator updates it at every handoff. After a crash or restart, read this first, then run `git worktree list`.

## Now
*Updated 2026-12-30.*

- **Live:** the version with a typed price, 1 to 3 stops, up to 5 outings, Directions and Send to chat. It is on `main`, uses the online database, and runs on Hurveen's iPhone. There are 97 places
- **Finished on 2026-12-30:** slice 2 (accounts and saved plans), the look "The barkada", route lines, area search with well-known places, "Anything", the logo and the opening. The rules are in `design/DESIGN_SYSTEM.md`
- **Checked:** 15 of the 17 checks passed with the local backend. S2.7 (too many wrong codes) and S2.13 (request limit) can only be finished online. The security retest found no leak, and its two findings are fixed
- **Online:** the search side only. **Saved plans and sign-ups are not online.** What must be true first is in `ARCHITECTURE.md`, "Going online"
- **Next action:** the new category icons (AHA-127), then sharing AHA with friends for free (AHA-128) and slice 3
- **Blocked by:** nothing
- **Sharing with friends:** AHA is published to the Expo organization `aha-development`, for Expo Go (AHA-128). Only members can open it there, so a friend needs an Expo account and the Viewer role. To publish: in `apps/mobile`, with the online `EXPO_PUBLIC_` values set, run `npx expo export --platform ios`, check that `dist` holds no local address or secret key, then `npx eas-cli update --branch preview --environment preview --platform ios --skip-bundler`. Publishing puts it on friends' phones, so ask Hurveen first
- **Newest plan:** Jira project AHA. The task board below covers slice 1 and is history

## Two computers
Agents on Hurveen's Mac build AHA. A Windows laptop may work at the same time. They share work only through GitHub.

| | Mac | Laptop |
|---|---|---|
| Branches | Every branch not listed for the laptop | `laptop/...` only |
| Merging into `main`, `dev` or `build/s2` | Yes, after the checks pass | No. It opens a pull request into `dev` |
| Online database and Supabase commands | Yes | No |

- Before starting, run `git fetch` and look at the open pull requests. If one changes the same files, pick something else.
- Open a draft pull request early that says what you are working on.
- Push when you stop. The other computer can't see work that isn't pushed.

**Known small issues in 1B, for later**
- With very large text, the typed price can hide under the header, and stop numbers become tall ovals.
- On the small map, a pin shared by several outings can cover another pin's numbers.
- The town is cut short on some rows, and one person alone still sees "each".
- With 10 people, the bigger map shows only the longest time.
- Not tested yet: iPhone SE size, VoiceOver, airplane mode, and exactly 2 people.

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
| S1 | Slice 1: top 3. Split into the tasks below | Backend, Mobile | - | done | 1 |
| S2 | Slice 2: accounts and saved plans. Split into the tasks below | Backend, Mobile | `build/s2` | done | 1 |
| S3 | Slice 3: friend link and response page. Tasks in `docs/slice-3-plan.md`. Done: F1 (contract), F3 (database 1, not online). Next in the database: F6 | Backend, Web | - | doing | 0 |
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
Asked for by Hurveen on 2026-12-27. It changes the finished slice 1, so `dev` keeps slice 1 working until 1B passes. **All 1B work merges into the branch `build/1b`, and `build/1b` merges into `dev` at the end.**

**What he asked for:** type any price instead of choosing a limit, and choose several things to do, because a group may go to a mall and then a cafe.

**Rules** (checks S1B.1 to S1B.15 in `PRD.md`)
1. A plan has 1 to 3 stops, each a different category, visited in the order they were picked. Malls are a category.
2. The answer is up to 5 outings, with one place per stop. No two outings start at the same place. If fewer are possible, show fewer.
3. Fair: each person's travel is the trip to the first stop plus the travel between stops. Shortest longest travel first, then the lower total, then the place ids in stop order. An outing moves below the others when its total for everyone is more than double the lowest possible total **and** at least 30 minutes more per person on average. It is moved down, never removed. The trip home isn't counted, and the app says so with 2 or 3 stops.
4. One stop with no price starts with exactly slice 1's 3 places and order, then up to 2 more.
5. The price is optional: whole pesos, ₱0 to ₱99,999, per person, for the **whole outing**, not for each stop (confirmed by Hurveen). It fits when the total is the same or lower. Empty means any price, 0 means free only. It never changes the order.
6. Each place has one price: what a normal visit costs. For a range, use the top. Free is 0. Unknown is `null`, never 0. Malls are 0. The app shows this number, not `price_level`.
7. With a price, a place with an unknown price is left out and counted once. Without a price it can appear, and the outing says a price is unknown.
8. If a stop has no match, there is no outing. The app never drops a stop by itself. When a price blocked everything, the backend also returns the cheapest known total.
9. Ferries between stops are marked on that part, and never hidden or moved down for it.

| ID | Task | Agent | Branch | State | Tries |
|---|---|---|---|---|---|
| C1 | Rules, checks and the task split | Manager | `build/1b` | done | 1 |
| C2 | Database, API and travel between places | Architect | `build/1b` | done | 1 |
| C3 | Choose and results screens | UI/UX designer | `build/1b` | done | 1 |
| C4 | Malls, and a price number for each place | Place data | `data/1b-malls-prices` | done | 1 |

### Building 1B
**Heavy jobs:** the full Jest run, `npm ci`, the simulator, OSRM, Docker and the local Supabase. Only **one heavy job at a time** on this Mac. The Orchestrator gives out the turn. Up to 4 agents may write code at once.
- While building, run only the test files you touch, from `apps/mobile`: `nice npx jest --maxWorkers=2 <file>`. Do one full run at the end.
- The commit hook runs the full checks, so **each commit is a heavy job too**. Make few commits, and ask for the turn first.
- "Heavy: yes" below means the task needs a long turn. Every other task needs only a short turn, for its final run and commit.

| Wave | ID | Task | Agent | Branch | Depends on | Checks | Heavy | State | Tries |
|---|---|---|---|---|---|---|---|---|---|
| 1 | D1 | Database: price and mall columns, travel between places, ranking outings, input errors, and tests with made-up data. Also close public reading of `places` and `travel_times` | Backend | `build/1b-database` | C2 | S1B.1 to S1B.7, S1B.9 to S1B.11 | yes | done | 1 |
| 1 | D2 | Data tools: travel between places, and a seed with malls, prices and those times | Data tools | `build/1b-data` | C2, C4 | S1B.7, S1B.11 | yes | done | 1 |
| 1 | E1 | App base: stops and typed price in the plan, the new API call, price words, malls, made-up answers, and empty `OutingEvidence` and `OutingMap` with their final props | Mobile 1 | `build/1b-app-base` | C2, C3 | S1B.3, S1B.4, S1B.6, S1B.13 | no | done | 1 |
| 2 | E2 | Choose screen: numbered stops and the price field | Mobile 2 | `build/1b-choose` | E1 | S1B.3 to S1B.6, S1.8 | no | done | 1 |
| 2 | E3 | Results: outing rows, prices, and the loading, few, none, left out and failed states | Mobile 1 | `build/1b-results` | E1 | S1B.2, S1B.7 to S1B.10, S1B.13, S1.4, S1.5, S1.7, S1.9 | no | done | 1 |
| 2 | E4 | Evidence for the chosen outing | Mobile 3 | `build/1b-evidence` | E1 | S1B.11, S1B.12, S1.3 | no | done | 1 |
| 2 | E5 | Map with several numbered stops | Mobile 4 | `build/1b-map` | E1 | S1B.12, S1.6 | no | done | 1 |
| 3 | K1 | Clean up: remove the old one-category code and types, and update `README.md` and `CLAUDE.md` | Mobile | `build/1b-cleanup` | D1, D2, E2 to E5 | all tests pass | no | done | 1 |
| 3 | V1 | Load the real data, then compare at least 100 searches with a separate calculation, and measure the slowest search | Checker, not D1 or D2 | - | D1, D2 | S1B.1, S1B.2, S1B.5, S1B.9 | yes | done | 1 |
| 4 | T2 | Every S1 and S1B check in the iPhone simulator, with the real backend | Checker, not a builder | - | K1, V1 | S1.1 to S1.9, S1B.1 to S1B.15 | yes | done | 1 |
| 4 | R3 | Independent review: code, security, privacy | Reviewer, not a builder | - | K1 | - | no | done | 1 |
| 5 | R4 | Fix what V1, T2 and R3 find. Split it by the owned files below if there is a lot | Builders | `build/1b-fixes` | T2, R3 | the failed checks | - | done | 1 |

D1 and D2 take turns: D1 first, while D2 writes code. Wave 2 only needs E1, so E2 and E3 can start beside them. Start E4 and E5 when D1 or D2 finishes. V1 runs before T2, never beside it.

**Files each task owns**

| ID | Owns |
|---|---|
| D1 | One new file in `supabase/migrations/`, and `supabase/tests/`. Never edit the old migration |
| D2 | `data/`, `tools/`, `supabase/seed.sql` |
| E1 | In `apps/mobile/src/`: `api.ts`, `plan.tsx`, `theme.ts`, `components/`, `fixtures/`, `layout.test.tsx` and the tests beside them, and a new `outing.ts` that matches people to trips. Also `packages/api/index.ts`, after C2. The empty `features/evidence/OutingEvidence.tsx` passes to E4, and `features/map/OutingMap.tsx` to E5. In `features/choose/ChoiceList.tsx`, only the description for malls, before E2 starts, and only if the types need it |
| E2 | `features/choose/`, `app/choose.tsx` |
| E3 | `features/results/`, `app/results.tsx` |
| E4 | `features/evidence/` |
| E5 | `features/map/` |
| K1 | Any app file and `packages/api/`, because E1 to E5 are finished. Also `README.md`, `CLAUDE.md` |

**Notes for the builders**
- **Add first, remove last.** The commit hook runs every test, so E1 adds the new types, plan fields and API call beside the old ones. K1 removes the old ones. Otherwise nobody can commit until everyone has finished.
- C2 kept the old types and added `StopCategory` and the outing types beside them, so its branch can merge at any time.
- Once the data has malls, `list_categories` returns them, and the old choose screen has no label for them. So malls stay in `build/1b` until E2 is merged.
- C4's new places fail `npm test` until D2 has updated the tools, the travel times and the seed. So D2 continues on C4's branch, and they are committed and merged together.
- D1 and D2 agree through the table and column names in `ARCHITECTURE.md`. The database check on GitHub needs both, so merge D1 first, then D2.
- D1: picking the nearest second stop and then checking the price is wrong. A farther, cheaper cafe may be the one that fits. The table in `PRD.md` tests this.
- D1: people's trips and the travel between stops are separate in the answer. Never return the travel between stops as someone's own trip.
- D2: every place needs a time to every place in another category, in both directions. Stop with an error if one is missing.
- K1, from the review of E1 and E2: show the "is low" price line only after typing stops, clear "₱99,999 is the most" when typing ends, delete the second `matchPeople` in `features/results/words.ts`, and fold `ApiFailure` into `OutingFailure`.
- K1, from the review of E3 and E4: keep `usePhoneLayout` and `TripTime` in `features/results/`, because the evidence uses them. Export the 15-minute limit from `outing.ts` and remove its copy in `features/evidence/words.ts`.
- K1, from the review of D1, D2 and E5: with `suggest_places`, also remove its cases in `access_test.sql` and the whole `suggest_places_test.sql`. In `labels.ts`, let `personLabels` take what `OutingMap` has, so the stand-in category in `areaLabels.ts` goes. Remove `TripMap` and `spread.ts`. Stop `make-seed.ts` at a price above 99,999, like the database.
- E1: read the price as text, then turn it into a number once, in `plan.tsx`. "350.50" must never become 35050.
- E2 to E5 build against `fixtures/` and don't wait for the database.
- More prices are the most useful extra work: 13 of the first 47 places have none, and 5 of them are games.

**Later slices**
- **Slice 3:** friends answer for each stop. Outings are listed A to Z by their first place, without any travel times. The start time is for the first stop, and is first asked for when sharing.
- **Slice 4:** every stop must be trending, so the free lookups run out sooner.
- The slice 3 types are written when it starts. The old guesses are removed.

## Slice 2: accounts and saved plans
Hurveen approved it on 2026-12-27. Slice 2 is built and tested on the local Supabase. **Its saved plans go online only after N13 to N15 pass.** 1B's search database goes online first, in his Supabase project. All slice 2 work merges into **`build/s2`**, which has all of 1B. When `build/1b` changes, merge it into `build/s2`. 1B reaches `dev` first, then slice 2.

**Rules** (checks S2.1 to S2.17 in `PRD.md`)
1. **Login:** email and an 8-digit code, only when saving a plan or opening saved plans. A new email makes an account by itself. A code works once, for 10 minutes. A new one can be asked for after 60 seconds.
2. **Wrong and expired codes get the same message,** because the login service gives the same answer for both. The app never says whether an email already has an account.
3. **Nothing is lost while logging in.** iOS may close the app while someone reads the email. So the unsaved plan is kept on the phone from the moment login starts. It is removed when the plan is saved, at logout, or after 1 day.
4. **Saving asks for** a title (filled in from the stops, such as "Mall, then cafe") and the organizer's real name instead of "You". Names must differ, ignoring capitals and outer spaces. 1 to 10 people.
5. **Saving twice gives one plan.** The app makes the plan's id before the first try and uses it for every retry. If the form changes afterwards, it is a new plan with a new id.
6. **Suggestions are calculated each time a plan is opened, not stored.** We store the people, stops, price and declined places. The answer stays the same until our place data changes. A closed place then leaves by itself.
7. **"See more"** declines the first place of every shown outing. The organizer can also decline any single place. Up to 5 outings are shown again, or fewer.
8. **The far-friend rule is recalculated after every decline.** The lowest total comes from the outings still possible, not only the shown ones, because the group can only compare with what it can still choose. So a moved-down outing can move back up. If two outings are both far for most, a decline can also clear only one of them, and the other then drops below it (N7 needs a test for it).
9. **If nothing would be left, nothing changes,** and the app says there are no more.
10. **"Start again from the fairest"** clears the declined places. Without it, "See more" is a trap: people can't return to the better outings.
11. **Finalizing** picks one whole outing. The app sends every place in it, so nobody can finalize something they didn't see. The organizer can undo it.
12. **A final outing stays, even if a place closes later.** The app then says "This place may have closed".
13. **A saved plan can't be edited yet.** "Change people or stops" copies it into the form, and saving makes a new plan.
14. **Plans are deleted 30 days after their last change.** The plan shows that date. From that moment nobody can open it, and the daily job removes it. Opening a plan doesn't count as a change.
15. **Deleting the account** removes the login, plans, names and areas at once. Apple requires this inside the app (5.1.1(v), https://developer.apple.com/app-store/review/guidelines/).
16. **An email that never entered its code** is deleted after 1 day.

### Slice 2 tasks
The limits under "Building 1B" still apply: at most 4 agents, one heavy job at a time, one local Supabase. When both want the turn, **1B's last checks go first**, except for N2, which others wait for. **D1 and K1 are done**, so nothing waits for 1B's builders anymore.

| Wave | ID | Task | Agent | Branch | Depends on | Checks | Heavy | State | Tries |
|---|---|---|---|---|---|---|---|---|---|
| 1 | N0 | API types, tables and errors for saved plans | Architect | `docs/s2-architecture` | - | - | no | done | 1 |
| 1 | N1 | Screens: email, code, save, saved plans, one saved plan, account | UI/UX designer | `design/s2` | - | - | no | done | 1 |
| 1 | N2 | Login setup: add `expo-secure-store`, turn on the local mail catcher, 8-digit code emails without a link, 10-minute codes | DevOps | `build/s2-login-setup` | - | S2.6, S2.7 | yes | done | 1 |
| 1 | N3 | Request limits, and the daily job that deletes old IP addresses and unfinished accounts | Backend | `build/s2-limits` | - | S2.13, S2.15 | yes | done | 1 |
| 2 | N4 | Plan tables closed to everyone, the shared owner check and lock, listing and deleting plans, deleting accounts, and the 30-day job | Backend | `build/s2-plans` | N0, N3 | S2.1, S2.2, S2.12, S2.14 | yes | done | 1 |
| 2 | N5 | Login in the app: one shared connection, a safely stored login, code errors, logout | Mobile A | `build/s2-session` | N2 | S2.1, S2.6 to S2.8 | no | done | 1 |
| 3 | N6 | Email, code and account screens | Mobile A | `build/s2-account` | N1, N5 | S2.6 to S2.8, S2.14 | no | done | 1 |
| 3 | N7 | Plan functions: save, open, decline, start again, finalize and undo | Backend | `build/s2-plan-functions` | N4 | S2.2 to S2.5, S2.9 to S2.11, S2.17 | yes | done | 1 |
| 4 | N8 | App base for saved plans: API calls, unsaved plan kept on the phone, login around the whole app, made-up plans for tests | Mobile A | `build/s2-app-base` | N0, N5 | S2.8, S2.9 | no | done | 1 |
| 5 | N9 | Home entry and the list of saved plans | Mobile B | `build/s2-list` | N1, N8 | S2.1, S2.3, S2.12 | no | done | 1 |
| 5 | N10 | "Save this plan" on the results, and the save screen | Mobile C | `build/s2-save` | N1, N6, N8 | S2.3, S2.8 to S2.10 | no | done | 1 |
| 5 | N11 | One saved plan: see more, decline, start again, finalize, copy, delete | Mobile D | `build/s2-plan` | N1, N8 | S2.3 to S2.5, S2.11, S2.12, S2.16, S2.17 | no | done | 1 |
| 5 | N12 | Attack test over HTTP: two real local accounts and a signed-out caller try every table and function with each other's ids | Checker, not N3, N4 or N7 | - | N2, N7 | S2.1, S2.2, S2.6, S2.7, S2.9, S2.13, S2.14 | yes | done | 1 |
| 5 | N13 | **Independent security review, database:** permissions, functions, limits, deletion | Security reviewer, not a builder | - | N7 | - | no | done | 1 |
| 6 | N14 | **Independent security review, app:** stored login and names, logs, shared phone, and what each screen sends | Security reviewer, not a builder | - | N9, N10, N11 | - | no | done | 1 |
| 6 | N15 | Every S2 check in the simulator, and the S1 and S1B checks again without an account | Checker, not a builder | - | N9 to N12, V1, T2 | S2.1 to S2.17 | yes | done | 1 |
| 7 | N16 | Fix what N12 to N15 find, split by the owned files | Builders | `build/s2-fixes` | N12 to N15 | the failed checks | - | done | 1 |

**Order:** N1, N2 and N3 start first and don't wait for each other. N4 needs N0 and N3. N15 waits for 1B's simulator test (T2), because a 1B bug would look like a slice 2 bug.

**Files each task owns**
| ID | Owns |
|---|---|
| N0 | `ARCHITECTURE.md`, `packages/api/index.ts` |
| N1 | `design/` |
| N2 | `apps/mobile/package.json`, `apps/mobile/app.json`, `package-lock.json`, `supabase/config.toml`, `supabase/templates/` |
| N3 | `supabase/migrations/20261229100000_request_limits.sql`, `supabase/tests/request_limits_test.sql` |
| N4 | `supabase/migrations/20261229110000_plans.sql`, `supabase/tests/plans_test.sql` |
| N7 | `supabase/migrations/20261229120000_plan_functions.sql`, `supabase/tests/plan_functions_test.sql` |
| N5 | In `apps/mobile/src/`: new `client.ts` and `session.tsx`, with their tests |
| N6 | `src/features/account/`, `src/app/sign-in.tsx`, `src/app/account.tsx` |
| N8 | `src/api.ts`, `src/plan.tsx`, `src/app/_layout.tsx`, `src/layout.test.tsx`, `src/fixtures/`, `src/components/`. New: `src/savedPlans.ts`, `src/unsavedPlan.ts` |
| N9 | `src/features/plans/`, `src/app/plans.tsx`, `src/app/index.tsx`, `src/__tests__/home-screen.test.tsx` |
| N10 | `src/features/save/`, `src/app/save.tsx`, `src/features/results/`, `src/app/results.tsx` |
| N11 | `src/features/saved-plan/`, `src/app/plan/[id].tsx` |

**Notes for the builders**
- **Types, functions, errors and the holes already checked** are in `ARCHITECTURE.md`, "Slice 2: accounts and saved plans". Read it first. A draft of N4's and N7's SQL was tried there, but it isn't reviewed code: write the tests first.
- **N2:** new and returning people get different emails, "Confirm sign up" and "Magic link". **Both** templates need `{{ .Token }}` and no link (https://supabase.com/docs/guides/auth/auth-email-passwordless).
- **N2, the package:** `expo-secure-store` is included in Expo Go and keeps the login encrypted (https://docs.expo.dev/versions/latest/sdk/securestore/). Supabase's example uses AsyncStorage, which is not encrypted. The package guard will ask for approval.
- **N5:** some older iPhones refused values over about 2,048 bytes, and a login can be longer. Test with a real one. The stored login can survive deleting the app, so handle one whose account is gone.
- **N5:** refresh the login only while the app is open, and sign out only on this phone (`scope: 'local'`), which also works offline.
- **N5:** until N8 switches `api.ts` to `client.ts`, there are two connections. That is planned and short.
- **N3:** the limit is 300 changes per address in 5 minutes. V1, N12 and N15 can hit it, so they must pause instead of raising it.
- **N3 and N13:** the sample check trusts the first address in `X-Forwarded-For`, which a caller may be able to fake. Test it locally, and again before going online.
- **N3 doesn't cover login requests.** Supabase Auth has its own limits: 30 code requests and 30 code checks per address in 5 minutes.
- **N4:** no plan table gets a policy or a grant. Everything goes through functions, also the list and deleting. Test that the owner can't read the tables directly either.
- **N4:** also writes `private.my_id()` and the function that finds and locks a plan. N7 uses both. Extend N3's `private.delete_old_data()` with `create or replace` for the 30-day job, and keep what N3 put in it.
- **N4:** after an account is deleted, its old key can still work for up to an hour. Every function must then answer `signed_out`, not a server error. Check first that `delete_account` may remove rows from `auth.users` on the local Supabase: the draft was tried only with a simple stand-in.
- **N7:** use `private.rank_outings(areas, categories, pesos, 5, declined)` and `private.explain_outings(categories, pesos, declined)`. Never run `check_outing_input` on a saved plan, because an area may have been switched off since.
- **N7:** lock the plan while changing it, so two quick taps can't mix. Declining the same place twice changes nothing. Test it with two real connections, not only one.
- **N8:** names repeat when they are the same after `normalize('NFKC')`, trimming and lowercase. The database compares the same way. Count characters with `[...name].length`, because the database counts an emoji as one.
- **N8:** every 401 means "log in again". Keep the unsaved plan then.
- **N8:** after logout, clear the plan, the list and the unsaved plan. Someone else may use the phone next.
- Never write an email, code, name, area or login key to a log. The login service itself does write email addresses to its own logs. We can't stop that, so `PRIVACY.md` says it.

**Left out on purpose**
| Left out | Why |
|---|---|
| Start date and time | Only the friend link needs it. It comes with slice 3, with its date picker |
| Editing a saved plan | In slice 3, answers belong to people and places, so editing needs its own rules. Copying is enough now |
| Renaming a plan | Copy or delete it |
| Google or Apple login, passwords, changing the email | One way in is enough until people ask |
| Plans you can open offline | They need the ranking, which runs in the database |

**Going online**
- The search database: run `supabase db push` only from a branch without slice 2's migrations, because it sends every migration in the folder. Turn off new sign-ups in the online project until slice 2 is there, because anyone with the public key could otherwise make accounts.
- Saved plans: only after N13 to N15. Also see "Waiting for Hurveen", the address check in N3, and the online email template, which hasn't been tried.

**Keep in mind** (from the slice 1 review)
- On the Mac, Docker opens the API (55321) and the database (55322) to everyone on the same Wi-Fi. Only run it on a trusted home network, and stop it afterwards.

## Waiting for Hurveen
Nothing in slices 1 and 2 waits for these while they run on the Mac.

| Needed before | Question | Recommendation |
|---|---|---|
| Trying slice 1 on his iPhone | Sign in to a free Expo account on the Mac and in Expo Go | Do it when he is back. The simulator is enough until then |
| Anyone else logs in | An email service. Supabase's own sends 2 emails an hour, on every plan (https://supabase.com/docs/guides/auth/rate-limits) | Yes. Compare free plans when the backend goes online |
| Real people save plans | A lawyer reads `PRIVACY.md`. It now covers email addresses too | Yes |
| Any time | Saved plans disappear 30 days after their last change. Is that right? | Yes. It keeps friends' areas for a short time, and the app shows the date. Used until he answers |
| Slice 3 with real friends | A lawyer reviews `PRIVACY.md`, and a paid Supabase plan at $25 a month | Yes to both. Building doesn't wait |
| Slice 4 | A Google billing account, with a hard limit on lookups | Yes, if he still wants ratings |
| Slice 4 | Keep the map while trending is on: Google Maps (needs the billing account), or hide Apple's map | Google Maps |
| Slice 4 | "Recent with many views": a person checks videos by hand, or videos are only shown | Check by hand, because he asked for it |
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
| 2026-12-27 | Keep empty-road times and say that daytime trips in Metro Cebu often take about twice as long. No traffic factor yet | A check against other sources found our times too short, but not everywhere: country roads were about right. A made-up factor would be a guess | The minutes shown stay low until about 10 real trips are measured |
| 2026-12-27 | An outing that more than doubles the group's lowest total, and adds 30 minutes or more per person, moves down the list | Hurveen's choice. Before, 3 friends in the city and 1 in Bantayan were all sent over 3 hours away, to save the Bantayan friend 36 minutes | The far friend usually travels about 12 minutes longer, and 84 in the worst case found. The two limits are judgement, not proven |
| 2026-12-27 | Show up to 5 results instead of 3, from 1B on | Hurveen's choice, after using slice 1 on his iPhone. More to choose from | Places 4 and 5 are less fair, and the list leaves less room for the map |
| 2026-12-27 | The typed price is per person for the whole outing, not for each stop | Hurveen's choice. People know what they can spend that day | Can't give one stop its own limit |
| 2026-12-27 | Until Hurveen chooses, slice 4 plans on Apple Maps, with the map hidden while the trending filter is on | It costs nothing, and Google bans its ratings beside another map | The map disappears when he filters by trending |
| 2026-12-28 | 1B's search database goes online in Hurveen's Supabase project `AHA` (Singapore, free plan) once 1B's tests pass, and the iPhone's app then uses it. The local database stays for tests. Saved plans go online later, after slice 2's security checks | Hurveen created the project and said yes. Areas, places and travel times hold no personal data | Anyone with the public key can search, with no request limit until N3. The free plan pauses after a week without use |
| 2026-12-27 | Saved plans store the choices and declined places, not the suggested outings | One table less, and closed places leave by themselves | A plan can change after we update place data |
| 2026-12-27 | After a decline, the far-friend rule compares with the outings still possible | The group can only choose from those | An outing can jump up the list after a decline |
| 2026-12-27 | "Start again from the fairest" and "undo final" are in slice 2 | People can't otherwise return to better outings, and they change their minds | Two more actions to build |
| 2026-12-27 | The start time moves to slice 3 | Only the friend link needs it | Plans are deleted 30 days after the last change, even if the hangout is later |
| 2026-12-27 | An unsaved plan is kept on the phone during login, for at most 1 day. Replaces "Unsaved plans are lost when the app closes" for this case | iOS may close the app while someone reads the email with the code | Names stay on the phone a little longer |
| 2026-12-27 | The login is kept in the iPhone's encrypted storage | It opens people's names and areas | One new package |
| 2026-12-28 | The app reaches saved plans only through functions, also for the list and for deleting. No plan table is open, not even to its owner | One way in is easier to check, and a deleted account gets a clear answer everywhere | Two more small functions |
| 2026-12-28 | A plan can't be opened from the exact moment its 30 days end. The daily job only cleans up | The date the app shows is then always true, even when the job is late | A plan open on the phone at that moment is gone at the next tap |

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
