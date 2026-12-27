# Product requirements: AHA

- **Problem:** a group wants to hang out, but the plan stalls because each person has a different distance, budget and interest, and one person does all the searching.
- **User:** the **organizer**, the one person who plans for the group. Friends only respond.
- **The one thing it must do:** suggest up to 3 places in Cebu province that match what the group wants and are fair to travel to.
- **How we'll know it helped:** a shared plan ends with a final place. The target number is not decided (Q12).

**Fair** means the place whose longest trip is the shortest comes first. If two places tie, the one with the lower total travel time comes first. All times are **without traffic**, and the app says so.

## Features in the first version

| Slice | What the user can do | How to check it works |
|---|---|---|
| 1. Top 3 | Enter names, areas, a category and filters, and get up to 3 fair places, with a map that shows why. No account; nothing is saved | S1 checks |
| 2. Accounts and saved plans | Log in, save a plan, reopen it, see more places, pick the final place | S2 checks |
| 3. Friend link and response page | Share a link. Friends respond in a browser without an account | S3 checks |
| 4. Ratings and trending | See live Google ratings and YouTube videos for the suggested places, and filter by trending | S4 checks |
| 5. Website | Learn what AHA does and get the iPhone app | S5 checks |

## Done means

Each check is answered yes or no. **(Q1)** points to the answer below that the check uses.

### Slice 1: top 3

- [ ] **S1.1 Fair order.** Two people have these trips in minutes: place A 20 and 50, place B 40 and 40, place C 10 and 40. The app shows C, then B, then A. (B and C tie on the longest trip, 40. C has the lower total.)
- [ ] **S1.2 One friend only, or everyone in the same area.** With one starting area, places are ordered by the shortest trip from it. Three people in that same area get the same places in the same order as one person. No error appears.
- [ ] **S1.3 A friend on an island.** When a trip needs a ferry, the result still appears, that trip is marked "needs a ferry", and the app says waiting makes its time less exact. A trip with no ferry has no mark, including trips over the Mactan bridges.
- [ ] **S1.4 Fewer than 3 matches, or none.** With 2 matches, the app shows exactly 2 and says only 2 match. With 0, it shows no places, says nothing matches, and offers to remove the price limit, if there is one, or change the category. It never adds places that don't match.
- [ ] **S1.5 A filter with missing data.** With a price filter on, a place with no known price is left out, and the app says how many were left out for that reason. With the filter off, the same place can appear, marked "price unknown". (Q3)
- [ ] **S1.6 The map is evidence.** The top 3 screen shows a pin for each friend's area and each place. Choosing a place shows every person's trip time. With no map, the list and everyone's times still work. No line is drawn between a person and a place.
- [ ] **S1.7 Honest times and credit.** The top 3 screen says the times are without traffic, and shows "© OpenStreetMap contributors".
- [ ] **S1.8 Categories.** Restaurants and "Games and activities" are offered. Games and activities can suggest a kart track, an arcade or karaoke, and each row says which. A category with fewer than 3 places is not offered. (Q8)
- [ ] **S1.9 Wrong input and no internet.** The app doesn't search with a blank name or a missing area. It allows at most 10 people. If the search can't reach the backend, it says so, keeps everything typed, and can retry. (Q11)

### Slice 2: accounts and saved plans

- [ ] **S2.1 Login needed.** A signed-out person cannot create, open or list saved plans.
- [ ] **S2.2 Plans are separate.** Organizer B cannot read, change or delete organizer A's plan, even by sending A's plan ID straight to the backend.
- [ ] **S2.3 Plans are saved.** After closing and reopening the app, a plan has the same names, areas, category, filters and suggested places.
- [ ] **S2.4 See more.** Declining the current places shows the next best matches in fair order. A declined place does not come back in that plan. When none are left, the app says so.
- [ ] **S2.5 Finalize any time.** The organizer can pick a final place when nobody has responded. The plan then shows that one place as final.

### Slice 3: friend link and response page

- [ ] **S3.1 Private, no account.** A friend opens the link and responds without logging in. No area, travel time, ferry mark or other person's answer appears on the page or in the data sent to the browser. Places are listed A to Z, not in fair order.
- [ ] **S3.2 A friend who can't come.** Before "I can't come", a silent friend shows as "no response". After it, the friend is removed from the calculation and the places match a new calculation without them. Places already declined stay out. If every friend drops out, the app still shows places for the organizer alone. (Q1)
- [ ] **S3.3 Answers about a place.** A friend can answer "Works for me" or "Not this place" for each place, change it, or clear it. The organizer sees who gave which answer. The place stays until the organizer replaces it with the next best match. If none is left, the app says so and keeps the place.
- [ ] **S3.4 A closed or expired link.** Once the plan is final or the start time has passed, a new response is refused and not saved, even if the page was already open. After the link expires, it shows only "This link has expired", with no names or places. (Q5)
- [ ] **S3.5 Two people with the same name.** If the organizer adds a second "Ana", the app asks for a different label, such as "Ana R.", before continuing. If two people respond as the same friend, the latest answer counts, and the organizer sees that the answer changed. (Q6)

### Slice 4: ratings and trending

- [ ] **S4.1 Live, never stored.** The organizer can see a Google rating and number of reviews for each suggested place, never on a screen with a non-Google map. After the lookup, no rating or review count is in our database.
- [ ] **S4.2 A failed lookup.** If the lookup fails, reaches its limit or finds nothing, the place still appears with "rating unavailable", never as 0 stars.
- [ ] **S4.3 Fairness comes first.** With the trending filter off, the same plan gives the same places in the same order with ratings on and with ratings failing.
- [ ] **S4.4 Trending filter.** With the filter on, only places with strong ratings, or a recent video with many views, are shown, still in fair order. A place just below both limits, or with no data, is left out. If the lookup fails, the app says trending can't be checked right now and offers results without it. (Q4)
- [ ] **S4.5 Videos are only shown.** YouTube videos appear beside a place. Adding or removing one never changes the fair order. With the trending filter off, it doesn't change which places appear either. A place with no video shows no empty box.

### Slice 5: website

- [ ] **S5.1 Clear purpose.** The first screen says what AHA does, that it covers Cebu, and that the app is on iPhone first.
- [ ] **S5.2 Download works.** The download button opens the AHA page on the App Store. Until that page exists, the site says "coming soon" and has no dead button.
- [ ] **S5.3 Android visitors.** An Android visitor is told the Android app isn't available yet, and is not sent to the App Store as if it would work.
- [ ] **S5.4 Privacy notice.** The notice opens in one tap from the website and from the friend response page, without an account.

## Not included

- Booking or payments
- Places outside Cebu province
- Accounts for friends
- GPS or exact addresses
- Live traffic
- An automatic trending score from TikTok or YouTube
- Android release, until iPhone works
- Photos and a place details screen, until we have a legal photo source

## Ideas for later

- Android release
- Better ferry times

## Answers used

The Manager decided these on 2026-12-27, except where it says **owner**. Hurveen can change any of them.

| # | Question | Answer | Needed by |
|---|---|---|---|
| Q1 | Does the organizer count as a traveller? | Yes. They add their own area like everyone else, or fairness ignores them | Slice 1 |
| Q2 | When are two trips tied? | Round to whole minutes, then compare. If the total ties too, order by a fixed place ID so results never shuffle | Slice 1 |
| Q3 | What does "affordable" mean, and what about unknown prices? | The organizer picks the most each person pays: Any, ₱200, ₱500 or ₱1,000. These match our price levels, and a place is shown only if its whole range fits. Leave out unknown prices and say how many | Slice 1 |
| Q4 | What counts as trending? | It is a filter, as Hurveen asked: strong ratings and reviews, **or** recent with many views. Ratings are checked live on a short list: start with 4.5 stars and 100 reviews. YouTube's rules stop the app from working out the second half from its API. Recommended: a person checks the video by hand; start with posted in the last 90 days and 50,000 views. All these numbers are starting guesses. **Owner:** choose how, and whether to pay for Google Maps so the map can stay visible. See ARCHITECTURE.md, "What the rules allow" | Slice 4 |
| Q5 | When does the link expire? | Require a start time before sharing. Responses close at finalizing or the start time. The page then shows only the final place until 24 hours after the start, then expires | Slice 3 |
| Q6 | How does a friend say who they are? | They pick their name from the plan's list. The organizer can undo a wrong "I can't come", since anyone with the link can respond | Slice 3 |
| Q7 | Which answers can a friend give? | For each place: "Works for me" or "Not this place". For the whole plan: "I can't come" | Slice 3 |
| Q8 | Which categories are in the first version? | Only those with at least 3 places in our data. Restaurants, Games and activities (games, karting, karaoke), Beaches and Attractions have enough now. Cafes appear by themselves at 3 | Slice 1 |
| Q9 | How does an organizer log in? | Email first. Add Google login only if people ask | Slice 2 |
| Q10 | How long is friends' data kept, and how is it deleted? | 30 days after the hangout, with a "Delete my data" button. A lawyer reviews this first (**owner**). See [PRIVACY.md](PRIVACY.md) | Slice 2 (storage), Slice 3 (button) |
| Q11 | How big can a group be? | 2 to 10 people, including the organizer. Slice 1 also accepts 1 | Slice 1 |
| Q12 | What number means AHA helped? | Measure the share of shared plans that reach a final place. Set a target after the first real groups | Release |
