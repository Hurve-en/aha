# Slice 3 plan: friend link and response page

A plan only. Nothing here is built. Checked against `origin/build/s2` at `5cfa1e1`. Check numbers (S3.1) and answers (Q5) are in `PRD.md`. The questions in this plan are numbered O1, O2 and so on, so they don't mix with those.

**The goal:** the organizer sets a start time and sends a link. Friends open it in a browser, pick their name and answer. The organizer sees the answers.

**The hard rule:** the friend's page never shows areas, travel times (also between stops), ferry marks, the fair order or other people's answers. They must not be in the data sent to the browser either. Hiding them on the page is not enough.

**Before building:**
1. Slice 2 is finished and merged into `dev`. The plan tables and functions are only on `build/s2` today, and slice 2's screen for one saved plan (N11: `features/saved-plan/`, `app/plan/[id].tsx`) doesn't exist there yet.
2. `laptop/website-base` is merged into `dev`. It creates `apps/web`. The page `/privacy` must also exist before F9. If nobody has that task by then, F5 can't pass S5.4.
3. The owner has answered O1 to O8.

## Tasks

**M** is the Mac, **L** is the laptop. The laptop never runs Supabase and opens pull requests into `dev`. Paths starting with `src/` are in `apps/mobile/`. New files are marked *(new)*. New migrations get a timestamp later than `20261229130000`. Never edit an old one.

| ID | On | What it does | Owns | Needs | Checks |
|---|---|---|---|---|---|
| F1 | M | **Contract.** Tables, types, errors and page rules for slice 3. Also puts the owner's answers into the other documents | First commit: `ARCHITECTURE.md`. Second: `packages/api/index.ts`, and `src/fixtures/index.ts` so the types still pass. Third: `PRD.md`, `PRIVACY.md`, `ROADMAP.md` | O1 to O8 | All |
| F2 | L | **Screens.** Friend page: pick a name, answer, can't come, closed, expired, offline, delete my data. App: start time, share, answers | `design/screens-s3.html` *(new)*, `design/DESIGN_SYSTEM.md` | O1 to O8 | All |
| F3 | M | **Database 1.** Start time, link, attendance and answer tables. `create_share_link`, `set_attendance`, and answers in `get_plan` | `supabase/migrations/<time>_share_links.sql` *(new)*, `supabase/tests/share_links_test.sql` *(new)*, `supabase/tests/plans_test.sql`, `supabase/tests/plan_functions_test.sql` | F1 | S3.2, S3.4, S3.5 |
| F4 | M | **App base.** API calls, error texts, made-up plans, the date picker package, and empty `SharePlan` and `FriendAnswers` with their final props | `src/api.ts`, `src/savedPlans.ts`, `src/fixtures/index.ts`, their tests, `src/features/share/SharePlan.tsx` *(new)*, `src/features/answers/FriendAnswers.tsx` *(new)*, `apps/mobile/package.json`, `package-lock.json` | F1, O1 | S3.4 |
| F5 | L | **Friend page**, built with made-up answers | `apps/web/src/pages/r/index.astro` *(new)*, `apps/web/src/friend/` *(new)*, `apps/web/public/_headers`, `apps/web/package.json` (only a `test` script) | F1, F2, `website-base` | S3.1, S3.3, S3.4, S5.4 |
| F6 | M | **Database 2.** `get_shared_plan`, `respond`, `delete_friend_data` | `supabase/migrations/<time>_friend_link.sql` *(new)*, `supabase/tests/friend_link_test.sql` *(new)*, `supabase/tests/access_test.sql` | F3 | S3.1 to S3.5 |
| F7 | M | **Share.** Start time, then the phone's share sheet. New link | `src/features/share/`, after F4 | F2, F4 | S3.4 |
| F8 | M | **Answers.** Who said what, "no response", "answer changed", undo "I can't come". Puts F7's part on the saved plan's screen | `src/features/answers/`, after F4. `src/features/saved-plan/`, `src/app/plan/[id].tsx` (both from N11) | F2, F4 | S3.2, S3.3, S3.5 |
| F9 | M | **Attack and full test** with the real local backend, the app and the page. Changes no files | None | F5 to F8 | S3.1 to S3.5 |
| F10 | M | **Independent review:** security, privacy, code. Not by a builder. Changes no files | None | F5 to F8 | All |
| F11 | M, L | **Fixes**, given to the task's owner of each file. L fixes only `apps/web` | The files of F3 to F8 | F9, F10 | The failed checks |

### Done when (yes or no)

| ID | Done when |
|---|---|
| F1 | `ARCHITECTURE.md` changed in its own commit, before the types. Every row in "What the contract must settle" has an answer. `npm run typecheck` passes |
| F2 | Every state named in F2 is drawn at 375 and 390 wide. Nothing forbidden is on a friend's screen. The owner said yes |
| F3 | Tests T1 to T8 pass, and all older database tests pass |
| F4 | Every new error code has a text and a test. The app still opens in Expo Go |
| F5 | Tests T20 to T26 pass. The page works at 375 wide and with only a keyboard. It asks no company for anything except AHA's own backend |
| F6 | Tests T9 to T19 pass. `access_test.sql` lists exactly five functions for `anon`: the two it has now, and these three |
| F7 | A plan can't be shared without a future start time. Closing the share sheet changes nothing |
| F8 | Each friend shows as answered, "no response" or can't come. Undo works. Travel times still belong to the right person after someone drops out |
| F9 | T27 to T30 pass, and S3.1 to S3.5 pass in a phone browser and the simulator |
| F10 | No open finding that breaks a check or the hard rule |
| F11 | Every failed check passes again, tested by someone else |

## Waves

| Wave | Mac | Laptop |
|---|---|---|
| 1 | F1 | F2 |
| 2 | F3 and F4 together | F5 |
| 3 | F6, F7 and F8 together | F5 continues if needed |
| 4 | F9 and F10 together | |
| 5 | F11 | F11, only `apps/web` |

- No two tasks in one wave own the same file. F4 makes the two empty files, and F7 and F8 take them over in the next wave.
- Only one task at a time runs the local Supabase, so F3 comes before F6.
- F5 imports the types from `@aha/api` and never writes its own copy. Its tests run with `node --test`, as in `tools/`, so it needs no new package.
- F4 takes over `src/fixtures/index.ts` from F1, one wave later.
- F2 and F5 are on the laptop because they need no database. Everything with Supabase is on the Mac.

## What the contract must settle (F1)

The five slice 3 functions, the two tables and the errors `invalid_answer`, `link_expired`, `responses_closed` and `start_time_required` are already named in `ARCHITECTURE.md`. These parts are missing there. The right column is a proposal for F1.

| Missing | Proposal |
|---|---|
| Where the start time is kept | `plans.starts_at`, empty until sharing |
| Where "I can't come" is kept | `travellers.cannot_come` |
| How "answer changed" is known | `travellers.answer_changed`, set when a saved answer is changed or cleared, not by the first answer |
| An id for each friend | `travellers.id`, a random UUID. `position` stays the key |
| Order of saved plans | `plans.changed_at`. Today `list_plans` sorts by `deletes_at`, which stops meaning "last changed" when it follows the start time |
| A plan with no friend | New error `friend_required`, because Q11 needs at least 1 friend |
| The organizer in the friend's functions | Never in the list. `respond` and `delete_friend_data` refuse the organizer's id with `invalid_answer` |
| Who `names`, `origins` and `trips` cover | Only people who are coming, so they still match by position. A new `people` list has everyone, with their answers |
| What `respond` returns | The new `SharedPlan`, so the page updates at once |
| A place that left the list while the page was open | Ignore it and keep the other answers. The answer holds the new list. An unknown place is `invalid_answer` |
| When "Delete my data" works | Until the link expires, also when the plan is closed. A final outing stays final |
| Settings | Names for the backend's address and publishable key in `apps/web`, and for the website's address in the app |
| Answers to places that aren't shown now | Keep them. `respond` replaces only the answers for shown places |

**Proposed answer for the friend's page.** This is the full list of allowed fields:

```ts
export type SharedStop = Pick<PublicPlace, "id" | "name" | "category" | "kind" | "municipality" | "price_pesos">;
export type SharedPlan = {
  status: "open" | "closed";
  organizer_name: string;
  starts_at: string;                   // ISO 8601. See O6
  friends: { id: string; name: string }[]; // A to Z, without the organizer
  outings: { stops: SharedStop[] }[];  // A to Z by the first stop. Empty when closed
  final_stops: SharedStop[] | null;
};
```

- **Build it from nothing.** Never take `private.outing_json` and remove fields: it holds trips, ferry marks and `from_previous_stop`. A new field there would leak by itself.
- `island` is left out because it hints at a ferry. `lat` and `lon` are left out because there is no map (O4). The price limit and the plan's title are left out because no document asks for them.
- **Trap 1:** `private.area_ids` is used by `get_plan`, `decline_places`, `finalize_plan` and also by `create_plan`, which compares a repeated save with the whole group. Add a second helper for the people who are coming. Don't change the old one.
- **Trap 2:** `decline_places`, `restore_places`, `finalize_plan`, `undo_final` and `keep_plan` all set `deletes_at = default`, 30 days from now. With a start time, that breaks the promise in O3.
- Every function that changes something locks the plan's row first, like `private.lock_my_plan`, then checks the token, the final outing and the time. Use `clock_timestamp()` for the time: `now()` is the [start of the transaction](https://www.postgresql.org/docs/17/functions-datetime.html), so a request that waited for the lock could pass after closing.

## How the friend's page works

1. The address is `/r/#<token>`. The page reads the token and sends it in the body of a POST request. Never in an address.
2. The friend picks a name. The page says that the organizer sees the answers, and links to the privacy notice at `/privacy`.
3. Each tap saves at once and sends the whole answer. While one is being sent, later taps wait, and only the newest is sent next. If saving fails, the page says so and offers a retry.
4. The page keeps the friend's own answers in this browser. It removes them after "Delete my data" and when the link has expired.
5. The page title, the preview and the text without JavaScript are the same for everyone: no names, no places.

## Tests

Made-up data. Ana is the organizer, with Ben and Cai. One stop:

| Minutes | Ana | Ben | Cai (needs a ferry) |
|---|---|---|---|
| Mango Diner | 10 | 10 | 60 |
| Apple Diner | 30 | 30 | 30 |

Fair order for all three: Apple (30), Mango (60). Without Cai: Mango (10), Apple (30).

### Database (F3, F6)

| ID | Input | Expected |
|---|---|---|
| T1 | Share with no start time, one in the past, or one 91 days ahead (O3) | `start_time_required`, no link |
| T2 | Share a plan with only Ana | `friend_required` |
| T3 | Share twice with the same start time | The same token, 32 characters |
| T4 | Share with `p_replace: true` | A new token. The old one gives `link_expired` |
| T5 | Another organizer, Dan, shares Ana's plan or changes Ben's attendance | `not_found`. Signed out: refused |
| T6 | Cai can't come, then Ana undoes it | Ana sees Mango, Apple, then Apple, Mango. Each trip still belongs to the right name |
| T7 | Ben and Cai can't come | Mango, Apple for Ana alone, with no error. A place declined before stays out |
| T8 | Start January 10 at 15:00, then decline a place | Deleted on February 9 at 15:00. The decline doesn't move it (O3) |
| T9 | **Privacy.** `get_shared_plan` and `respond`, with 1, 2 and 3 stops, open, closed and final | The keys at every depth are exactly those in `SharedPlan`. One more key fails the test |
| T10 | **Privacy, values.** Give each area a name that appears nowhere else and each time an odd number, such as 7,919 | None of them is anywhere in the answer's text |
| T11 | **Order.** The plan above, before and after Cai drops out | Apple, Mango both times. Friends are Ben, Cai both times, with no sign of who can't come |
| T12 | Ben answers Mango. Then Cai opens the link | Nothing in Cai's answer says that Ben answered |
| T13 | Ben: "Works for me", the same again, "Not this place", then clear | Ana sees yes, yes, no, nothing. "Answer changed" only from the third step |
| T14 | A place that is in two outings | One answer, shown in both |
| T15 | `respond` with an unknown place, Ana's id, an id from another plan, or an empty id | `invalid_answer`, nothing saved |
| T16 | `respond` 1 second before the start, exactly at the start, and after finalizing | Saved, `responses_closed`, `responses_closed` |
| T17 | Finalize, undo, then respond, before and after the start | Saved before the start, `responses_closed` after it |
| T18 | Open 1 second before and exactly at 24 hours after the start. An unknown, a replaced and an empty token | The final outing, then `link_expired`. All the others give the same `link_expired`, with no names |
| T19 | Ben uses "Delete my data", twice | His name, area and answers are in no table. Places are recalculated. The second time gives no error |

`now()` stands still inside one test, so T8 and T16 to T18 move `starts_at`, not the clock.

### Friend page (F5)

| ID | Input | Expected |
|---|---|---|
| T20 | Build the site and search every file for `/r/` | No name, place or token. A general title. `noindex` |
| T21 | Open with a made-up token | One POST with the token in its body. No address holds it |
| T22 | An answer from the backend with an extra field `minutes: 7919` | `7919` is not shown |
| T23 | A name such as `<img src=x onerror=alert(1)>` | Shown as plain text |
| T24 | Two quick taps, and a tap with no internet | The last tap wins. The failed one says so and can retry |
| T25 | `responses_closed` after a tap on an open page | The page loads again and shows the final outing or "This plan is closed" |
| T26 | `link_expired`, and no token at all | Only "This link has expired". This browser's saved answers are gone |

### Together (F9)

| ID | Input | Expected |
|---|---|---|
| T27 | **Privacy.** Record everything the browser receives while Ben answers, drops out and comes back | No area name, trip time, ferry mark or other person's answer in any response, and none in the page's saved data |
| T28 | Two connections at the same moment, three times: Ana finalizes while Ben answers. Two people answer as Ben. Ben deletes his data while someone answers as him | The answer is saved before the final choice, or refused. The latest answer counts. After deletion, nothing of Ben is left |
| T29 | Open the link from Messenger on an iPhone, and close and open it again | The token survives. If the answers are gone from the page, the ones Ana sees are still there |
| T30 | Look through the local database and API logs after T27 and after each error | No name, area or token |

## Risks

| Risk | What the plan does | What stays |
|---|---|---|
| **Guessed link** | 16 random bytes. Unknown, replaced and expired links look the same (T18) | Failed requests are not counted by the request limit, so the length of the token is the protection |
| **Expired link** | Checked in the database at every request, not in the page | After it expires, deletion is by hand (O9) |
| **Changed answers** | The latest counts, and the organizer sees "answer changed" (T13) | A friend who changes their own mind gets the same mark. AHA can't tell the difference |
| **Two friends with one name** | Slice 2 already refuses it with `invalid_names`, and `account_safety_test.sql` tests it. Answers use ids, not names | Two people can still pick the same name on the page |
| **Spam or a prank** | Answers replace each other, so they can't pile up: at most 9 friends, and one row per friend and place. The request limit covers it | Anyone with the link can answer, or delete a friend's data, as someone else. Undo works for "I can't come", but not for deletion. The request limit is **not switched on** by the migrations |
| **Deleting data** | Name, area and answers go at once (T19) | A copy made with "Change people or stops" is another plan, and it keeps the name. So may a backup and the organizer's phone |
| **Link leaks through referrers** | Browsers leave the part after `#` [out of the referrer](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referer) and [never send it to the server](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment). Also `Referrer-Policy: no-referrer`, no analytics and no files from other companies | It stays in the browser's history |
| **Previews in chat apps** | A server that loads the address doesn't get the token, and the page is the same for everyone (T20) | The chat app itself sees the whole message, with the link |
| **Logs** | POST only. Check every input before writing, so no table error can hold a name. Postgres [logs a failing statement by default](https://www.postgresql.org/docs/17/runtime-config-logging.html), but not its separate values | What hosted Supabase logs of a request's body: I don't know (O10) |
| **Two people at the same time** | One lock per plan, so changes run one after the other (T28) | |
| **Page open while the plan is finalized** | The database refuses the answer, and the page loads again (T25) | Until the next tap, the page shows the old list |
| **Headers missing on `/r/`** | Cloudflare's page doesn't say if `/r/*` also covers `/r/` itself, and says [the file doesn't work for answers made by Worker code](https://developers.cloudflare.com/workers/static-assets/headers/). So also put `noindex` and `no-referrer` in the page | Test on the real site |
| **Guessing from changes** | When a friend drops out, the places can change, and someone could guess roughly where that friend lives | Already accepted in `ARCHITECTURE.md`, "Organizer view and friend view" |

## Out of scope

- Accounts, email or notifications for friends
- Chat, comments or votes that choose the place by themselves
- Editing a saved plan, or adding a friend after sharing
- A map on the friend's page (O4)
- Ratings and videos (slice 4), and the home page (slice 5)
- Publishing the page, or using the online database

## Where the documents disagree

All files are the versions on `build/s2`. F1 corrects them after the owner's answers.

| # | One says | The other says | Recommendation |
|---|---|---|---|
| D1 | `PRD.md`, Q5: "The page then shows only the final place until 24 hours after the start" | `PRIVACY.md`, "How to have your information deleted": "While the link works: open it, choose your name and tap "Delete my data"" | O2 |
| D2 | `PRD.md`, S2.12: a plan ends "30 days after its last change, or after the organizer last chose to keep it" | `PRIVACY.md`, "How long we keep it": "30 days after the hangout starts" | O3 |
| D3 | `design/DESIGN_SYSTEM.md`, "Friends' answer page (web)": "The page map shows places only" | `design/screens.html`, screens 19 to 22: "No trip times or map". That file is marked as history | O4 |
| D4 | `ARCHITECTURE.md`, "API": `create_share_link` "Makes the link, or returns the same one" | `ARCHITECTURE.md`, "The friend link": "`p_replace: true` makes a new one" | Both. Add `p_replace` to the table |
| D5 | `ARCHITECTURE.md`, "API": `set_attendance`, "Organizer removes a friend or undoes" that a friend can't come | `PRD.md`, Q6: "The organizer can undo a wrong "I can't come"". Nothing about removing | O7 |
| D6 | `PRD.md`, Q5: "the final place" | `PRD.md`, S2.5: the plan "shows all its stops, in order, as final" | Show all stops |
| D7 | `ARCHITECTURE.md`, "Organizer view and friend view": the list of forbidden names has the old `longest_trip_minutes` | `ARCHITECTURE.md`, "What slices 3 and 4 need": adds six newer names | Test for the allowed names instead (T9). A forbidden list gets old |
| D8 | `ARCHITECTURE.md`, "Request and response types": `list_plans` returns plans "last changed first" | The same file, "Data model": "Slice 3 can set it from the start time instead", but the function sorts by that column | Add `changed_at` |
| D9 | `PRD.md`, S3.4: closed once "the start time has passed" | `ARCHITECTURE.md`, "The friend link": "when the place is final or the start time arrives" | Closed from the exact start time |
| D10 | `ARCHITECTURE.md`, "What can fail": "Responses are closed" | `design/DESIGN_SYSTEM.md`: "This plan is closed" | "This plan is closed" |
| D11 | `design/DESIGN_SYSTEM.md`: the page "needs its own screens before slice 3" | `ROADMAP.md`, slice 3, "Needs first": names only the legal review and the paid plan | Screens first. That is F2 |
| D12 | `ARCHITECTURE.md`, "Repo layout": "Create `apps/web` in slice 3, not before" | It is being created now on `laptop/website-base` | Keep it, and correct the sentence |
| D13 | `CLAUDE.md`: "Branch from `dev`" | `MEMORY.md` on `build/s2`: "All slice 2 work merges into" `build/s2` | O8 |

**Also missing:** `PRIVACY.md` doesn't say that the page keeps a friend's own answers in their browser. F1 adds it.

## Questions for the owner

### These block building

| # | Question | Recommendation |
|---|---|---|
| O1 | May we add the package `@react-native-community/datetimepicker` for the start time? It isn't installed. It is free and [included in Expo Go](https://docs.expo.dev/versions/v58.0.0/sdk/date-time-picker/) | **Yes** |
| O2 | When the plan is closed, does the page still show the names, so a friend can delete their data (D1)? | **Yes:** the final outing first, and the names only after a tap on "Delete my data" |
| O3 | With a start time, what decides when a plan is deleted (D2)? And how far ahead can the start be? | **Only the start time:** 30 days after it. Hide "Keep 30 more days". At most 90 days ahead, so names aren't kept for long |
| O4 | Does the friend's page have a map (D3)? No document names a map company for the web, and it would see the friend's IP address | **No.** Show the town of each place |
| O5 | Can the organizer change the start time after sharing? No document says | **Yes, until the link expires.** The link stays the same, and closing, expiry and deletion follow the new time |
| O6 | Does the friend's page show the start time? No document says | **Yes.** A friend can't say "I can't come" without knowing when |
| O7 | Can the organizer mark a friend as not coming (D5)? | **Yes, and undo it,** while the plan is open. It is not deletion: the name stays |
| O8 | Which branch does slice 3 merge into (D13)? The laptop may only open pull requests into `dev` | **`dev`, after slice 2 is there.** Move `dev` to `main` only when all of slice 3 passes |

### These block real use, not building

| # | Question | Recommendation |
|---|---|---|
| O9 | Has a lawyer reviewed `PRIVACY.md`? Who is responsible, and which email address takes deletion requests after the link expires? | **Do the review before any real friend gets a link.** Ask also about names in copied plans and about anyone with the link being able to delete a friend's data |
| O10 | The paid Supabase plan, from $25 a month. The free one pauses, and then links and deletion stop | **Yes, just before real friends use it.** At the same time, check the address for the request limit, switch the limit on, and look at what the logs keep |
| O11 | Publishing the page, and its web address. Neither is decided | **Publish only after F9, F10 and O9.** Start with the free Cloudflare address |
