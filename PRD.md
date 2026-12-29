# Product requirements: AHA

- **Problem:** a group wants to hang out, but the plan stalls because each person has a different distance, budget and interest, and one person does all the searching.
- **User:** the **organizer**, the one person who plans for the group. Friends only respond.
- **The one thing it must do:** suggest up to 5 outings in Cebu province that match what the group wants and are fair to travel to. An **outing** is 1 to 3 places visited in order, such as a mall and then a cafe.
- **How we'll know it helped:** a shared plan ends with a final place. The target number is not decided (Q12).

**Fair** means the outing whose longest travel is the shortest comes first. A person's travel is their trip to the first stop, plus the travel between stops. If two outings tie, the one with the lower total for everyone comes first. **One exception, for a friend who is very far away:** an outing moves below the others when its total for everyone is more than double the lowest possible total **and** at least 30 minutes more per person on average. It is moved down, never removed. The trip home isn't counted. All times are **without traffic**, and the app says so.

## Features in the first version

| Slice | What the user can do | How to check it works |
|---|---|---|
| 1. Top 3 | Enter names, areas, a category and filters, and get up to 3 fair places, with a map that shows why. No account; nothing is saved | S1 checks |
| 1B. Typed price and several stops | Type any price, choose 1 to 3 things to do in order, and get up to 5 outings | S1B checks |
| 2. Accounts and saved plans | Log in, save a plan, reopen it, see more outings, pick the final one | S2 checks |
| 3. Friend link and response page | Share a link. Friends respond in a browser without an account | S3 checks |
| 4. Ratings and trending | See live Google ratings and YouTube videos for the suggested places, and filter by trending | S4 checks |
| 5. Website | Learn what AHA does and get the iPhone app | S5 checks |

## Done means

Each check is answered yes or no. **(Q1)** points to the answer below that the check uses.

### Slice 1: top 3

These describe a plan with **one stop**. They must still pass after 1B. S1.4, S1.5 and S1.8 were updated for it.

- [ ] **S1.1 Fair order.** Two people have these trips in minutes: place A 20 and 50, place B 40 and 40, place C 10 and 40. The app shows C, then B, then A. (B and C tie on the longest trip, 40. C has the lower total.)
- [ ] **S1.2 One friend only, or everyone in the same area.** With one starting area, places are ordered by the shortest trip from it. Three people in that same area get the same places in the same order as one person. No error appears.
- [ ] **S1.3 A friend on an island.** When a trip needs a ferry, the result still appears, that trip is marked "needs a ferry", and the app says that ferry boarding and waiting aren't in the time and can add a lot. A trip with no ferry has no mark, including trips over the Mactan bridges.
- [ ] **S1.4 Fewer than 3 matches, or none.** With 2 matches, the app shows exactly 2 and says only 2 match. With 0, it shows no places, says nothing matches, and offers to remove the price, if there is one, or change what to do. It never adds places that don't match.
- [ ] **S1.5 A price with missing data.** With a price typed, a place with no known price is left out, and the app says how many were left out for that reason. With no price typed, the same place can appear, marked "price unknown". (Q3)
- [ ] **S1.6 The map is evidence.** The top 3 screen shows a pin for each friend's area and each place. Choosing a place shows every person's trip time. With no map, the list and everyone's times still work. No straight line is drawn between a person and a place (calculated roads: S1B.12).
- [ ] **S1.7 Honest times and credit.** The top 3 screen says the times are without traffic, and shows "© OpenStreetMap contributors".
- [ ] **S1.8 Categories.** Restaurants, Malls and "Games and activities" are offered. Games and activities can suggest a kart track, an arcade or karaoke, and each row says which. A category with fewer than 3 places is not offered. (Q8)
- [ ] **S1.9 Wrong input and no internet.** The app doesn't search with a blank name or a missing area. It allows at most 10 people. If the search can't reach the backend, it says so, keeps everything typed, and can retry. (Q11)

### Slice 1B: typed price and several stops

The examples use this made-up data. Ana and Ben start in different areas. Three malls are free to enter.

| Minutes | Ana | Ben | to cafe X (₱300) | to cafe Y (₱120) |
|---|---|---|---|---|
| Mall A | 10 | 40 | 5 | 20 |
| Mall B | 25 | 30 | 20 | 30 |
| Mall C | 45 | 45 | 2 | 1 |

- [ ] **S1B.1 One stop is unchanged.** Malls only gives B (30), A (40), C (45). For any single category with no price, the first 3 places and their order are the same as in slice 1, and up to 2 more follow, unless S1B.14 moves a place down.
- [ ] **S1B.2 Fair for the whole outing.** Mall then cafe gives A and X (45), C and Y (46), B and X (50). The shown time is the trip to the first stop plus the travel between stops. No two outings start at the same place.
- [ ] **S1B.3 Order of stops.** The stops are visited in the order they were picked, and each picked choice shows its number. Removing one renumbers the rest. Cafe then mall is a different search from mall then cafe.
- [ ] **S1B.4 One to three stops.** With nothing picked, the app can't search and says what is missing. With 3 picked, the others can't be picked, and the app says 3 is the most. The same category can't be picked twice. The backend refuses 0, 4 or repeated stops too. "Anything" is the only choice when it is picked (S1B.18).
- [ ] **S1B.5 Any price.** The person types the price; there are no fixed choices. It is for one person, for the whole outing. With ₱300, S1B.2's answer stays the same, because an outing that costs exactly ₱300 fits. With ₱299 the answer is C and Y (46), A and Y (60), B and Y (60, higher total).
- [ ] **S1B.6 Odd prices.** Empty means any price. 0 means free places only, and the app says so. The most is ₱99,999. "₱1,500" and "1,500" both mean 1500. "350.50" means 350, never 35050. The backend refuses a price below 0 or above 99,999.
- [ ] **S1B.7 Free is not unknown.** A free place shows "Free" and counts as ₱0. A place with no known price shows "Price unknown", never "Free" or ₱0. With a price typed, an outing with an unknown price is left out, and the app says how many places were left out.
- [ ] **S1B.8 The outing's price.** Each outing shows its price per person as "Up to ₱360 each in total", because most prices are the top of a range. If a price is missing, it shows the known part and says that a price is unknown. The app says that fares and ferries aren't included.
- [ ] **S1B.9 Nothing fits.** With ₱119, no outing is shown, and the app says the cheapest it knows is up to ₱120 each. It offers to change or remove the price, or change the stops. It never drops a stop by itself. If no price is known for a stop, it says that instead.
- [ ] **S1B.10 Up to 5 outings.** With 6 or more possible first places, the app shows exactly the 5 fairest. With 2, it shows exactly 2 and says why. It never repeats a first place to fill the list.
- [ ] **S1B.11 Ferries between stops.** If the travel between two stops needs a ferry, that part is marked "needs a ferry", and the app says that ferry boarding and waiting aren't in the time and can add a lot. A ferry between stops isn't shown as one person's own trip.
- [ ] **S1B.12 The evidence.** Choosing an outing shows each person's trip to the first stop, the travel between stops, and each person's total. The map shows every stop with its number in order. It may draw the calculated road from each area to the first stop and between stops, labelled "without traffic". Ferries and walks are dashed, and no straight line may look like a road. Without a line, that trip shows only its pins and time. With 2 or 3 stops, the app says the trip home isn't counted. All of it works without the map.
- [ ] **S1B.15 Honest about traffic.** Without a tap, the results say the times are without traffic and that they are by car, and that daytime trips in the city often take twice as long. No time is worded as a promise, such as "or less". A result within 5 minutes of number 1 says "About the same", and one more than 15 minutes longer says "Much farther". If every result is within 5 minutes, none is called "Fairest", and the app says once that they are all about equally fair. The order stays the same.
- [ ] **S1B.16 Directions.** Each stop of an opened outing offers directions in Waze, Google Maps or Apple Maps. The first choice is remembered on this phone and can be changed. The link holds only the destination, so the map app uses the phone's own location and AHA never learns it. It also works without that app. If a link fails, the app says so and asks again. AHA itself gives no turn-by-turn directions.
- [ ] **S1B.17 Send to chat.** An opened outing can be sent as plain text through the phone's share sheet: the stops in order, a Google Maps link for each, and the price per person. It never holds anyone's name, area, travel time, or that a friend needs a ferry. Closing the share sheet changes nothing.
- [ ] **S1B.18 Anything.** "Anything" searches one stop of any kind and can't be combined with picked categories. It shows the fairest place of each kind, fairest first, up to 5, so no kind appears twice. A typed price works as usual, and a kind where nothing fits is skipped. If no kind fits, the app says what the cheapest place costs. The backend refuses "anything" together with another category.
- [ ] **S1B.14 One friend far away.** Friends in Lahug, Banilad (Cebu City), Labangon and Bantayan who choose Beaches get Mactan Newtown Beach (29, 24, 34 and 229 minutes) above Bounty Beach (202, 197, 207 and 193). Exactly double, or 29 minutes more per person, does not move a place down. A place moved down is still shown if fewer than 5 others fit, and the app says why it is lower. The ferry line names everyone whose trip needs a ferry: only the Bantayan friend for Mactan Newtown, but all four for Bounty Beach. With today's places, Hermit's Cove comes first (77, 81, 68 and 205) and Bounty Beach is 7th, so it isn't shown: check its line with made-up data.
- [ ] **S1B.13 Kept.** After a failed search, or after going back to change something, the stops, their order and the typed price are still there.

### Slice 2: accounts and saved plans

Checked on 2026-12-30 with the local backend. S2.7 and S2.13 stay open until they are checked online: the local login server doesn't limit wrong codes, and the request limit is off until then.

- [x] **S2.1 Login needed.** A signed-out person cannot save, open, list, change or delete saved plans, in the app or straight at the backend. Getting suggestions still needs no account.
- [x] **S2.2 Plans are separate.** Organizer B cannot read, change or delete organizer A's plan, even by sending A's plan ID straight to the backend. The answer is the same as for a plan that doesn't exist.
- [x] **S2.3 Plans are saved.** After closing and reopening the app, a plan has the same title, names, areas, stops in order, price and declined places. It has the same suggested outings, unless our place data changed.
- [x] **S2.4 See more.** "See more" declines the first place of each shown outing. The organizer can also decline any one place, such as only the cafe. Up to 5 of the next best outings appear in fair order, and a declined place does not come back. If nothing would be left, the app says so and keeps what is shown. "Start again from the fairest" brings back the first answer.
- [x] **S2.5 Finalize any time.** The organizer can pick a final outing when nobody has responded. The plan then shows all its stops, in order, as final. The organizer can undo it. An outing that is no longer suggested can't be made final, and the app shows the current ones.
- [x] **S2.6 Login by code.** A new or returning person types an email, gets an 8-digit code without a link, and is logged in. The code also works when pasted with spaces, and when it starts with 0. The app doesn't show whether the email already had an account.
- [ ] **S2.7 A code that doesn't work.** A wrong, used or expired code (after 10 minutes) gives "That code is wrong or has expired", and the person can try again, ask for a new one or change the email. A new code can be asked for after 60 seconds, and then only the newest works. After too many tries, the app says to wait.
- [x] **S2.8 Nothing lost while logging in.** If the app is closed while the person reads the email, the plan they were saving is still there. It is gone from the phone after saving, after choosing to log out, or after 1 day.
- [x] **S2.9 Saving once.** Tapping save twice, or losing internet while saving and trying again, gives exactly one plan. If saving fails, the app says so and keeps everything.
- [x] **S2.10 Names.** Saving asks for the organizer's own name and a title. Two people called "Ana", " ana" or "ANA" must get different names first. The app says which name repeats. The backend refuses it too.
- [x] **S2.11 A place that closes.** A closed place no longer appears in an open plan. If it is in a final outing, the outing stays and says the place may have closed.
- [x] **S2.12 Deleting plans.** The organizer can delete a plan after one confirmation. Its names, areas and declined places are gone. A plan also ends 30 days after its last change, or after the organizer last chose to keep it, not on day 29, and it shows that date. From slice 3 this is for plans that were never shared. A shared plan ends 30 days after its start time. From then on nobody can open it, even if the daily clean-up is late.
- [ ] **S2.13 Request limits.** After 300 changing requests from one address in 5 minutes, the next is refused, and the app says to wait. Another address still works. The stored addresses are gone within about a day.
- [x] **S2.14 Deleting the account.** In the app, after one confirmation, the login, plans, names and areas are gone. A second phone that was still logged in can't read or save anything. The same email can start again with an empty account.
- [x] **S2.15 Unfinished accounts.** An email that never entered its code is deleted after 1 day. One that did stays.
- [x] **S2.16 Copying a plan.** "Change people or stops" fills the form with the plan's people, stops and price. Saving makes a new plan, and the old one stays the same.
- [x] **S2.17 Far friend after a decline.** Four people have these trips in minutes: P 10, 10, 10 and 100 (total 130); Q 90 each (total 360); R 50, 50, 50 and 105 (total 255). The order is P, R, Q, because Q is more than double P's total and 57 minutes more per person. After P is declined, the order is Q, R, because Q is no longer more than double the lowest total still possible. "Start again from the fairest" gives P, R, Q.

### Slice 3: friend link and response page

- [ ] **S3.1 Private, no account.** A friend opens the link and responds without logging in. No area, travel time, ferry mark or other person's answer appears on the page or in the data sent to the browser. Outings are listed A to Z by their first place, not in fair order. The travel between stops and the lines on the map aren't sent either. The page shows the organizer's name, the start time and the town of each place, and has no map. For an "Anything" plan, the friend sees places of different kinds, also A to Z.
- [ ] **S3.2 A friend who can't come.** Before "I can't come", a silent friend shows as "no response". After it, the friend is removed from the calculation and the outings match a new calculation without them. Places already declined stay out. If every friend drops out, the app still shows places for the organizer alone. The organizer can also mark a friend as not coming, and undo it, while the plan isn't final. (Q1)
- [ ] **S3.3 Answers about a place.** A friend can answer "Works for me" or "Not this place" for each stop, change it, or clear it. A place that is in two outings has one answer. The organizer sees who gave which answer. The outing stays until the organizer declines a place in it. If no other outing is left, the app says so and keeps it.
- [ ] **S3.4 A closed or expired link.** Once the plan is final, or from the exact start time, a new response is refused and not saved, even if the page was already open. A closed page shows every stop of the final outing, or "This plan is closed", and a friend can still delete their data. After the link expires, it shows only "This link has expired", with no names or places. (Q5)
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
- Editing or renaming a saved plan, passwords, and opening saved plans offline
- GPS or exact addresses
- Live traffic
- The trip home, opening hours, and how long to stay at each stop
- Two stops of the same category, or the app choosing the best order of stops
- A price for each stop, and fares or ferry tickets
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
| Q3 | What does "affordable" mean, and what about unknown prices? | The organizer types the most each person pays for the whole outing, not for each stop, in whole pesos. Hurveen confirmed this. Each place has one price: what a normal visit costs. When a source gives a range, we use the top of it, so the limit is safe. Leave out unknown prices and say how many | Slice 1B |
| Q4 | What counts as trending? | It is a filter, as Hurveen asked: strong ratings and reviews, **or** recent with many views. Ratings are checked live on a short list: start with 4.5 stars and 100 reviews. YouTube's rules stop the app from working out the second half from its API. Recommended: a person checks the video by hand; start with posted in the last 90 days and 50,000 views. All these numbers are starting guesses. **Owner:** choose how, and whether to pay for Google Maps so the map can stay visible. See ARCHITECTURE.md, "What the rules allow". With several stops, every stop must be trending, and the limit on lookups stays the same | Slice 4 |
| Q5 | When does the link expire? | Require a start time before sharing. Responses close at finalizing or the start time. The page then shows only the final outing, and the names after a tap on "Delete my data", until 24 hours after the start. Then it expires. The start time is first asked for when sharing, at most 90 days ahead. The organizer can change it until the link expires, and the link stays the same | Slice 3 |
| Q6 | How does a friend say who they are? | They pick their name from the plan's list. The organizer can undo a wrong "I can't come", since anyone with the link can respond, and can mark a friend as not coming | Slice 3 |
| Q7 | Which answers can a friend give? | For each place: "Works for me" or "Not this place". For the whole plan: "I can't come" | Slice 3 |
| Q8 | Which categories are in the first version? | Only those with at least 3 places in our data. Restaurants, Games and activities (games, karting, karaoke), Cafes, Beaches and Attractions have enough. Malls join in 1B | Slice 1 |
| Q9 | How does an organizer log in? | Email with an 8-digit code. Add Google login only if people ask | Slice 2 |
| Q10 | How long is friends' data kept, and how is it deleted? | 30 days after the hangout starts, or after the last change when there is no start time. In slice 2 it is always the last change, or when the organizer last chose to keep it. Friends get a "Delete my data" button. A lawyer reviews this first (**owner**). See [PRIVACY.md](PRIVACY.md) | Slice 2 (storage), Slice 3 (button) |
| Q11 | How big can a group be? | 1 to 10 people, including the organizer. Sharing needs at least 1 friend | Slices 1 to 3 |
| Q12 | What number means AHA helped? | Measure the share of shared plans that reach a final place. Set a target after the first real groups | Release |
| Q13 | Who decides the order of stops? | The organizer, by the order they pick them. "Mall, then cafe" is a plan, not a list. To change it, "Make 1st" or "Make 2nd" swaps a stop with the one before it | Slice 1B |
| Q14 | Why can't two outings start at the same place? | Otherwise the 5 answers could be one mall with 5 cafes, which isn't much of a choice. The price is that a group may see fewer than 5 | Slice 1B |
| Q15 | Is the trip home counted? | No. We don't know when or how people go home, and one stop doesn't count it either. The app says so with 2 or 3 stops | Slice 1B |
| Q16 | What does a mall cost? | Free to enter, so ₱0. What people buy there isn't counted, because nobody can know it | Slice 1B |
| Q17 | Can stops be on different islands? | Yes. Long travel already puts them low in the list, so they are marked and never hidden | Slice 1B |
| Q18 | Can a final outing be changed? | Yes. The organizer can undo it. In slice 3, that opens responses again until the start time | Slice 2 |
| Q19 | Can a saved plan be edited? | Not yet. It can be copied into a new plan | After slice 3 |
