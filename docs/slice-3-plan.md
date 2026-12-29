# Slice 3 plan: friend link and response page

The contract (F1) is settled in `ARCHITECTURE.md`, "Slice 3". Where this plan and that section differ, the contract is right. Check numbers (S3.1) and answers (Q5) are in `PRD.md`. The questions in this plan are numbered O1, O2 and so on, so they don't mix with those.

**The goal:** the organizer sets a start time and sends a link. Friends open it in a browser, pick their name and answer. The organizer sees the answers.

**The hard rule:** the friend's page never shows areas, travel times (also between stops), ferry marks, route lines, the fair order or other people's answers. They must not be in the data sent to the browser either. Hiding them on the page is not enough.

**State on 2026-12-30:** slice 2 and the website's base are in `dev`, and the owner answered O1 to O8. The page `/privacy` exists, but it has only a heading. Someone must put the notice's text there, or F5 can't pass S5.4.

## Tasks

Every task runs on the Mac, because the laptop is off. Paths starting with `src/` are in `apps/mobile/`. New files are marked *(new)*. New migrations get a timestamp later than `20261230100000`. Never edit an old one.

| ID | What it does | Owns | Needs | Checks |
|---|---|---|---|---|
| F1 | **Contract.** Tables, types, errors and page rules for slice 3. Also puts the owner's answers into the other documents | First commit: `ARCHITECTURE.md`. Second: `packages/api/index.ts`, and `src/fixtures/index.ts` so the types still pass. Third: `PRD.md`, `PRIVACY.md`, `ROADMAP.md` | O1 to O8 | All |
| F2 | **Screens.** Friend page: pick a name, answer, can't come with its confirm step, closed, expired, offline, delete my data, lost answers, deleted name, and the OpenStreetMap credit. App: start time, share, answers | `design/screens-s3.html` *(new)*, `design/DESIGN_SYSTEM.md` | O1 to O8 | All |
| F3 | **Database 1.** Start time, link, attendance and answers. The two traps in the contract. `create_share_link`, `set_attendance`, and answers in `get_plan` | `supabase/migrations/<time>_share_links.sql` *(new)*, `supabase/tests/share_links_test.sql` *(new)*, `supabase/tests/plans_test.sql`, `supabase/tests/plan_functions_test.sql` | F1 | S3.2, S3.4, S3.5 |
| F4 | **App base.** API calls, error texts, made-up plans, the date picker package, and empty `SharePlan` and `FriendAnswers` with their final props | `src/api.ts`, `src/savedPlans.ts`, `src/fixtures/index.ts`, their tests, `src/features/share/SharePlan.tsx` *(new)*, `src/features/answers/FriendAnswers.tsx` *(new)*, `apps/mobile/package.json`, `package-lock.json` | F1, O1 | S3.4 |
| F5 | **Friend page**, built with made-up answers | `apps/web/src/pages/r.astro` *(new)*, `apps/web/src/friend/` *(new)*, `apps/web/public/_headers` *(new)*, `apps/web/test/` (today the test refuses every script) | F1, F2, the text of `/privacy` | S3.1 to S3.4, S5.4 |
| F6 | **Database 2.** `get_shared_plan`, `respond`, `delete_friend_data` | `supabase/migrations/<time>_friend_link.sql` *(new)*, `supabase/tests/friend_link_test.sql` *(new)*, `supabase/tests/access_test.sql` | F3 | S3.1 to S3.5 |
| F7 | **Share.** Start time, then the phone's share sheet. New link | `src/features/share/`, after F4 | F2, F4 | S3.4 |
| F8 | **Answers.** Who said what, "no response", "answer changed", undo "I can't come". Puts F7's part on the saved plan's screen | `src/features/answers/`, after F4. `src/features/saved-plan/`, `src/app/plan/[id].tsx` (both from N11) | F2, F4 | S3.2, S3.3, S3.5 |
| F9 | **Attack and full test** with the real local backend, the app and the page. Changes no files | None | F5 to F8 | S3.1 to S3.5 |
| F10 | **Independent review:** security, privacy, code. Not by a builder. Changes no files | None | F5 to F8 | All |
| F11 | **Fixes**, given to the task's owner of each file | The files of F3 to F8 | F9, F10 | The failed checks |

### Done when (yes or no)

| ID | Done when |
|---|---|
| F1 | `ARCHITECTURE.md` changed in its own commit, before the types. Every row in "What the contract must settle" has an answer. `npm run typecheck` passes |
| F2 | Every state named in F2 is drawn at 375 and 390 wide. Nothing forbidden is on a friend's screen. The owner said yes |
| F3 | `place_answers` gets Row Level Security in the same migration, with no policy and no grant. Tests T1 to T8 and T31 to T33 pass, and all older database tests pass |
| F4 | Every new error code has a text and a test. The app still opens in Expo Go |
| F5 | Tests T20 to T26 and T37 to T41 pass. The page works at 375 wide and with only a keyboard. It asks no company for anything except AHA's own backend |
| F6 | Tests T9 to T19 and T34 to T36 pass. `access_test.sql` lists exactly six functions for `anon`: the three it has now, and these three |
| F7 | Tests T42 to T44 pass |
| F8 | Tests T45 to T47 pass |
| F9 | T27 to T30 pass, and S3.1 to S3.5 pass in a phone browser and the simulator |
| F10 | No open finding that breaks a check or the hard rule |
| F11 | Every failed check passes again, tested by someone else |

## Waves

| Wave | Tasks |
|---|---|
| 1 | F1 and F2 together |
| 2 | F3, F4 and F5 together |
| 3 | F6, F7 and F8 together. F5 continues if needed |
| 4 | F9 and F10 together |
| 5 | F11 |

- No two tasks in one wave own the same file. F4 makes the two empty files, and F7 and F8 take them over in the next wave.
- Only one task at a time runs the local Supabase, so F3 comes before F6. Only one full test run at a time, because everything is on one Mac.
- F5 imports the types from `@aha/api` and never writes its own copy. Its tests run with `node --test`, as in `tools/`, so it needs no new package.
- F4 takes over `src/fixtures/index.ts` from F1, one wave later.

## The contract (F1)

Settled in `ARCHITECTURE.md`, "Slice 3: the friend link and answers". The first proposal changed in these points:

| Proposed | Now | Why |
|---|---|---|
| A table `share_links` | `plans.share_token` | A plan has at most one link, so a table only adds a lock and rules |
| `people`, with the organizer | `friends`, without the organizer | The organizer gives no answers and can't be marked as not coming |
| `respond` sends a place with yes, no or cleared | `p_answer` with one of five words | A forgotten value can't clear an answer by accident |
| `/r/#<token>` | `/r#<token>` | The site builds `r.html`, so `/r/` would need a redirect |

## How the friend's page works

1. The address is `/r#<token>`. The page reads the token and sends it in the body of a POST request. Never in an address.
2. The friend picks a name. The page says that the organizer sees the answers, and links to the privacy notice at `/privacy`.
3. Each tap saves at once and sends only that change. While one is being sent, later taps wait, and only the newest for each place, and the newest "I can't come" or "I can come after all", is sent. If saving fails, the page says so and offers a retry. "I can't come" asks once to confirm before anything is sent.
4. The page keeps the friend's own answers in this browser, separately for each link and chosen name, so two friends on one phone never see each other's answers. It removes that link's answers after "Delete my data" and when that link has expired, and never another link's.
5. If this browser has no answers for the chosen name, the page can't know if there are earlier ones. It always says: "If you answered before, your answers are still saved. A tap changes only that place. If you said you can't come, that stays too." It also offers "I can come after all". It never asks the database.
6. After `invalid_answer`, the page loads the plan again. If the friend's id is gone, it removes that link's answers, says "That name isn't in this plan anymore" and shows the names.
7. "© OpenStreetMap contributors" is under every list of places and the final outing, linked to openstreetmap.org/copyright.
8. The page title, the preview and the text without JavaScript are the same for everyone: no names, no places.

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
| T3 | Share, then share again with the same start time, and with none | The same token each time, 32 characters |
| T4 | Share with `p_replace: true` | A new token. The old one is in no table |
| T5 | Another organizer, Dan, shares Ana's plan or changes Ben's attendance | `not_found`. Signed out: refused |
| T6 | Cai can't come, then Ana undoes it | Ana sees Mango, Apple, then Apple, Mango. Each trip still belongs to the right name |
| T7 | Add Kiwi Diner, 5 minutes for everyone, and decline it. Then Ben and Cai can't come | Mango, Apple for Ana alone, with no error and no Kiwi |
| T8 | Start January 10 at 15:00, then decline a place | Deleted on February 9 at 15:00. The decline doesn't move it (Q10) |
| T9 | **Privacy.** `get_shared_plan` and `respond`, with 1, 2 and 3 stops and for an "Anything" plan, open, closed and final | The keys at every depth are exactly those in `SharedPlan`. One more key fails the test |
| T10 | **Privacy, values.** Give each area a name that appears nowhere else and each time an odd number, such as 7,919 | None of them is anywhere in the answer's text |
| T11 | **Order.** The plan above, before and after Cai drops out | Apple, Mango both times. Friends are Ben, Cai both times, with no sign of who can't come |
| T12 | Ben answers Mango. Then Cai opens the link | Nothing in Cai's answer says that Ben answered |
| T13 | Ben: "Works for me", the same again, "Not this place", then clear | Ana sees yes, yes, no, nothing. "Answer changed" only from the third step |
| T14 | Add a second stop, Cozy Cafe, so it is in both outings. Ben answers it once | One saved answer, and Ana sees it in both |
| T15 | `respond` with an unknown place, Ana's id, an id from another plan, or an empty id | `invalid_answer`, nothing saved |
| T16 | The time check 1 second before the start and exactly at it. `respond` with a start 1 minute ahead, 1 minute ago, and after finalizing | Open, closed. Saved, `responses_closed`, `responses_closed` |
| T17 | Finalize, undo, then respond, before and after the start | Saved before the start, `responses_closed` after it |
| T18 | The time check 1 second before 24 hours after the start, and exactly at it. `get_shared_plan` with a start 23 and 25 hours ago, and with an unknown, a replaced and an empty token | Works, expired. The final outing, then `link_expired`. All the others give the same `link_expired`, with no names |
| T19 | Ben uses "Delete my data", twice | His name, area and answers are in no table. Places are recalculated. The second time gives no error |
| T31 | Dan, Ana herself and a signed-out person read or change `plans` and `place_answers` directly | Refused. Row Level Security is on, with no policy |
| T32 | Ana changes the start from January 10 to January 12, both at 15:00. `get_plan` before and after. Then change it on an expired link | `starts_at` is the new time, the token stays, and deletion moves to February 11 at 15:00. Then `link_expired` |
| T33 | Two plans. The first has the later start, and the second is changed last | `list_plans` shows the second first |
| T34 | The start has just passed. Ben answers, Ana moves the start to tomorrow, and Ben answers again | `responses_closed`, then saved |
| T35 | Ben answers Apple and says he can't come. Then a request with only Mango, as from a page that lost its answers | Apple's answer and "can't come" stay. The reply shows neither |
| T36 | Nobody answers. Then Ben sends "Not this place" for Mango. Ana declines Mango, then Apple | First both friends have no answers. Mango stays after Ben's answer and goes after Ana's. Apple gives `nothing_left` and stays |

Tests move `starts_at`, not the clock. Only the time check itself is tested to the second. F3 runs T1 to T8 and T31 to T33, F6 the rest.

### Friend page (F5)

| ID | Input | Expected |
|---|---|---|
| T20 | Build the site and search every file for `/r` | No name, place or token. A general title. `noindex` |
| T21 | Open with a made-up token | One POST with the token in its body. No address holds it |
| T22 | An answer from the backend with an extra field `minutes: 7919` | `7919` is not shown |
| T23 | A name such as `<img src=x onerror=alert(1)>` | Shown as plain text |
| T24 | Two quick taps, and a tap with no internet | The last tap wins. The failed one says so and can retry |
| T25 | `responses_closed` after a tap on an open page | The page loads again and shows the final outing or "This plan is closed" |
| T26 | `link_expired`, and no token at all | Only "This link has expired". With `link_expired`, that link's saved answers are gone and another link's stay. With no token, nothing is removed |
| T37 | Tap "I can't come", then "Go back", then tap again and confirm | Nothing is sent before the confirm. Then the place buttons are off and "I can come after all" appears |
| T38 | Empty the browser's storage, open the link, pick Ben and tap Mango | The note about earlier answers and "I can come after all" are there. The request holds only Mango |
| T39 | `invalid_answer`, and the plan loaded again has no Ben | "That name isn't in this plan anymore", the names, and no saved answers for that link |
| T40 | Open and closed, with places | The OpenStreetMap credit and its link are there |
| T41 | Two different links in one browser. Then Ben and Cai on one link in one browser | Each link and each name shows only its own answers |

### App (F7, F8)

| ID | Input | Expected |
|---|---|---|
| T42 | Share with no start time, and with one in the past | The app says what is missing and sends nothing |
| T43 | Share, then close the share sheet. Open the plan again and share | The message has only the sentence and the link. Closing changes nothing. The second time gives the same link |
| T44 | Change the start time. Make a new link | The new time is shown. The app says that the old link stops working before it makes a new one |
| T45 | Ben answered, Cai didn't. Then Cai can't come | Cai shows "no response", then "can't come" with an undo. Ben's trip still has Ben's time |
| T46 | Ben sends "Not this place" for Mango | Ana sees Ben's answer, and the outing stays. With `nothing_left` after a decline, the app says so and keeps the outing |
| T47 | Ben changes his answer | "Answer changed" beside Ben |

### Together (F9)

| ID | Input | Expected |
|---|---|---|
| T27 | **Privacy.** Record everything the browser receives while Ben answers, drops out and comes back | No area name, trip time, ferry mark or other person's answer in any response, and none in the page's saved data |
| T28 | Two connections at the same moment, three times: Ana finalizes while Ben answers. Two people answer as Ben. Ben deletes his data while someone answers as him | The answer is saved before the final choice, or refused. The latest answer counts. After deletion, nothing of Ben is left |
| T29 | Open the link from Messenger on an iPhone, and close and open it again | The token survives. If the page lost Ben's answers, his next tap changes only one place for Ana |
| T30 | Look through the local database and API logs after T27 and after each error | No name, area or token |

## Risks

| Risk | What the plan does | What stays |
|---|---|---|
| **Guessed link** | 16 random bytes. Unknown, replaced and expired links look the same (T18) | Failed requests are not counted by the request limit, so the length of the token is the protection |
| **Expired link** | Checked in the database at every request, not in the page | After it expires, deletion is by hand (O9) |
| **Changed answers** | The latest counts, and the organizer sees "answer changed" (T13) | A friend who changes their own mind gets the same mark. AHA can't tell the difference |
| **Lost browser storage** | Each tap sends only its own change, so earlier answers stay (T35, T38). The page says that it can't show them | The friend can't see what they answered before, only the organizer can |
| **Two friends with one name** | Slice 2 already refuses it with `invalid_names`, and `account_safety_test.sql` tests it. Answers use ids, not names | Two people can still pick the same name on the page |
| **An area worked out from the places** | A to Z, no times. The privacy notice says it can happen | It is easy in a group of 2, and for "Anything". The numbers are in `ARCHITECTURE.md`, "What a friend sees" (O12) |
| **Spam or a prank** | Answers replace each other, so they can't pile up: at most 9 friends, and one row per friend and place. The request limit covers it | Anyone with the link can answer, or delete a friend's data, as someone else. Undo works for "I can't come", but not for deletion. The request limit is **not switched on** by the migrations |
| **Deleting data** | Name, area and answers go at once (T19) | A copy made with "Change people or stops" is another plan, and it keeps the name. So may a backup and the organizer's phone |
| **Link leaks through referrers** | Browsers leave the part after `#` [out of the referrer](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referer) and [never send it to the server](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment). Also `Referrer-Policy: no-referrer`, no analytics and no files from other companies | It stays in the browser's history |
| **Previews in chat apps** | A server that loads the address doesn't get the token, and the page is the same for everyone (T20) | The chat app itself sees the whole message, with the link |
| **Logs** | POST only. Check every input before writing, so no table error can hold a name. Postgres [logs a failing statement by default](https://www.postgresql.org/docs/17/runtime-config-logging.html), but not its separate values | What hosted Supabase logs of a request's body: I don't know (O10) |
| **Two people at the same time** | One lock per plan, so changes run one after the other (T28) | |
| **Page open while the plan is finalized** | The database refuses the answer, and the page loads again (T25) | Until the next tap, the page shows the old list |
| **Headers missing on `/r`** | Cloudflare says [the file doesn't work for answers made by Worker code](https://developers.cloudflare.com/workers/static-assets/headers/). So also put `noindex` and `no-referrer` in the page | Test on the real site |
| **Guessing from changes** | When a friend drops out, the places can change, and someone could guess roughly where that friend lives | See the row about areas above |

## Out of scope

- Accounts, email or notifications for friends
- Chat, comments or votes that choose the place by themselves
- Editing a saved plan, or adding a friend after sharing
- A map on the friend's page (O4)
- Ratings and videos (slice 4), and the home page (slice 5)
- Publishing the page, or using the online database

## Where the documents disagreed

D1 to D12 are all corrected in the documents, so the list is gone. Its history is in Git.

## Questions for the owner

### Answered: what building needed

On 2026-12-29 the owner said yes to all eight recommendations. They are decisions now. Only the owner changes them.

| # | Question | The owner's answer |
|---|---|---|
| O1 | May we add the package `@react-native-community/datetimepicker` for the start time? It isn't installed. It is free and [included in Expo Go](https://docs.expo.dev/versions/v58.0.0/sdk/date-time-picker/) | **Yes** |
| O2 | When the plan is closed, does the page still show the names, so a friend can delete their data? | **Yes:** the final outing first, and the names only after a tap on "Delete my data" |
| O3 | A shared plan is deleted 30 days after the start (Q10). Does "Keep 30 more days" go away then? And how far ahead can the start be? | **Hide the button,** because the privacy notice promises friends that date. **At most 90 days ahead** |
| O4 | Does the friend's page have a map? No document names a map company for the web, and it would see the friend's IP address | **No.** Show the town of each place |
| O5 | Can the organizer change the start time after sharing? No document says | **Yes, until the link expires.** The link stays the same, and closing, expiry and deletion follow the new time |
| O6 | Does the friend's page show the start time? No document says | **Yes.** A friend can't say "I can't come" without knowing when |
| O7 | Can the organizer mark a friend as not coming? | **Yes, and undo it,** while the plan is open. It is not deletion: the name stays |
| O8 | Which branch does slice 3 merge into? The laptop may only open pull requests into `dev` | **`dev`, after slice 2 is there.** Move `dev` to `main` only when all of slice 3 passes |

### Still open: these block real use, not building

| # | Question | Recommendation |
|---|---|---|
| O9 | Has a lawyer reviewed `PRIVACY.md`? Who is responsible, and which email address takes deletion requests after the link expires? | **Do the review before any real friend gets a link.** Ask also about names in copied plans and about anyone with the link being able to delete a friend's data |
| O10 | The paid Supabase plan, from $25 a month. The free one pauses, and then links and deletion stop | **Yes, just before real friends use it.** At the same time, check the address for the request limit, switch the limit on, and look at what the logs keep |
| O11 | Publishing the page, and its web address. Neither is decided | **Publish only after F9, F10 and O9.** Start with the free Cloudflare address |
| O12 | Someone who knows the other areas can sometimes work out the last one from the places. In a group of 2 looking for "Anything", 5 or fewer areas were left in 26 of 60 tries | **Accept it, say it in the notice, and ask the lawyer (O9).** The other way is not to show places to friends at all |
