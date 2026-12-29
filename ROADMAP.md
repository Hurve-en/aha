# Development roadmap: AHA

Build one thin slice at a time, iPhone first. Start a slice only when the one before it is done. Check numbers such as S1.1 and answer numbers such as Q1 are in [PRD.md](PRD.md). Tasks are on the board in [MEMORY.md](MEMORY.md).

**Every slice is done when:** its PRD checks pass, types, lint, tests and build pass, and someone other than the builder has reviewed it.

## Slice 1: top 3
- **Goal:** enter a group and get up to 3 fair places on an iPhone. No account; nothing is saved.
- **Needs first:** nothing from Hurveen. The first places and the design are ready.
- **Scope:** about right after these cuts. Moved later: rate limits (before going online), place details screen, "map failed" screen, and moving map labels apart. The biggest piece of work is the starting areas and travel times, not the app.
- **Steps:**
  - [ ] Types, lint, one passing test, and CI that runs them
  - [ ] Fair ranking, with category and price filters, tested with made-up travel times
  - [ ] Starting areas for the whole province, ferry crossings and saved travel times
  - [ ] Enter the group, pick a category and price, and see the list
  - [ ] The map, and everyone's trip time for the chosen place
- **Test plan:**
  - Ranking: S1.1 and S1.2, plus both ties in Q2.
  - Island: one island friend, everyone on the same island, a place on the island, and a Mactan trip that must not be marked as a ferry.
  - Test data: use made-up places, areas and times for the ranking, ties, a missing time, a closed place and the match counts. The real places can't show those, and they change as we add more. Use real data only for the final check in the simulator.
  - Matches: exactly 0, 1, 2, 3 and 4 matching places.
  - Missing data: unknown price with the filter on and off. A missing travel time must never count as 0 minutes.
  - Wrong input: no people, blank name, an area not on the list.
  - Failure: with no internet, the app says so and lets the person retry.
  - Map: one area shared by friends, 10 people, and the list with the map removed.
- **Done when:** S1.1 to S1.9 pass, checked by someone who didn't build it, in the iPhone simulator.
- **After that, without holding up slice 2:** Hurveen tries it on his iPhone, and compares 10 trips he knows with the saved times.

## Slice 1B: typed price and several stops
- **Goal:** type any price, choose 1 to 3 stops, and get up to 5 fair outings. One stop works as it does today, with up to 5 places.
- **Needs first:** the API, design, malls and prices (C2 to C4 in [MEMORY.md](MEMORY.md)). Nothing from Hurveen.
- **Scope:** about right. The new facts are the travel between places and one price for each place. Left out because they would be overbuilt now: finding the best order of stops, dragging stops, more than 3 stops, two stops of the same kind, a price for each stop, opening hours, time spent at a stop, and the trip home.
- **Biggest risk:** missing prices. 5 of the 7 games have no known price, so a typed price can leave few answers. More prices help more than more code.
- **Steps:**
  - [ ] Travel times between places, and a price for each place
  - [ ] Ranking outings, tested with made-up data
  - [ ] Choose stops and type a price
  - [ ] Outings in the list, the evidence and the map
  - [ ] Remove the old one-category code
- **Test plan:**
  - Ranking: the table in the PRD, a full tie decided by ids, and a cheaper but farther second stop that must be used to fit the price.
  - One stop: compare with slice 1's answers for the same search.
  - Prices: empty, 0, 1, exactly equal, 1 peso under, 99,999, 100,000, below 0, and pasted text.
  - Unknown: each stop in turn has the unknown price, and a stop where every price is unknown.
  - Ferries: only between stops, only to the first stop, and both.
  - Direction: going from A to B can take longer than B to A.
  - Speed: 10 people and 3 stops with the real places. Measure it.
- **Done when:** S1.1 to S1.9 and S1B.1 to S1B.15 pass in the iPhone simulator, checked by someone who didn't build it, and an independent review is clean.

## Slice 2: accounts and saved plans
- **Goal:** the organizer logs in with an email code, saves plans, sees more outings and picks a final one.
- **Needs first:** nothing from Hurveen while it runs on the Mac. 1B's ranking and cleanup are done.
- **Online:** the search database goes online first. Saved plans follow only after the attack test, both security reviews and the simulator test (N12 to N15). Before anyone else logs in, an email service is needed.
- **Scope:** the old plan was too small in some places and too big in others.
  - **Was missing:** a way back after "See more", undoing a final choice, keeping the plan while someone reads the email, the organizer's real name, and deleting unfinished accounts.
  - **Was too much:** the start time, renaming, and storing the suggested outings.
- **Biggest risk:** permissions. This is the first slice that stores people's names and areas. It gets an attack test and an independent security review.
- **Steps:**
  - [x] Request limits and the daily clean-up
  - [x] Login and logout by email code
  - [x] Plan tables and permissions
  - [x] Save, open, copy and delete a plan
  - [x] See more, decline one place, start again, finalize and undo
  - [x] Delete old plans automatically
  - [x] Let an organizer delete their account and its plans
- **Test plan:**
  - Permission: signed out, owner and another organizer, for every table and function, sent straight to the backend.
  - Codes: correct, wrong, used, expired, replaced by a newer one, too many tries, no internet, and an email with a typo.
  - Login: expired while the app was closed, account deleted on another phone, and a second person logging in on the same phone.
  - Saving: twice quickly, no answer from the first try, the app closed before the retry, and another organizer using the same id.
  - See more: 11 matches, exactly 5, and none left. Declining only the second stop keeps the first place possible. Declining a place that is in two outings. The far-friend order before and after a decline.
  - Final: finalize, undo, finalize something else, and a place that closed just before.
  - Deletion: day 29 and day 31, the account, and an unfinished account after 23 and 25 hours.
  - No account: every S1 and S1B check still passes signed out.
- **Done when:** S2.1 to S2.17 pass in the iPhone simulator with the local mail catcher, checked by someone who didn't build it, and both security reviews are clean.

## Slice 3: friend link and response page
- **Goal:** friends respond in a browser without an account.
- **Needs first:** its own screens, drawn and approved, before the page and the app parts are built. The text of the privacy notice on the website: `/privacy` has only a heading today. Before real friends use it: a legal review of that notice, and the paid Supabase plan.
- **Merges into:** `dev`. `dev` goes to `main` only when S3.1 to S3.5 pass.
- **Tasks:** [docs/slice-3-plan.md](docs/slice-3-plan.md). The contract is in `ARCHITECTURE.md`, "Slice 3".
- **Steps:**
  - [ ] Ask for the start time when sharing, with a date picker
  - [ ] Create a link that can't be guessed
  - [ ] Response page with a link to the privacy notice
  - [ ] Show the answers for each stop to the organizer, replace an outing, recalculate
  - [ ] Close and expire links
  - [ ] "Delete my data"
- **Test plan:**
  - Privacy: inspect the page and every response sent to the browser for areas, travel times (also between stops) and ferry marks.
  - Can't come: one friend, every friend, and the friend with the longest trip.
  - Repeats: the same answer twice, a changed answer, two people using one name.
  - Closed: just before and just after the start time, a page left open while the plan is finalized, and an unknown link.
  - Deletion: the friend's name, area and responses are gone from the plan.
- **Done when:** S3.1 to S3.5 and the deletion tests pass in a phone browser.

## Slice 4: ratings and trending
- **Goal:** show live ratings and videos without changing what is fair.
- **Needs first:** Hurveen's choice in Q4, and his approval for the Google billing account.
- **Steps:**
  - [ ] Look up ratings for the short list only
  - [ ] Trending filter: strong ratings, or a recent video with many views
  - [ ] Videos beside a place
- **Test plan:**
  - Failures: slow, failed, over the limit, no match, and a place with no reviews. Three stops need more lookups than one.
  - Label: exactly at each limit and just below each.
  - Storage: search the database after a lookup and find no ratings or review counts.
  - Privacy: no friend's name or area is sent to Google or YouTube.
- **Done when:** S4.1 to S4.5 pass, including with the lookup turned off.

## Slice 5: website
- **Goal:** explain AHA and lead iPhone users to the app.
- **Needs first:** a reviewed privacy notice.
- **Steps:**
  - [ ] Home page
  - [ ] Privacy notice page
  - [ ] Download button
- **Test plan:**
  - Open it on a small phone, a large phone and a laptop: nothing is cut off.
  - Open it as an Android visitor and as an iPhone visitor.
  - Follow every link. Use the page with only a keyboard.
- **Done when:** S5.1 to S5.4 pass.

## Release
- **Where it runs:** iPhone through the App Store, the website on Cloudflare, the backend on Supabase. Android comes later.
- **Before release:** the owner approves the store fee and publishing, the legal review is done, and Apple's current App Store rules are checked, including any on deleting accounts.
- **Known risk:** a free Supabase project pauses after 1 week of inactivity. Friend links would stop working, and automatic deletion may not run. Decide on the paid plan before real users.
- **How to undo a bad release:** not decided. Recommended: put the previous website version back, remove the app update from sale and send a fixed build. Practise it once before release.
- **How we'll notice errors:** not decided. Recommended: start with the error logs of the services we already use, and keep names, areas and links out of them.
