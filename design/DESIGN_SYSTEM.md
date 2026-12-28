# AHA design system

Light theme only. iPhone first, Android later from the same Expo code. `tokens.json` holds the values, and [screens.html](screens.html), [screens-1b.html](screens-1b.html) and [screens-s2.html](screens-s2.html) are built from them. If they ever differ, `tokens.json` wins. For choosing and results, follow `screens-1b.html`. For Home, login, saved plans and the account, follow `screens-s2.html`. `screens.html` still shows slice 1's three results.

**The idea:** a departure board for a night out. One row per place, one big number, everything else quiet. The map is the proof.

## Three colours with a meaning

| Colour | Means | Never used for |
|---|---|---|
| Green | Fairest, chosen, or the main button | Decoration |
| Clay (`person`) | A person, whoever has the longest trip, and "Much farther" or "More in total" with its icon | Other place details, or errors |
| Ink | Places and text | |

Blue is only for ferries. Red is only for "I can't come", errors, and a choice that can't be undone. A word or icon always says the same thing as the colour.

## Colours

| Token | Value | Use |
|---|---|---|
| `surface` | #FFFFFF | Background |
| `surfaceMuted` | #F3F6F4 | Quiet areas, map error, area field |
| `line` | #DCE3DF | Dividers, loading shapes, disabled button |
| `lineStrong` | #74817A | Outline of chips and buttons |
| `ink` | #14201B | Text, big numbers, place pins |
| `inkMuted` | #4E5A54 | Support text, place pins not chosen |
| `green` | #0E5E3F | Main button, "Fairest", chosen pin and row outline |
| `greenPressed` | #0A4730 | Main button while pressed |
| `greenTint` | #E6F2EB | Chosen row |
| `onGreen` | #FFFFFF | Text on any dark fill |
| `person` / `personTint` | #8F3213 / #FFE4D6 | People on the map, initials, longest trip |
| `ferry` / `ferryTint` | #184F70 / #E2EFF6 | "Needs a ferry" |
| `danger` / `dangerTint` | #A3261F / #FBE9E7 | "I can't come", errors, deleting |
| `mapLand` / `mapSea` / `mapCoast` | #F6F7F2 / #D9E8EC / #B4CAD0 | Plain background behind the map, and the stand-in map in `screens.html`. Apple Maps can't be recoloured |

### Contrast, calculated with the WCAG formula

Targets: 4.5 for text, 7 for big numbers, 3 for control outlines.

| Text on background | Ratio |
|---|---|
| Big number: `ink` on `surface` | 16.77 |
| Big number: `ink` on `greenTint` (chosen row) | 14.59 |
| `inkMuted` on `surface` / `surfaceMuted` / `greenTint` | 7.21 / 6.62 / 6.27 |
| `inkMuted` on `line` (disabled button) | 5.52, the lowest in the design |
| `green` on `surface` | 7.80 |
| `onGreen` on `green` / `greenPressed` | 7.80 / 10.73 |
| `onGreen` on `ink` / `inkMuted` | 16.77 / 7.21 |
| `person` on `surface` / `personTint` | 7.97 / 6.58 |
| `onGreen` on `person` | 7.97 |
| `ferry` on `ferryTint` | 7.49 |
| `danger` on `surface` / `dangerTint` | 7.36 / 6.28 |
| `onGreen` on `danger` | 7.36 |
| `lineStrong` on `surface` (outline) | 4.07 |

Big numbers stay `ink` when a row is chosen. Green on `greenTint` is 6.79, under the target of 7.

## Type

**Plus Jakarta Sans**, from `@expo-google-fonts/plus-jakarta-sans`, weights 500 and 700 only. It is friendlier than a transport font. Its font file contains the ₱ sign and equal-width digits. Figtree, Onest, Albert Sans and Instrument Sans have no ₱, and Hanken Grotesk has no equal-width digits.

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 32 / 38 | 700 | Home headline |
| `bigNumber` | 32 / 34 | 700, `tabular-nums` | Longest trip |
| `bigUnit` | 15 / 34 | 700 | "min", "h", "m" |
| `title` | 22 / 28 | 700 | Sheet, empty screen and web page titles |
| `tileNumber` | 18 / 22 | 700, `tabular-nums` | One person's trip |
| `name`, `button` | 16 / 20 | 700 | Place name, person, screen title, button |
| `evidenceTitle` | 15 / 20 | 700 | Sentence at the top of the evidence |
| `pinNumber` | 15 / 15 | 700 | Number in a place pin |
| `body` | 15 / 22 | 500 | Paragraphs |
| `support` | 13 / 18 | 500 (700 on answer buttons, chips and links) | Price and area, helper text |
| `label` | 12 / 16 | 700 (500 under a screen title and on map notes) | Column titles, tags, pins. Nothing is smaller |

**Times:** under 60 minutes, "35 min". From 60, "1h 15m". The column title is "Longest trip, without traffic", or "Longest travel, without traffic" with 2 or 3 stops. The word "about" sits in the evidence sentence. These are times on empty roads, so never promise an arrival time.

- **Say how far off they can be.** In Metro Cebu, daytime trips often take about twice as long, and rush hour longer. This is an estimate from several sources, not a measurement, so keep "often" and "about".
- Don't write "or less", "at most" or "nobody travels over" about a time. Put "empty roads" or "without traffic" right beside a time in a sentence.

## Space, shape and size

| Group | Values in points |
|---|---|
| Space | `xs` 4, `sm` 8, `md` 12, `lg` 16 (screen edge), `xl` 24, `xxl` 32 |
| Radius | `tag` 6, `small` 8 (pins, person tiles, area field), `control` 14, `sheet` 20 (top corners), `full` 999 |
| Touch | 48 normally, never under 44 |
| Fixed sizes | Button 52, screen bar 48, column titles 24, list row 56, choice row 64, time column 104, person tile 54 |
| Place row | 96. On screens under 700 tall, 88 |
| Pins | Place 28, or 22 when another place is chosen. Person 24 tall |

**Safe areas:** read them from the device, never hard-code them. The screens show 59 at the top and 34 at the bottom. Backgrounds and the map run under the home indicator. Buttons and text don't.

## Icons

Material Community Icons from `@expo/vector-icons`, 24 in controls and 16 beside text.

| Use | Name | Use | Name |
|---|---|---|---|
| Restaurants | `silverware-fork-knife` | Back | `chevron-left` |
| Malls | `shopping-outline` | Price too low, no match | `cash-off` |
| Games and activities | `bowling` | Filters (gone from slice 2) | `tune-variant` |
| Bigger map | `arrow-expand` | Smaller map | `arrow-collapse` |
| Row can open, is open | `chevron-down`, `chevron-up` | Much farther | `alert-circle-outline` |
| Beaches | `beach` | Close | `close` |
| Attractions | `binoculars` | Chosen, saved | `check` |
| Cafes | `coffee-outline` | Needs a ferry | `ferry` |
| Works for me | `party-popper` | Not this place | `thumb-down-outline` |
| I can't come | `calendar-remove-outline` | Map failed (later) | `map-marker-off-outline` |
| Account | `account-circle-outline` | Plan options | `dots-horizontal` |
| What we store | `lock-outline` | Offline, or a list failed | `wifi-off` |
| May have closed, deleted soon | `alert-circle-outline` | Opens a plan | `chevron-right` |

## Motion

All movement uses the curve `easeOut` (0.2, 0, 0, 1). A tap always works during an animation.

| Token | ms | What moves |
|---|---|---|
| `press` | 100 | A button darkens or a row tints |
| `fade` | 150 | Text changes, map appears |
| `evidenceIn` / `evidenceOut` | 240 / 180 | The evidence opens or closes under its row |
| `mapCamera` | 300 | The map moves to fit friends and the chosen place |
| `reorder` | 300 | Rows slide to a new order after a change |
| `pulse` | 1200 | Loading shapes, 100% to 55% opacity and back |

With Reduce Motion on, use a `fade` for everything, jump the map camera, and stop the pulse.

## Results screen, up to 5

From top to bottom: screen bar, why place 1 is first, column titles, a list that scrolls, then the map. **The map never scrolls away**, so choosing any row shows it on the map at once.

| Fixed heights | 390 x 844 | 360 x 640 |
|---|---|---|
| Why line | 44 (62 with the longer sentence) | the same |
| Row, 1 or 2 stops | 96 | 88 |
| Row, 3 stops | 108 | 108 |
| Map, at least | 248 | 200 |
| Rows in view, 1 stop / 3 stops | 4.4 / 3.9 | 3.4 / 2.8 |

- The map's height includes the space under the home indicator. With few results it grows to fill what the rows don't need.
- These heights cut the last row on purpose, so people see there is more. Don't round them to whole rows.
- E1 adds `outingRow: 108`, `resultsMap: 248` and `resultsMapCompact: 200` to `tokens.json` and `theme.ts` in one commit, because a test compares them.
- **Rows don't wait for the map.** Draw them as soon as the results arrive.
- **Bigger map:** a 44-point button in the map's top right corner. The map then fills the list's space, with only the chosen row above it, if there is one. The same button, or the system back action, returns to the list where it was.

### Title and why line

Call a row **far** when it is labelled "Much farther" or "More in total" (see "Difference label").

| Case | Title |
|---|---|
| No far rows | "5 fair places", "3 fair outings" |
| Some far rows | "3 fair places, 2 much farther", "1 fair place, 4 much farther" |
| One result | "1 place fits". With several stops: "1 outing found", because only the quickest outing from each first stop is shown |

| Case | Why line, in bold |
|---|---|
| Normal | "Fairest means the longest trip is the shortest." With 2 or 3 stops, "travel" replaces "trip" |
| A shown row has a shorter longest trip than a row above it | "Fairest means the longest trip is the shortest, unless the group travels far more in total." Takes 2 lines |
| 1 and 2 have the same longest trip | "1 and 2 tie on longest trip. 1 is less in total." If the totals tie too: "1 and 2 are equally fair." |
| All shown results are within 5 minutes, and none was moved down | "All about equally fair. Pick the one you like." It replaces every other line here except "One result" |
| Only the organizer is going | "Fairest means your shortest trip." |
| One result | "Only 1 place fits, so there's nothing to compare." With several stops: "Only 1 starting place fits, so we show its quickest outing." |

Under it, in `inkMuted`, always: "By car. Daytime in the city often takes twice as long." This is the only place that says "by car". The full line is in the evidence.

**Column titles:** "Tap to see all times" on the left, and "Longest trip, without traffic" on the right.

### Row

| Part | Rule |
|---|---|
| Number | Same shape, number and colour as its map pin. A chevron under it shows the row opens |
| Tags | "Fairest" on row 1, unless it is the only result or all are about equally fair. "Needs a ferry" when anyone needs one. On a far row, one tag says both: "Much farther, ferry" |
| Name, 1 stop | 2 lines at most, then "..." |
| Names, 2 or 3 stops | One line each, in order: category icon, then the name in `support` bold. Cut at the end if needed. The evidence has the full name |
| Price | See "Prices". With 1 stop: category icon, price, area. The area can be cut, the price can't. In Games and activities, the kind comes first |
| Time | The longest trip, still the biggest thing, then "Ben's trip", "Ben's travel" or "Your trip" |
| Difference label | The third line under the time, on every row except 1 |

A pressed row is `greenTint`. A chosen row is `greenTint` with a 2-point `green` outline and a `green` number.

### Difference label

Compare the row's longest trip with row 1's. Check from the top and use the first match.

| Case | Under the time | Tag |
|---|---|---|
| Moved down by the API, and someone's trip is shorter than at 1, or the longest trip is at most 15 min longer | "avg +2h 01m": the extra minutes per person, on average. Leave it out at 15 or less | "More in total" |
| Over 15 min longer | "+20 min" | "Much farther" |
| 6 to 15 min longer | "+12 min" | None |
| 0 to 5 min longer | "About the same". Nothing when all are, because the why line says it once | None |

Keep the 5-minute limit: in the travel time check, 18 of 20 test groups had place 2 within 5 minutes of place 1.

- The tags have an icon and words, in `person` on `personTint`, so they don't rely on colour. The label under the time turns `person` too.
- **Never show a minus, or "Same", on a row that was moved down.** Its longest trip can be shorter than row 1's.
- The average is (this row's total minus row 1's total) divided by the number of people, rounded.
- Don't add a range such as "Everyone: 5–15 min" to the row. It would be a sixth thing to read, and the evidence shows each person.

### Evidence

It opens **under its own row**, inside the list. Rows keep their size, and the ones below move down. Only one is open at a time. The list then scrolls just enough to show the row and all its evidence. If both don't fit, show all of the evidence and let the top of the row be cut.

1. **Title**

| Row | Words |
|---|---|
| 1, with 1 stop | "Longest trip: about 35 min on empty roads". One person: "Your trip: about 15 min on empty roads" |
| 1, with 2 or 3 stops | "Longest travel: about 49 min, empty roads". One person: "Your travel: about 49 min, empty roads" |
| Others | "About 6 min longer than place 1" |
| Same longest trip as 1, not moved down | "Same longest trip as place 1, more travel in total" |
| "More in total", and everyone else is over 15 min longer | "Shorter for Ben, but much longer for everyone else" |
| "More in total", other cases where someone gains | "Shorter for Ben, but much more travel for the group" |
| "More in total", nobody gains | "Much more travel for the group than place 1" |

Name one or two people who gain, then use "3 people".

2. **Second line**

| Row | Words |
|---|---|
| 1, with 1 stop | "Longest at the others: 41 min to 1h 22m." One time if they are all the same. Never join them with "and" |
| 1, when a lower row has a shorter longest trip | "Some lower places have a shorter longest trip, but add much more travel for the group." |
| "More in total" | "About 2h 01m more per person, on average." |
| Others, with 1 stop | "Ben's trip is the longest, 41 min." |
| All rows with 2 or 3 stops | "The trip home isn't counted." On a "More in total" row, add the average line under it |

3. **With a ferry**, in `ferry`: "Ben's time leaves out ferry boarding and waiting, which can add a lot. Ferry fares aren't in the price." For several people: "3 people's times leave out". When the ferry is between stops: "These times leave out".
4. **With 2 or 3 stops:** numbered stops with full names. Stop 1 says "each person's own trip". The others say "+ 5 min". A ferry is marked on its own part, never on one person.
5. **People:** one tile each, longest first. With several stops, add a sum such as "35 + 14": their own trip is the dark part of the bar, and the travel everyone shares is the lighter part. The sum may take 2 lines, and all tiles stay the same height. With no shared travel, hide the sum. With over 5 people, one line scrolls sideways. With 1 stop on a tall phone, use 2 lines instead.
6. **Last line**, in `inkMuted`, on every row: "Empty-road times. In Metro Cebu, daytime trips often take about twice as long, and rush hour longer."

It never depends on the map.

**Under the evidence**, for the organizer to act on:

- **Each stop:** its name (numbered with 2 or 3 stops), a "Directions" text link with a 44-point touch area, and under them `price_note` in `inkMuted`. Never cut the note, because its end can change the price. Leave it out when there is none.
- **Directions** opens the phone's own sheet: Waze, Google Maps, Apple Maps, Cancel. If it fails: "Couldn't open Waze", "Try another map app."
- **"Send to chat"**, a second button, opens the share sheet with plain text. If it fails: "Couldn't open the share sheet", "Try again."

### Map and pins

- **Place pin:** a square with its number, standing above a dot on the exact spot. With several stops, it marks where the outing starts, so there are at most 5 pins.
- **Person pin:** a rounded label just below a soft circle. The circle says "around here", not an address. Labels go below and place pins go above, so they cover each other less. A label that would be covered moves to the nearest free space around its circle.
- **Nothing chosen:** names only. Fit every friend and result.
- **1 stop chosen:** only its pin stays, in `green`. **2 or 3 stops chosen:** its stops are round `green` numbers. The other results leave the map in both cases.
- **Trip times on people:** in the small map, only the longest. In the bigger map, everyone's. The evidence lists them all.
- **Round numbers are stops, square numbers are results.** Never mix them.
- **Never draw a line** between stops, or between a person and a place. It would look like a route we don't have.

**When pins are close:**
1. Results closer than 22 points share one pin with every number: "1, 3", or "1–3" for three or more in a row. It stands on the lowest number's spot. Stops of a chosen outing do the same under 26 points.
2. Pins that only overlap are not moved. Stack them so the lowest number is on top: 1, then 2, down to 5. All of them sit above people. The longest trip's label sits above the other labels.
3. People in the same area share a label, "Gia + Migs". Areas closer than 22 points (26 when chosen) say "3 people". Never merge the longest trip.
4. From 7 areas, use initials, two letters if they clash.
5. Work these out again after zooming. Merged pins separate in the bigger map or when zooming in.

In central Cebu, "1–4" on one pin is normal in the small map. The list tells them apart.

- The top of the map has one `label` line: "Shown by area · © OpenStreetMap contributors". It opens openstreetmap.org/copyright. Keep it clear of the bigger map button. With large text it sits above the map, never over it. Also keep Apple's own logo and legal link visible above the home indicator.
- The hand-drawn map in the screens is not part of the app.

### States

| State | What changes |
|---|---|
| Loading | Row shapes with one grey line per stop, no numbers and no count. "Checking how far everyone travels" takes the why line's place |
| Map slow | Plain `mapSea` background, then the map fades in |
| Map failed (not built: the map library reports no tile error) | Rows and evidence still work |
| Offline during a search | The search failed layout, with "You're offline". Results already on screen stay usable |
| 1 to 4 results | Looks normal. The title counts them. With several stops, a quiet line ends the list: "That's every starting place that fits, each with its quickest outing." With only one result, it ends after "fits". With 1 stop: "That's every place that fits." No warning colour or icon |
| Some left out | Last in the list: "6 places left out, price unknown", with "Change filters". It counts places, not combinations. In a saved plan, leave out the link |
| Price too low | "No outing for ₱300 or less each", then "The cheapest one we know with these stops is up to ₱360 each in total." Buttons: "Allow up to ₱360 each", "Remove the price", "Change stops" |
| A stop has no known prices | "No known prices for Games and activities". Buttons: "Remove the price", "Change stops" |
| A stop has no places | "No places for Beaches". Button: "Change stops" |
| Search failed | "We couldn't check the places", "Try again". Everything entered is kept |

Never drop a stop to make something fit.

## Outings: 1 to 3 stops and a typed price

Drawn in [screens-1b.html](screens-1b.html), which replaces the category screen in `screens.html`.

### Choose screen

- **Order:** Malls, Restaurants, Cafes, Games and activities, Beaches, Attractions. The list never moves, so a second tap can't hit the wrong row.
- **Picking:** each tap gives the next number, shown in a round green badge with "1st stop" under the name. Tap again to remove, and the rest renumber.
- **Reordering:** the 2nd and 3rd stops have "Make 1st" and "Make 2nd", which swap a stop with the one before it. The button is separate from the row, at least 44 tall, with 8 between them.
- **At 3:** other rows turn `surfaceMuted` and can't be picked. The top line says "That's 3, the most. Tap one to remove it."
- **Above the main button:** "Malls, then Cafes". The button says "Find fair places" for one stop and "Find fair outings" for more. Never promise a number.
- Rows are 64 at least and grow when a name wraps.

**Price field:** "Most per person, in total", optional, 52 tall, with ₱ in front. Empty shows "Any price".

| Case | What happens |
|---|---|
| Empty | "The most each person pays for the whole outing, not each stop. Fares, ferries and shopping aren't included." |
| Any amount from ₱100 | "For the whole outing, not each stop. Fares, ferries and shopping aren't included. Unknown prices are left out." |
| 1500, "1,500" or "₱1,500" | Shows 1,500 |
| "350.50" | 350. Cut at the first "." before removing anything else, or it becomes 35050 |
| Letters | Ignored |
| A "-", as in "300-500" or "-50" | The whole text is ignored, and the last price stays |
| 0 | "₱0 shows only free outings." |
| 1 to 99 | "₱50 for the whole outing is low, so few or none may fit." Only after typing ends, because 500 starts as 5. Searching still works |
| Over 99,999 | Keeps the last valid number: "₱99,999 is the most you can type." in `danger`, until the next change or the end of typing |
| X | Clears the price and keeps the keyboard open |

Use the number keyboard. It has no close key on iPhone, so show "Done" beside the label while typing. The page scrolls to keep the field and its hint in view, and the main button sits above the keys.

### Prices

`price_pesos` is usually the top of a place's range, so a price is a "most", never an "about".

| Case | Words |
|---|---|
| All prices known, 2 or 3 stops | "Up to ₱360 each in total" |
| One stop | "Up to ₱460" |
| Some unknown | "Up to ₱300 + 1 price unknown", adding the known stops only |
| Nothing known, or the known ones are all free | "1 price unknown" with several stops, "Price unknown" with one |
| Everything ₱0 | "Free", or "Free to enter" if a stop is a mall |
| Needs a ferry | "Up to ₱1,350 each + ferry fare". With one stop: "Up to ₱160 + ferry" |

An unknown price is never ₱0 and never "Free".

### Results with VoiceOver and large text

| Part | Read as |
|---|---|
| Choice row | "Malls, stop 1 of 3", a checked checkbox. "Make it 1st" is also a VoiceOver action. After a change, announce the new order |
| Full, not picked | "Beaches, dimmed. 3 is the most." |
| Price field | "Most per person for the whole outing, in pesos, optional" |
| Outing row | "1, fairest. Stop 1, Ayala Center Cebu. Stop 2, Coffee Bear. Stop 3, SM Bowling, SM City Cebu. Longest travel, without traffic, about 49 minutes, Dea. Up to 360 pesos each in total." |
| Other rows | Add the difference after the time: "12 minutes longer than place 1", or "Much farther, 20 minutes longer than place 1" |
| Moved-down row | "2. Bounty Beach. More travel for the group: about 2 hours 1 minute more per person than place 1, on average. Longest trip, without traffic, about 3 hours 27 minutes, Cai." |
| Open or closed row | Button, expanded or collapsed. Opening it moves focus to the evidence title |
| Bigger map button | "Show a bigger map" and "Back to the list" |
| Unknown price | "Up to 300 pesos each, plus 1 price unknown." |
| Ferry part | "Stop 2, Santiago Bay. 2 hours 45 minutes from stop 1, by ferry, without boarding or waiting." |
| Person tile | "Dea, 49 minutes in total, longest. 35 minutes to stop 1, then 14 minutes between stops." |

From 1.4 times text size, the time moves under the names, names are never cut, and "Make 1st" moves under the words. The small map gives way to a "Show the map" button at the bottom, which opens the bigger map.

## Accounts and saved plans

Drawn in [screens-s2.html](screens-s2.html). No new tokens.

**What needs a confirm:** only what can't be undone. Red is on the button that does it, never on the way there, except "Delete this plan" and "Delete account".

| Action | Confirm? |
|---|---|
| Decline, see more, make final, log out | No |
| Undo final | Only if one of its places may have closed: "You can't pick it again, because Coffee Bear may have closed." |
| Start again from the fairest | Yes, in green: "Bring back all 5 declined places?" |
| Delete a plan, delete the account | Yes, in red, ending with "This can't be undone." |

### Home

A 48-tall green text link under "Start a plan": "Log in to open saved plans", or "Saved plans" when logged in. A plan that isn't saved yet has a card above the button, with "Finish saving". It opens the code screen while the last code can still work (10 minutes), or else the save form.

### Saving

"Save" replaces the filters icon on the results, because that icon did the same as Back. A full "Save this plan" button ends the list. Then: **save form, email, code, saved.** Logged in, the form is the only step.

| Screen | Rules |
|---|---|
| Save form | Title filled in from the stops. "Your name" is filled in after the first time. Always shows: "We store everyone's names and areas with the plan, and delete them 30 days after its last change, or after you last chose to keep it." Two friends with one name: a field for each of them only, labelled "Ben, from Talisay" |
| Email | The same words for everyone, and the same next screen, so it never shows whether an email has an account. Say "If you're new, this also makes your account." Check the address after the tap, not while typing |
| Code | **One field, never six boxes.** Number keyboard, `textContentType="oneTimeCode"`, `autoComplete="one-time-code"`. Keep it as text, because a code can start with 0, and remove pasted spaces. The sixth digit sends it, and the plan then saves by itself |

- Wrong, used and expired codes share one message, and the field empties: "That code is wrong or has expired. Only the newest code works."
- "New code in 0:42" becomes "Send a new code" after 60 seconds. Work the time out from when the code was sent, so it survives closing the app.
- Too many tries: "Wait 5 minutes, then ask for a new code." The field is off until then.
- Logged in, but saving failed: go back to the form, never to the code, which is used up. Same words as any failed save: "Trying again won't make two plans."
- Every error says what is kept: "Your plan is kept on this phone." Leave that out when someone is only opening saved plans.

### Saved plans

Newest change first. Each row has the title, the stops and price, and "Will be deleted on Jan 27". At 3 days or less: bold with an icon, "Will be deleted in 2 days, on Dec 30". A final plan has a green "Final" tag. Top line: "Plans are deleted 30 days after their last change. Opening one doesn't count." The account icon is on the right.

### One saved plan

The results screen, with the plan's title in the bar and `dots-horizontal` for the options. The organizer is still called "You". All results rules apply, plus:

| Part | Rule |
|---|---|
| Open row | Ends with "Make this final" and "Decline a place", each 48 tall. With several stops, "Decline a place" asks which one. With 1 stop, the button says "Decline this place" and does it at once |
| End of the list | "None of these, see more", with what it does above it: it declines the first place of each. With one result: "Not this one, see more" |
| After a decline | A strip "5 places declined", with "Start again from the fairest". The tag becomes "Fairest left", and the why line "Fairest of what's left, after your declines." |
| Nothing left | The rows stay, and the button is off: "No more outings fit. These are the last ones." It turns on again after any change |
| One place can't be declined | A strip: "Nothing would be left without Coffee Bear, so it stays." |
| Final | One row, always open, with a check for its number, no "Fairest" and no comparison. The map shows its stops. Strip: "Final outing", "Undo final" |
| A place may have closed | A second strip: "Coffee Bear may have closed. Check before you go." |
| Outing no longer there | A strip over the new rows: "That outing isn't available any more. Here are the current ones." |
| Options | "Change people or stops", "Start again from the fairest" (only after a decline), "Keep 30 more days", "Delete this plan" |
| Change people or stops | Opens the form, filled in. A strip on every step: "You're changing a copy. The saved plan stays the same." The new title adds "(copy)". If another unsaved plan would be lost, ask first |
| Plan is gone | "This plan isn't here any more." The same for a deleted plan and someone else's |

While a change is saving, show a spinner on the tapped button and keep the rows. If it fails, keep the rows and use a strip: "Not changed. Try again." For too many changes: "Too many changes. Wait 5 minutes."

### Account

The email, "Log out", and "Delete account" alone at the bottom. Say "nothing was deleted" only when the phone is offline before sending. If the answer never came: "We couldn't tell if it was deleted. Try again." An answer of `signed_out` on that retry means it worked. Home then says "Your account and saved plans are deleted."

If a login stops working anywhere: "You're logged out", with "Log in", then back to the same place.

### VoiceOver and large text

| Part | Read as |
|---|---|
| Code field | "6-digit code, text field". Don't read the countdown every second. Announce only "You can send a new code" |
| Errors, strips, "Saved" | Announced when they appear. For a field error, focus moves to the field |
| Plan row | "Mall, then cafe. Final. Malls, then Cafes, up to 700 pesos each. Will be deleted on January 27." Button |
| Options icon | "Plan options" |
| "Decline" in the sheet | "Decline Coffee Bear" |
| Confirm sheet | Focus starts on the question. The rest of the screen is hidden from VoiceOver |

With large text, a strip's link goes under its words, the two buttons in an open row stack, and sheets scroll. On small phones the page scrolls to keep the field and its hint above the keys.

## Other components

| Component | States |
|---|---|
| Main button | Normal, pressed (`greenPressed`), loading (spinner, same width), disabled (`line` fill, with the reason written above it) |
| Second button | White, `lineStrong` outline, `green` text. Pressed: `greenTint` |
| Danger button | Outlined `danger` to start "I can't come" or "Delete account". Solid `danger` only to confirm. Pressed outline: `dangerTint` |
| Person row | Area chosen, area missing (`person` outline, "Choose area"), swipe left to remove, which is also offered inside the area sheet. "You" can't be removed |
| Area sheet | Search box, matches, areas already in this plan. No match: "No area called ..., try the town name" |
| Category choice | Up to 3, numbered. See "Choose screen" |
| Price field | Empty, typing, filled, low, over the most. See "Choose screen" |
| Text field | The price field without ₱: label above, 52 tall, hint below. `lineStrong` outline, 2-point `green` while typing, 2-point `danger` with the error in place of the hint. Off: `surfaceMuted` |
| Error box | `dangerTint`, a `danger` title, then what is safe and what to do. Above the fields |
| Strip | 44 or more, `surfaceMuted`: an optional icon, one message, at most one link. First thing in the list, and it scrolls away |
| Confirm sheet | From the bottom: a question, one sentence on what is lost, the action, then "Keep it". Tapping outside or going back means keep. If it fails, it stays open with an error box |
| Answer button | Normal, chosen (solid with a check), saving, failed ("Not saved. Try again") |

## Not in slice 1
The place details screen (no photo source or extra facts yet), and the map failed state. The friends' answer page has no design yet for plans with several stops.

## Friends' answer page (web)

Works on any phone. It never shows areas, trip times, ferry marks, place numbers or "Fairest".

| Answer | Belongs to | Behaviour |
|---|---|---|
| **Works for me** | One place | Tap again to clear. Can be used on several places |
| **Not this place** | One place | Replaces "Works for me" on that place |
| **I can't come** | The whole plan | Alone at the bottom, and asks once to confirm. Then the place buttons turn off and "I can come after all" appears |

- Places are listed A to Z, because the fair order would hint at where people live. The database sends them in this order.
- The title names the organizer, who is asked for their name when saving the plan.
- The page remembers this friend's own answers in this browser only. The database never sends anyone's answers back.
- Each tap saves by itself. There is no Send button, so nobody forgets it.
- The page map shows places only, and opens after a tap to save data.
- Closed plan: the final place, or "This plan is closed". Expired: only "This link has expired".

## Accessibility

- **VoiceOver** reads a row as one button: "1, fairest. Ngohiong Express, Hipodromo. Longest trip, without traffic, about 35 minutes, Ben. Up to 112 pesos each. Cebu City." Map pins are hidden from VoiceOver, because the evidence says the same.
- **Dynamic Type:** text grows with the phone's setting. Rows grow, and the list scrolls. Limit `bigNumber` to 1.4 times and pin labels to 1.2 times. Tags may wrap.
- **Back swipe** from the left edge works everywhere except in the bigger map, so the small map leaves its first 24 points to it. Android's back button does the same: it closes the evidence first.
- **In the bigger map, Back returns to the list,** with the chosen row still open. The header's Back and Android's back button both do this, and the back swipe is off.
- Every swipe also has a button.
