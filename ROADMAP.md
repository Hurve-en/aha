# Development roadmap: AHA

Build one thin slice at a time, iPhone first. Start a slice only when the one before it is done. Check numbers such as S1.1 and question numbers such as Q1 are in [PRD.md](PRD.md).

**Every slice is done when:** its PRD checks pass, types, lint, tests and build pass, and someone other than the builder has reviewed it.

## Slice 1: top 3
- **Goal:** enter a group and get up to 3 fair places on an iPhone. No account; nothing is saved.
- **Needs first:** answers to Q1, Q2, Q3, Q8 and Q11, the first checked places, and saved travel times.
- **Steps:**
  - [ ] Types, lint, one passing test, and CI that runs them
  - [ ] Fair ranking, tested with made-up travel times
  - [ ] Category and price filters
  - [ ] Enter the group and see the results on iPhone
- **Test plan:**
  - Ranking: S1.1 and S1.2, plus both ties in Q2.
  - Island: one island friend, everyone on the same island, a place on the island.
  - Matches: exactly 0, 1, 2, 3 and 4 matching places.
  - Missing data: unknown price with the filter on and off. A missing travel time must never count as 0 minutes.
  - Wrong input: no people, blank name, an area not on the list.
  - Failure: with no internet, the app says so and lets the person retry.
- **Done when:** S1.1 to S1.5 pass in the iPhone simulator, and Hurveen has tried it on his iPhone.

## Slice 2: accounts and saved plans
- **Goal:** the organizer logs in, saves plans and picks a final place.
- **Needs first:** answers to Q9 and Q10 (retention).
- **Steps:**
  - [ ] Login and logout
  - [ ] Save, reopen and delete a plan
  - [ ] See more places and finalize
  - [ ] Delete old plans automatically
  - [ ] Let an organizer delete their account and its plans
- **Test plan:**
  - Permission: S2.1 and S2.2, sent straight to the backend and not only through the app.
  - Saving: close and reopen; press save twice and get one plan; lose internet while saving.
  - See more: 4 matches, exactly 3 matches, and none left.
  - Deletion: a plan one day before its deletion date stays; one day after, its names, areas and responses are gone.
- **Done when:** S2.1 to S2.5 and the deletion tests pass.

## Slice 3: friend link and response page
- **Goal:** friends respond in a browser without an account.
- **Needs first:** answers to Q5, Q6, Q7 and Q10 (deletion button), and a legal review of the privacy notice before real friends use it.
- **Steps:**
  - [ ] Create a link that can't be guessed
  - [ ] Response page with a link to the privacy notice
  - [ ] Show responses to the organizer, replace a place, recalculate
  - [ ] Close and expire links
  - [ ] "Delete my data"
- **Test plan:**
  - Privacy: inspect the page and every response sent to the browser for areas, travel times and ferry marks.
  - Can't come: one friend, every friend, and the friend with the longest trip.
  - Repeats: the same answer twice, a changed answer, two people using one name.
  - Closed: just before and just after the start time, a page left open while the plan is finalized, and an unknown link.
  - Deletion: the friend's name, area and responses are gone from the plan.
- **Done when:** S3.1 to S3.5 and the deletion tests pass in a phone browser.

## Slice 4: ratings and trending
- **Goal:** show live ratings and videos without changing what is fair.
- **Needs first:** the answer to Q4, a check of Google's and YouTube's current display rules, and the owner's approval if a lookup could cost money.
- **Steps:**
  - [ ] Look up ratings for the short list only
  - [ ] Trending filter
  - [ ] Videos beside a place
- **Test plan:**
  - Failures: slow, failed, over the limit, no match, and a place with no reviews.
  - Label: exactly at each limit and just below each.
  - Storage: search the database after a lookup and find no ratings or review counts.
  - Privacy: no friend's name or area is sent to Google or YouTube.
- **Done when:** S4.1 to S4.5 pass, including with the lookup turned off.

## Slice 5: website
- **Goal:** explain AHA and lead iPhone users to the app.
- **Needs first:** the chosen design and a reviewed privacy notice.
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
