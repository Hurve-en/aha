# AHA design system: the barkada

iPhone first, Android later from the same Expo code. Light mode only. Dark mode is drawn, but build it only if Hurveen asks.

| File | Holds |
|---|---|
| [screens-barkada.html](screens-barkada.html) | Every screen. Add a name to the address to see one alone, such as `#results`. It still draws the kind pictures from before December 30: the ones in `shapes.barkada.json` are right |
| [screens-s3.html](screens-s3.html) | Slice 3: the friends' page, sharing and answers |
| [tokens.json](tokens.json) | Every value. `theme.ts` reads this file |
| [shapes.barkada.json](shapes.barkada.json) | The ten faces, six kind pictures and the Anything picture, ready for `react-native-svg` |
| [logo/](logo/) | The logo, the app icon, the launch picture, and `logo.json` with the letters the opening moves |

If they differ, the JSON files win for values and this file wins for behaviour. `screens.html`, `screens-1b.html`, `screens-s2.html` and `redesign/` are history. Don't build from them.

**The idea:** a group of friends with faces, and one very big number. Flat shapes, no gradients, no shadows.

**Say it once:** Hurveen found the old results "too much text and hard to read". Each screen says a thing once, in the fewest words that stay honest.

Where the drawings and this file differ in words, follow this file.

## Colour rule

**Colour says what kind of stop it is, never how good an outing is.**

All outings in one search have the same kinds in the same order, so all their cards have the same colours. Only Anything mixes kinds, so its cards also name the kind before the price: "Cafe · Up to ₱300". Order and fairness are shown only by the number, the minutes and words such as "Fairest".

| Colour | Means | Never used for |
|---|---|---|
| Six kind colours | Mall, restaurant, cafe, games, beach, attraction | Ranking, people, warnings |
| Lilac | AHA and the group: Home, people, saving, account, messages, and Anything when picked | A place |
| Ink | Text, buttons, faces, pins, tags such as "Fairest" and "Final" | |
| Red | Errors, and the button that deletes | Long trips, ferries, "Much farther" |

- **People are told apart by shape and name.** Every face is ink. A shape never appears without a name nearby, except the group line-ups on Home, Who's coming, message screens and just after saving, and card 1 with over 5 people.
- "Much farther", "More in total" and "Needs a ferry" are white tags with ink words and an icon. There is no ferry colour.
- Text on a kind colour or on lilac is always #1D1330, also in dark mode. Never `inkMuted`.

## Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `ground` | #FFFFFF | #140D20 | Sheets, fields, card 1's faces |
| `paper` | #F4F1FA | #1C142B | Behind cards, tiles not picked, area buttons |
| `ink` | #1D1330 | #F7F3FF | Text, main button, faces, pins |
| `onInk` | #FFFFFF | #1D1330 | Text and faces' features on `ink` |
| `inkPressed` | #3A2C57 | #DED8EA | Main button while pressed |
| `inkMuted` | #5D5470 | #B9AECB | Support text |
| `outline` | #8A8199 | #8D82A3 | Field outline |
| `divider` | #DED8EA | #3A3050 | Line between rows |
| `off` | #E4DFED | #3A3050 | Off button, loading shapes, tiles that can't be picked |
| `lilac` | #C7B5FF | same | See the colour rule |
| `danger` / `dangerTint` | #B3261E / #FCE9E7 | #FFB4AB / #4A1A1C | Error text, error field, error box |
| `mall` | #A9CEFF | same | |
| `restaurant` | #FFC296 | same | |
| `cafe` | #FFE07A | same | |
| `games` | #FFB5DA | same | |
| `beach` | #9DE3DC | same | |
| `attraction` | #E2D3B4 | same | |
| `mapLand` / `mapSea` | #F8F7F4 / #E3E8EA | #2B2534 / #19141F | Plain background behind the map. Apple Maps itself can't be recoloured |

The solid delete button is #B3261E with white text in both modes. Icon buttons are white, and #2B2140 in dark mode.

### Contrast, calculated with the WCAG formula

Targets: 4.5 for text, 3 for large text and control outlines.

| Text on background | Light | Dark |
|---|---|---|
| Ink on `ground` / `paper` | 17.68 / 15.83 | 17.34 / 16.23 |
| Muted on `ground` / `paper` / `off` | 7.08 / 6.34 / 5.42 | 9.01 / 8.43 / 5.81 |
| Danger on `ground` / `dangerTint` | 6.54 / 5.59 | 11.16 / 8.50 |
| `outline` on `ground` | 3.70 | 5.28 |
| #1D1330 on mall / restaurant / cafe | 10.91 / 11.29 / 13.63 | same |
| #1D1330 on games / beach / attraction | 10.84 / 12.17 / 11.96 | same |
| #1D1330 on lilac | 9.66 | same |
| White on #3A2C57, #B3261E | 12.52, 6.54 | |

## Type

**Geologica**, from `@expo-google-fonts/geologica`, weights 500 and 700 only.

| Token | Size / line | Weight | Grows to | Use |
|---|---|---|---|---|
| `hero` | 104 / 104, equal-width digits | 700 | 1 | Minutes on an opened outing |
| `cardHero` | 60 / 60, equal-width digits | 700 | 1.1 | Minutes on card 1 |
| `cardNumber` | 34 / 34, equal-width digits | 700 | 1.3 | Minutes on other cards |
| `unit` | 14 / 17 | 700 | 1.6 | "min", "h", "m" |
| `display` | 36 / 38 | 700 | 1.25 | Screen titles. Home uses 46, or 38 on a small phone. "What do you want to do?" uses 28, or 26. Messages use 32 |
| `title` | 24 / 28 | 700 | 1.7 | Results title, sheet questions |
| `name` | 17 / 21 | 700 | 2.4 | Place, person, field label. Card 1's place name is 20 |
| `button` | 17 / 21 | 700 | 2 | Buttons |
| `body` | 16 / 22 | 500 | no limit | Paragraphs |
| `support` | 14 / 19 | 500 or 700 | no limit | Prices, hints, links |
| `label` | 13 / 16 | 700 | no limit | Tags, small notes. Nothing is smaller |

"Grows to" is `maxFontSizeMultiplier`. The helper line under "Who's coming?" and "What do you want to do?", and the reason above a main button, grow to 2 (`HELPER_MAX_SCALE`), so there is room left to scroll. `tracking` in the tokens is `letterSpacing` in points.

**Times:** under 60 minutes, "35 min". From 60, "1h 15m". On a card and in the hero, the units are small and the digits big.

- These are times on empty roads. Daytime trips in Metro Cebu often take about twice as long. This is an estimate from several sources, so keep "often".
- Never write "or less", "at most" or "nobody travels over" about a time. "Without traffic" or "empty roads" must be on the same screen as every time.

## Space, shape and size

| Group | Points |
|---|---|
| Space | 4, 8, 12, 16, 24, 32. Text starts 20 from the screen edge, cards 12 |
| Radius | Number badge 9, field 18, map 22, card and tile 24, results sheet 28, other sheets 32, buttons and tags full |
| Touch | 48 normally, never under 44, with 8 between neighbours |
| Buttons | Main 56. Icon button 48, or 44 on a map. Area, Directions and "Make 1st" 44 |
| Rows | Person 60, travel bar 32 in a 36 row, field 56 |
| Between cards | 7 |

Read safe areas from the device. Colour, map and lists run under the home indicator. Buttons don't.

## Shapes

Draw with `react-native-svg`, which is already installed. Everything uses `viewBox="0 0 80 80"`, flat fills only.

- **Face** (`shapes.barkada.json`, `faces`): one path, two eyes and a smile. **The shape is the person's place in the plan:** you are the circle, the 2nd person the square, and so on to 10. Removing someone moves the shapes below up by one. This is accepted, so the API doesn't store shapes.
- **Moods:** awake, or asleep when there is nothing to show (empty, error, offline). A face never looks sad or angry about a long trip.
- **Colours:** `ink` with `onInk` features on white, dark or map. On lilac, #1D1330 with lilac features. On an ink bar, white with ink features.
- **Kind picture** (`kinds`): the things are friends too, so each is an ink thing with a small face. Shopping bag, drumstick, iced cup, bowling pin and ball, island with a palm, fort tower with a flag, and a jeepney for Anything.
  - It sits on a plate of its kind colour (lilac for Anything) with 4 padding and radius 14. No plate when it already sits on that colour. The face is painted in that colour, so never put it on another one.
  - Never smaller than 22, and never crop the bag's handle, the palm or the flag: they keep the things apart from the group's faces.
  - It never blinks. Only friends do.
- **Icons** stay Material Community Icons, 24 in controls and 16 beside text:

| Use | Name | Use | Name |
|---|---|---|---|
| Back / close | `chevron-left` / `close` | Directions | `directions` |
| Bigger / smaller map | `arrow-expand` / `arrow-collapse` | Send to chat | `export-variant` |
| Opens a list / a plan | `chevron-down` / `chevron-right` | Needs a ferry | `ferry` |
| Much farther, may have closed, deleted soon | `alert-circle-outline` | Final, saved | `check` |
| Plan options | `dots-horizontal` | Account | `account-circle-outline` |
| What we store, areas only | `lock-outline` | Search | `magnify` |

## Logo

**Three friends:** A, H and A, each with a face. Ink on lilac, with lilac faces. In one colour, the faces take the background's colour. Never a gradient, an outline or another font for the word.

- `logo/icon.svg` is the app icon, and `apps/mobile/assets/icon.png` is made from it: 1024 square, without transparency.
- `logo/logo.svg` is the word. `logo/launch.png` is the same picture for the launch screen, 260 points wide in the middle of a lilac screen, which is exactly the opening's first frame. **Not connected yet:** that needs the `expo-splash-screen` plugin, which comes with AHA's first own build. Until then the phone shows its own launch screen first.

## Motion

All with React Native's `Animated`. No new package. A tap always works during an animation, and animations can be interrupted.

| What | How |
|---|---|
| Press | Scale to 0.97 in 120 ms. Main button also turns `inkPressed` |
| Text and map appear | Fade, 150 ms |
| Card opens to full screen | A plain box in the card's colour grows from the card with a spring (stiffness 260, damping 28), about 400 ms, almost no bounce, and the outing fades in on it. Closing shrinks the box back to the same card, and the list can be used at once |
| Travel bars | Slide out from the left on opening, face first, 300 ms each, 40 ms apart, longest first. Only the first time an outing is opened |
| New friend | The face hops once (240 ms) and blinks |
| Opening the app | From the still logo, in just under a second: all three duck with closed eyes, the H jumps with "aha!" lines while the A's lean away, the A's jump as it lands, and they dive behind Home's sheet, which comes up in time. Each squashes and stretches, a little after the others. Home is under it from the start, and a tap goes there at once. Only when the app starts on Home, never when it comes back or opens from a link to another screen |
| Home's faces, opening | Once the opening is over, they pop up from behind the white sheet one after another, 75 ms apart, a little too high and back. Everyone stands in under 900 ms |
| Home's faces, waiting | Each breathes and sways a little at its own pace, about 3 s. Every 1 to 3 s one of them blinks. Stops when Home isn't shown |
| Home's faces, touched | Squashes in 120 ms, then does its own move: turns around, wobbles, winks, jumps, hops, stretches or ducks. Neighbours lean away. Dragged, it follows at most 36 points and springs back. A new tap starts at once from where the face is |
| Loading | The group's faces take turns to hop, one loop in 1200 ms |
| Route lines | Fade in together, 150 ms. A change of picked friend is a 150 ms fade (not built: the map library can only take a line away and add it again, so a fade would flicker) |
| Map camera | 300 ms |
| Category tile, when picked | Its picture hops once, 8 points high, with a small second hop, about 500 ms in all. Nothing when it is put back |
| Result cards, when they arrive | Rise 16 points and fade in, 240 ms, 40 ms apart. Once, never on scrolling |
| Plan saved | Everyone's faces above "Saved" hop and smile for about a second, then stand still |
| Everything else | No animation. Lists and typing never move for decoration |

**Reduce Motion on:** every item above becomes a 150 ms fade, bars and map jump to their end, and the loading faces stand still. The logo stands still for a moment, then fades away. Home's faces stand still from the start, and a tap makes one blink. A picked tile and a closing card don't move. The faces of a saved plan only smile.

## Components

Size, then states. "Press" is always the scale above.

| Component | Look | States |
|---|---|---|
| **Main button** | 56 tall, full round, `ink`, `onInk` text | Press. Busy: spinner before the words, same width. Off: `off` with `inkMuted` text, and the reason in bold above it |
| **Second button** | 56, 2-point `ink` outline, `ink` text | Pressed: `paper` fill |
| **Delete button** | Outlined in `danger` to start, solid #B3261E to confirm | Busy: spinner |
| **Icon button** | 48 circle, white. On white screens, `paper` | Press |
| **Link** | `support` 700, underlined, 44 tall | Press: 60% opacity |
| **Text field** | Label above, 56 tall, radius 18, 1.5-point `outline` | Typing: 2.5-point `ink`. Error: 2.5-point `danger`, with the error in place of the hint. Off: `off` fill |
| **Tag** | Full round, 4 by 11 padding, `label` | White for warnings, ink for "Fairest", "Fairest left" and "Final" |
| **Number badge** | 28 square, radius 9, ink | Same shape as its map pin |
| **Strip** | Lilac, radius 18, 48 or more, one message and at most one link | First thing in the list. It scrolls away |
| **Error box** | `dangerTint`, radius 18, `danger` title, then what is safe and what to do | Above the fields |
| **Sheet** | `ground`, top corners 32, a question, one sentence, the action, then "Keep it" | Dim behind: rgba(20,13,32,.55). Tapping outside means keep. If it fails, it stays open with an error box |
| **Person row** | 60 tall: face 38, name, area button | Area missing: 2-point `ink` outline and "Choose area". Swipe left removes, and so does a button in the area sheet. "You" can't be removed |
| **Kind tile** | 2 columns, 120 tall (108 on a small phone), radius 24, `paper` | Picked: kind colour, 3-point ink outline, and its order in a 34 circle. At 3 picked, the others turn `off` |
| **Travel bar** | See "Opened outing" | |
| **Outing card** | See "Results" | |
| **Plan row** | White card: kind pictures in one stacked plate (the jeepney for Anything), title, stops and price, delete date | "Final" tag. 3 days or less: bold with an icon |
| **Message screen** | Lilac, three sleeping faces at 86 (64 on a small phone), `display` title, `body` text, buttons on a white sheet | See "States" |

## Home and Who's coming

- **Home:** lilac. "Meet somewhere fair for everyone", one paragraph, seven faces standing on the white sheet, then "Start a plan" and the login link. The faces run off the sides on purpose. On a small phone, four faces.
- **Who's coming:** lilac top with the group's faces at 48 and a dashed "+" shape, which does the same as "Add a friend". The white sheet has one row per person.
- Above the rows: "Pick an area, not an address. Friends never see it."
- Main button off: "Add your friend's name and area", then "Dea still needs an area". At 10 people: "A plan can have 10 people".
- **Area sheet:** search first. Nothing typed: only the areas already in this plan. From the first letter: up to 5 suggestions in rows of 44, best first, then "Show all 27". One spelling mistake is forgiven from 4 letters, when nothing else matches. A row has the area and its city. Well-known places are found too, after an area that matches as well: "IT Park", with "Apas, Cebu City" at the right. Picking one sets the area, and the plan never keeps the place. No match: "No area called ..., try the town name", then the areas in this plan.

## Choose screen

- **Anything:** one full-width tile above the others: the jeepney and the word, 70 tall (64 on a small phone). Picked: `lilac` with the ink outline, and no number, because there is no order. It is always alone: it replaces picked kinds, and a kind replaces it. No tile turns off. The line under the title becomes "Or pick up to 3, in the order you'll go."
- **Order of tiles:** Anything, then Malls, Restaurants, Cafes, Games and activities, Beaches, Attractions. They never move, so a second tap can't hit the wrong one.
- **Picking:** each tap gives the next number. Tap again to remove, and the rest renumber.
- **Order list**, from 2 picks: "1. Malls", "2. Cafes" with "Make 1st". The 3rd has "Make 2nd". Each swaps a stop with the one before it.
- **At 3:** the line under the title becomes "That's 3, the most. Tap one to remove it."
- **Main button:** the order isn't repeated above it, because the tiles and the order list show it. The button says "Find fair places" for one stop and "Find fair outings" for more. Never promise a number.
- The old one-line descriptions are gone from the tiles. Keep them as VoiceOver hints.

**Price field:** "Most per person, whole outing", optional, 56 tall, with ₱ in front. Empty shows "Any price".

| Case | What happens |
|---|---|
| Empty | "Fares, ferries and shopping not included." |
| Any amount from ₱100 | "Fares, ferries and shopping not included. Unknown prices are left out." |
| 1500, "1,500" or "₱1,500" | Shows 1,500 |
| "350.50" | 350. Cut at the first "." before removing anything else, or it becomes 35050 |
| Letters | Ignored |
| A "-", as in "300-500" or "-50" | The whole text is ignored, and the last price stays |
| 0 | "₱0 shows only free outings." |
| 1 to 99 | "₱50 is low, so few or none may fit." Only after typing ends, because 500 starts as 5. Searching still works |
| Over 99,999 | Keeps the last valid number: "₱99,999 is the most you can type." in `danger`, until the next change or the end of typing |
| X | Clears the price and keeps the keyboard open |

Use the number keyboard. It has no close key on iPhone, so show "Done" beside the label while typing. The page scrolls to keep the field and its hint in view, and the main button sits above the keys.

## Prices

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

## Results, up to 5

The map is on top and never scrolls away. The sheet of cards scrolls under it.

| Part | 390 x 844 | 375 x 667 |
|---|---|---|
| Map | 284 | 196 |
| Sheet over the map | 28 | 28 |
| 2-stop cards in view | about 3.5 | about 2.5 |

- **On the map:** Back and "Save" at the top, "Shown by area / © OpenStreetMap contributors" at the bottom left, the bigger map button at the bottom right. The credit has a white background, no pin may cover it, and it opens openstreetmap.org/copyright. Keep Apple's logo and legal link visible.
- **Heading, in order:** what was picked (`label`), title, why line (`support` 700), then in `inkMuted`: "By car, without traffic. Daytime is often double." It replaces the old column title, so "without traffic" must stay.
- **Cards don't wait for the map.** Draw them as soon as the results arrive.

### Outing card

One coloured band per stop, in order, in a card with radius 24. The whole card is one button.

| Band | Card 1 | Other cards |
|---|---|---|
| First stop | 94 or more: badge, "Fairest", name at 20 (2 lines), and on the right `cardHero` over "Dea's travel" | 42: badge, name (1 line), `cardNumber` |
| Middle stop | 34: name | 28: name in `support` 700 |
| Last stop | Name, then price | 46: name, price, and the difference on the right |
| Tags | Under the price | Under the price |
| Faces | White strip: up to 5 people with name and minutes, shortest first. Over 5: faces only | None |

- **One stop:** one band of 66 with price and area under the name, and the difference under the time.
- A long name is cut with "..." on cards 2 to 5. It is complete in the opened outing. The price is never cut.
- **All about the same** (all within 5 minutes, none moved down): no "Fairest", and card 1 has the same size as the rest.
- Nothing stays "chosen" in the list.

### Title and why line

Call a card **far** when it is labelled "Much farther" or "More in total" (see "Difference label").

| Case | Title |
|---|---|
| No far cards | "5 fair places", "3 fair outings" |
| Some far cards | "3 fair places, 2 much farther", "1 fair place, 4 much farther" |
| One result | "1 place fits". For Anything: "1 place found", because each kind shows only its fairest place. With several stops: "1 outing found", because only the quickest outing from each first stop is shown |

| Case | Why line, in bold |
|---|---|
| Normal | "Fairest means the longest trip is the shortest." With 2 or 3 stops, "travel" replaces "trip" |
| A shown card has a shorter longest trip than a card above it | "Fairest means the longest trip is the shortest, unless the group travels far more in total." Takes 2 lines |
| 1 and 2 have the same longest trip | "1 and 2 tie on longest trip. 1 is less in total." If the totals tie too: "1 and 2 are equally fair." |
| All shown results are within 5 minutes, and none was moved down | "All about equally fair. Pick the one you like." It replaces every other line here except "One result" |
| Only the organizer is going | "Fairest means your shortest trip." |
| One result | "Nothing to compare it with." For Anything: "Only 1 kind of place fits." With several stops: "The quickest outing that fits.", or after a decline "Fairest of what's left." |

### Difference label

Compare the card's longest trip with card 1's. Check from the top and use the first match.

| Case | Difference | Tag |
|---|---|---|
| Moved down by the API, and someone's trip is shorter than at 1, or the longest trip is at most 15 min longer | "avg +2h 01m": the extra minutes per person, on average. Leave it out at 15 or less | "More in total" |
| Over 15 min longer | "+20 min" | "Much farther" |
| 6 to 15 min longer | "+12 min" | None |
| 0 to 5 min longer | "About the same". Nothing when all are, because the why line says it once | None |

Keep the 5-minute limit: in the travel time check, 18 of 20 test groups had place 2 within 5 minutes of place 1.

- With a ferry too, one tag says both: "Much farther, ferry". The tags never change the card's colours.
- **Never show a minus, or "Same", on a card that was moved down.** Its longest trip can be shorter than card 1's.
- The average is (this card's total minus card 1's total) divided by the number of people, rounded.

## Opened outing

Tapping a card opens it full screen, in its first stop's colour. It replaces the evidence that opened inside the list.

From top to bottom:
1. Close button (ink circle) and the badge with its tag, such as "1 Fairest".
2. `hero` minutes, with the sentence beside it.
3. **One bar per person, longest first:** name (74 to 120 wide, wraps), bar, total minutes. With 2 or 3 stops, the sum sits under the name in 13 / 16, weight 500: "35 + 5", their own trip plus the travel between stops. Bar width = 34 + (space − 34) × minutes ÷ longest. The solid part is their own trip, and the face (26) stands at its end. The outlined white part is the travel everyone shares between stops. With one stop, the bar is all solid and there is no sum.
4. Under the bars, only: "Without traffic. Daytime is often double."
5. White sheet: the ferry note if there is one, then one card per stop in its own colour, with its picture, "1. Ayala Center Cebu", "+ 5 min from stop 1", "Directions" and `price_note`. Never cut the note.
6. "Fares not included" and the price. Then the map (190), with the stops as round pins.
7. "Send to chat" stays at the bottom.

| Card | Sentence beside the minutes |
|---|---|
| 1 | "minutes is the longest travel. It's Dea's." From 60 minutes: "is the longest travel. It's Gab's." With 1 stop, "trip" replaces "travel". Alone: "minutes is your travel." |
| Others | The same, then on its own line "About 6 min longer than place 1" |
| Same longest trip as 1, not moved down | "Same longest trip as place 1, more travel in total" |
| "More in total", everyone else is over 15 min longer | "Shorter for Ben, but much longer for everyone else" |
| "More in total", other cases where someone gains | "Shorter for Ben, but much more travel for the group" |
| "More in total", nobody gains | "Much more travel for the group than place 1" |

- With 2 or 3 stops, say "outing 1" in place of "place 1" in this table and in VoiceOver. The tag on cards without "Fairest" says "Outing 4" or "Place 4".
- Card 1 no longer lists the longest times at the other places, because the cards show them.
- Name one or two people who gain, then use "3 people". On "More in total", add "About 2h 01m more per person, on average."
- **Ferry note:** "Ben's time excludes ferry waits, which can be long." For several people: "3 people's times exclude". When the ferry is between stops: "These times exclude".
- **Directions** opens the phone's own sheet the first time: Waze, Google Maps, Apple Maps, Cancel. After that it opens the chosen app straight away, and one line under the stops says "Opens in Waze" with a "Change" link. If it fails, the sheet comes back with "Couldn't open Waze", "Try another map app." It sends only the place, never where anyone starts.
- **Send to chat** opens the share sheet with plain text, never with names, areas, travel times or who needs a ferry. The price line says "Up to ₱160 + ferry fare each" only when everyone needs a ferry. If only some do, it says nothing about it. If it fails: "Couldn't open the share sheet", "Try again."

## Map and pins

- **Square ink pins are outings, round white pins with an ink ring are stops.** Never mix them. An outing's pin marks its first stop.
- **A person** is their face (22, or 30 in the bigger map) with their name beside it. It means "around here", not an address.
- **Lines are real routes only.** See "Route lines".
- A pin sits 20 above a small dot on the exact spot. If it would cover a face, a name, a button, the credit or the status bar, it moves to the nearest free side: below, then right, then left.
- **Bigger map:** fills the screen, with Back and the smaller map button. From the results it shows all outings and names. From an opened outing it shows its stops and everyone's minutes, with the picked person's in ink. Both buttons and Android's back return to where it was, and the back swipe is off there.

**When pins are close:**
1. Outings closer than 22 points share one pin with every number: "1, 3", or "1–3" for three or more in a row. It stands on the lowest number's spot. Stops do the same under 26 points.
2. The lowest number is on top. All pins sit above people.
3. People in the same area share a label, "Gia + Migs". Areas closer than 22 points say "3 people". In an opened outing, never merge the longest trip.
4. From 7 areas, use initials, two letters if they clash.
5. Work these out again after zooming.

In central Cebu, "1–4" on one pin is normal in the small map. The cards tell them apart.

### Route lines

Hurveen approved these on 2026-12-29. Picture: [route-lines.html](route-lines.html). Draw them with the map library's `Polyline`, so no new package.

| Line | Look |
|---|---|
| Picked friend, their area to stop 1 | 6 wide, `ink`, 2 white edge on each side. On top of the other friends' lines |
| Every other friend | 2.5 wide, `inkMuted`, 1.5 white edge |
| Between stops, shared by everyone | 5 wide, white, 2 `ink` edge. It matches the outlined part of the travel bars |
| Ferry and walking parts of any line | The same line, dashed 10 on, 8 off. A ferry part has a small `ferry` icon in its middle |

- **One picked friend at a time.** The longest traveller is picked first. Tap a face or its name (44 touch area) to pick someone else. Tapping the map changes nothing. Friends are told apart by the face at the start of the line, never by line colour. This holds for 10 people: nine thin lines and one thick one.

| Map | Lines |
|---|---|
| Results, small or full | None. Up to 5 outings would tangle |
| Opened outing, small | The longest traveller's line and the lines between stops. No picking here |
| Opened outing, full | Everyone's lines, and picking |

- **Opening it:** the whole small map is one button, with the bigger map icon as its sign and no words. The full map can be pinched and dragged. The small one can't, so the page still scrolls.
- **Words:** the full map says "Minutes without traffic" once, above the credit. The small map says nothing, because the line under the bars does.
- **Loading or missing:** show the pins at once. Lines fade in together (150 ms) when they arrive. A missing line stays missing, with no message.
- **Never draw a straight line in place of a missing road.** It would look like a road.
- Lines start at the middle of an area, never at a home. No lines on the friends' answer page.
- Lines sit under all pins, faces and names. Fit the camera to the lines too.
- If the routes come from a source other than OpenStreetMap, its credit goes in the same credit line.

## States

| State | What changes |
|---|---|
| Loading | The group's faces hop on lilac. Below, white card shapes with `off` lines, no numbers and no count. "Finding fair outings", and no second line |
| Map slow | Plain `mapSea` background, then the map fades in |
| Map failed (not built: the map library reports no tile error) | Cards and opened outings still work |
| Offline during a search | A message screen: "You're offline", "Connect to the internet, then try again. Everything you entered is kept." Buttons: "Try again", "Change what to do". Results already on screen stay usable |
| 1 to 4 results | Looks normal. The title counts them. From 2 results, a quiet line ends the list. With several stops: "Quickest outing from each starting place that fits." With 1 stop: "That's every place that fits." For Anything: "The fairest place of each kind." No warning colour or icon |
| Some left out | Last in the list: "6 places left out, price unknown", with "Change what to do". It counts places, not combinations. In a saved plan, leave out the link |
| Price too low | "No outing for ₱300 or less each", then "The cheapest we know is up to ₱360 each in total." Buttons: "Allow up to ₱360 each", "Remove the price", "Change stops" |
| A stop has no known prices | "No known prices for Games and activities", then "Unknown prices are left out. Remove your price to see them." Buttons: "Remove the price", "Change stops" |
| A stop has no places | "No places for Beaches", or "No places" for Anything. Button: "Change stops" |
| Search failed | "We couldn't check the places". Buttons: "Try again", "Change what to do". Everything entered is kept |
| Loading the choices | "Checking what you can do", with three faces. The price can already be typed |

Message screens use sleeping faces. Never drop a stop to make something fit.

## Accounts and saved plans

Forms are lilac with a white sheet. Lists are lilac with a `paper` sheet.

**What needs a confirm:** only what can't be undone. Red is on the button that does it, never on the way there, except "Delete this plan" and "Delete account".

| Action | Confirm? |
|---|---|
| Decline, see more, make final, log out | No |
| Undo final | Only if one of its places may have closed: "You can't pick it again, because Coffee Bear may have closed." |
| Start again | Yes, with the main button: "Bring back all 5 declined places?" |
| Delete a plan, delete the account | Yes, in red, ending with "This can't be undone." |

### Home

A link under "Start a plan": "Log in to open saved plans", or "Saved plans" when logged in. A plan that isn't saved yet has a card above the button, with "Finish saving". It opens the code screen while the last code can still work (10 minutes), or else the save form. If the form holds another plan, it first asks "Replace the plan you're making?" "Remove" deletes the unsaved plan from the phone, after one question.

### Saving

"Save" is on the results map, top right. A full "Save this plan" button ends the list. Then: **save form, email, code, saved.** Logged in, the form is the only step.

| Screen | Rules |
|---|---|
| Save form | Title filled in from the stops. "Your name" is filled in after the first time. Always shows: "We save everyone's names and areas. Deleted after 30 days unless you change or keep the plan." Two friends with one name: a field for each of them only, labelled "Ben, from Talisay" |
| Email | The same words for everyone, and the same next screen, so it never shows whether an email has an account. Say "New here? This also makes your account." Check the address after the tap, not while typing |
| Code | **One field, never six boxes.** Number keyboard, `textContentType="oneTimeCode"`, `autoComplete="one-time-code"`. Keep it as text, because a code can start with 0, and remove pasted spaces. The eighth digit sends it, and the plan then saves by itself |

- Wrong, used and expired codes share one message, and the field empties: "That code is wrong or has expired. Only the newest code works."
- "New code in 0:42" becomes "Send a new code" after 60 seconds. Work the time out from when the code was sent, so it survives closing the app.
- Too many tries: "Wait 5 minutes, then ask for a new code." The field is off until then.
- Logged in, but saving failed: go back to the form, never to the code, which is used up. Same words as any failed save: "Trying again won't make two plans."
- Every error says what is kept: "Your plan is kept on this phone." Leave that out when someone is only opening saved plans.

### Saved plans

Newest change first. Each row has the title, the stops and price, and "Saved until Jan 27". A title that was filled in from the plan's own stops, also with "(copy)", already names them, so then the second line is only the price, or nothing. At 3 days or less: bold with an icon, "Saved 2 more days, until Dec 30", "Saved until tomorrow, Dec 29", "Saved until today, Dec 28". Once the time has passed: "Deleted on Dec 28". A final plan has an ink "Final" tag. The account icon is on the right.

### One saved plan

The results screen, with the plan's title in place of what was picked, and `dots-horizontal` for the options. The organizer is still called "You". All results rules apply, plus:

| Part | Rule |
|---|---|
| Opened outing | Ends with "Make this final", then "Decline a place" and "Send" (VoiceOver: "Send to chat") side by side. With several stops, "Decline a place" asks which one. With 1 stop, the button says "Decline this place" and does it at once |
| End of the list | "None of these, see more", with what it does above it: it declines the first place of each. With one result: "Not this one, see more" |
| After a decline | A strip "5 places declined", with "Undo", which brings back only the last ones. Under it, "Start again". The tag becomes "Fairest left", and the why line "Fairest of what's left." |
| Nothing left | The cards stay, and the button is off: "No more outings fit. These are the last ones." It turns on again after any change |
| One place can't be declined | A strip: "Nothing would be left without Coffee Bear, so it stays." |
| Final | The opened outing itself, with Back, an ink "Final" tag and the options button. No "Fairest" and no comparison. With 2 or 3 stops, it says once that the trip home isn't counted. "Send to chat" and "Undo final" at the bottom |
| A place may have closed | A second strip: "Coffee Bear may have closed. Check before you go." |
| Outing no longer there | A strip over the new cards: "That outing isn't available any more. Here are the current ones." |
| Options | "Change people or stops", "Start again" (only after a decline), "Keep 30 more days", "Delete this plan" |
| Change people or stops | Opens the form, filled in. A strip on "Who's coming?": "Changing a copy, not the saved plan." The new title adds "(copy)". If another unsaved plan would be lost, ask first |
| Plan is gone | "This plan isn't here any more." The same for a deleted plan and someone else's |

While a change is saving, show a spinner on the tapped button and keep the cards. If it fails, keep the cards and use a strip: "Not changed. Try again." For too many changes: "Too many changes. Wait 5 minutes."

### Account

The email, "Log out", and "Delete account" alone at the bottom. Say "nothing was deleted" only when the phone is offline before sending. If the answer never came: "We couldn't tell if it was deleted. Try again." Home then says "Your account and saved plans are deleted." An answer of `signed_out` on that retry probably means it worked, so Home says "Your account may be deleted, but we couldn't check."

If a login stops working anywhere: "You're logged out", with "Log in", then back to the same place.

## VoiceOver

| Part | Read as |
|---|---|
| Kind tile | "Malls, stop 1 of 3", a checked checkbox. "Make it 1st" is also a VoiceOver action. After a change, announce the new order |
| Full, not picked | "Beaches, dimmed. 3 is the most." |
| Price field | "Most per person for the whole outing, in pesos, optional" |
| Outing card 1 | "1, fairest. Stop 1, Ayala Center Cebu. Stop 2, Coffee Bear. Stop 3, SM Bowling, SM City Cebu. Longest travel, without traffic, about 49 minutes, Dea. Up to 360 pesos each in total." |
| Other cards | Add the difference after the time: "12 minutes longer than place 1", or "Much farther, 20 minutes longer than place 1" |
| Moved-down card | "2. Bounty Beach. More travel for the group: about 2 hours 1 minute more per person than place 1, on average. Longest trip, without traffic, about 3 hours 27 minutes, Cai." |
| Opened outing | Focus starts on the minutes and their sentence. Closing returns focus to the card |
| Bigger map button | "Show a bigger map" and "Back to the list" |
| Route lines | Hidden. The bars say the same, so picking a friend on the map needs no VoiceOver action |
| Unknown price | "Up to 300 pesos each, plus 1 price unknown." |
| Ferry part | "Stop 2, Santiago Bay. 2 hours 45 minutes from stop 1, by ferry, without boarding or waiting." |
| Travel bar | "Dea, 49 minutes in total, longest. 35 minutes to stop 1, then 14 minutes between stops." |
| Code field | "8-digit code, text field". Don't read the countdown every second. Announce only "You can send a new code" |
| Errors, strips, "Saved" | Announced when they appear. For a field error, focus moves to the field |
| Plan row | "Mall, then cafe. Final. Malls, then Cafes, up to 700 pesos each. Will be deleted on January 27." Button |
| Options icon | "Plan options" |
| "Decline" in the sheet | "Decline Coffee Bear" |
| Confirm sheet | Focus starts on the question. The rest of the screen is hidden from VoiceOver |
| Faces, pictures, map pins | Hidden. The words beside them say the same |
| Dashed "+" shape | Hidden. "Add a friend" does the same |

Every swipe also has a button. The back swipe works everywhere except in the bigger map.

## Hard cases

| Case | What happens |
|---|---|
| Text at 1.4 times or more | Everything stacks. Tiles become 1 column, a person's area goes under their name, a card's time goes under its badge, and bars get their name and minutes above. Names are never cut. Decorative faces leave. The small map becomes a "Show the map" button |
| Text at the largest size (about 3.1 times) | Limits in "Type" stop big text and buttons from breaking words. Screens and sheets scroll. The main button may take 2 lines |
| 375 x 667 | Map 196, tiles 108, Home with 4 faces. Everything else keeps its size |
| Keyboard open | The field, its hint and the main button stay above the keys |
| 10 people | The line-up takes 2 rows. Card 1 shows faces only. The map uses initials from 7 areas. The bars scroll |
| Long place names | Cut on cards 2 to 5 only |
| Reduce Motion | See "Motion" |

## Friends' answer page (web)

Slice 3. Every state is drawn in [screens-s3.html](screens-s3.html), at 390 and 375 wide. The hard rule is in [slice-3-plan.md](../docs/slice-3-plan.md): no areas, travel times, ferry marks, rank or other people's answers, not even in the data.

The friend has never heard of AHA and comes from a group chat. So the first screen says why they are here in one sentence, and one tap on a name starts it.

**Look:** the app's colours, type and kind pictures. One column, at most 480 wide, in the middle on a laptop. No cookies message, no app advert.

| Screen | Words and rules |
|---|---|
| Pick a name | "Help Ana pick where to go", the start time, "Tap your name to start". Names in two columns, A to Z. One over 16 letters gets a whole row. Under them: "Ana sees your answers." and "Privacy". No name left: "No names are left in this plan." |
| Answer | "Which places work for you?", the start time with "I can't come" beside it, then one card per outing. With several stops, first: "Each card is one outing." |
| A place | Kind picture, name, town and price. "Works for me" and "Not this place", 44 tall. Picked: ink with white words. Tapping it again clears it. `aria-pressed`, and the button's name includes the place |
| Bar at the bottom, always in view | "Each tap saves by itself.", then "Saving", then "Saved. You can close this page." There is no Send button, so this bar must say it |
| I can't come | "Tell Ana you can't come?", "You can change this while the plan is open." Buttons: "I can't come", "Go back". After it: "You said you can't come", the answers stay but are off, and "I can come after all" is in the same place |
| Closed, final | "The outing is final", the start time, and its stops in order with numbers. Never write "You're going to", because some friends can't come |
| Closed, no final outing | "This plan is closed", "Ask Ana where you're going." |
| Expired, replaced or wrong link | Only "This link has expired" |

- **Outings are A to Z by their first stop, and cards have no number.** A number would look like a rank. Inside a card, the stops are in the order of going.
- **A place in two outings has one answer.** Both cards change together.
- **Prices:** a friend sees each place's own price, as in "Prices". One line under the cards: "Prices are per person. Fares not included." Never mention a ferry fare, not even to say that it's missing: the page doesn't know, and it must not.
- **Names have no face beside them.** A shape means someone's place in the plan, and the page doesn't get that. The five faces are decoration, always the same five.
- "I can't come" is at the top, beside the time it depends on. Someone who can't come shouldn't scroll past every place first.
- **Answered before?** When this browser has no answers for the name, this is under the cards for the whole visit: "If you answered before, your answers are still saved. A tap changes only that place. If you said you can't come, that stays too." With "I can come after all". It isn't at the top, because most people who see it are here for the first time.
- "© OpenStreetMap contributors" is a link under every list of places. "Privacy" and "Delete my data" are the last line of every page with a plan.
- No map and no route lines.

**When something goes wrong**

| Case | Words |
|---|---|
| Offline after a tap | In the bar, on `dangerTint`: "Coffee Bear isn't saved. You're offline." and "Try again". With more: "2 answers aren't saved." The taps stay visible |
| Online, but no answer came | "We couldn't tell if that saved." and "Try again". Repeating is safe |
| "I can't come" or deleting fails | The sheet stays open with an error box |
| Too many taps | "Too many changes. Wait 5 minutes." |
| It closed while the page was open | The closed page, with "Your last tap wasn't saved. It came after the plan closed." |
| A place left the list | The new list, with "That place isn't in the plan anymore." |
| The name is gone | The names, with "That name isn't in this plan anymore." |
| Offline when opening | "You're offline", "Connect to the internet, then try again." |
| It can't open, or takes over 10 seconds | "We couldn't open this plan", "Check your internet, then try again." |

**Delete my data:** "Delete Ben's data?", "The name, area and answers are removed from this plan. This can't be undone." On a closed page it first asks "Delete whose data?" with the names. After it: "Your data is deleted".

**Motion, in CSS:** the faces blink one at a time. After the first saved answer, the check in the bar hops once. Loading: three faces hop in turn. With Reduce Motion, all stand still.

**Screen readers:** the bar is a polite live region. Opening a sheet moves focus to its question, and closing gives it back to the button.

## Sharing and answers (app)

Slice 3, on one saved plan. Also in [screens-s3.html](screens-s3.html).

| Part | Rule |
|---|---|
| Not shared yet | First in the list, a lilac card: "Ask your friends", "They answer in a browser, without an account.", "Share". Not shown on a plan with no friends |
| Start time | A sheet: "When does it start?", "Friends can answer until then, or until you make an outing final." Date and time start empty, so nobody sends a wrong time by accident. From now to 90 days ahead. The phone's own calendar and time wheel open inside the sheet |
| What friends see | In the sheet the first time: "They see names, places and this time. Never areas or travel times." |
| "Send link" | Off until both are picked: "Pick a date and a time". A past time: "This time has passed. Pick a later one." It saves the time, then opens the phone's share sheet with "Which of these works for you?" and the link. Closing the share sheet changes nothing |
| Shared | The card shows the start time with "Change", then "2 answered · 1 no response · 1 can't come". A part with 0 is left out. Buttons: "See answers", "Send link" (opens the share sheet at once, with the same link) |
| Change | The same sheet. Once the time is different, the button says "Save and send link" |
| New link | A link in that sheet. Asks "Make a new link?", "The old link stops working right away." |
| Answers | A sheet with a row per friend, in the order of the plan. "Yes to 6 places, no to Coffee Bear": every no is named, because that is what the organizer acts on. "No response". "Can't come" with "Undo" |
| Answer changed | A `paper` tag beside the name. It never says who changed it, because anyone with the link can answer |
| Marking someone | The dots beside a name: "Dea can't come?", "The places are worked out again without Dea. You can undo this." While the plan is open only |
| Someone can't come | They leave the map, the bars and the faces on card 1. Everyone else keeps their shape. If nobody else is coming, the card says "Nobody else can come. These places are for you alone." |
| Opened outing | Under each stop's name: "Works for Ben and Carlo", "Not for Dea". People with no answer aren't listed |
| Options | "Keep 30 more days" goes away after sharing. The plan is deleted 30 days after the start |
| Final, or the start has passed | The card stays, without "Change" while final and without "Send link" once the link has expired. "Answers are closed." The dots beside names go away |
| The link has expired | "This link has expired. To ask again, make a copy with Change people or stops." |

- Answers load when the plan opens and each time the app comes back to it.
- Failures use the words of "One saved plan". For the link: "We couldn't make the link", "Check your internet, then try again."
- An answer never removes or moves an outing. Only the organizer does, with "Decline a place".

## What changes in the app

Paths are in `apps/mobile/src`.

| File | Change |
|---|---|
| `theme.ts`, `theme.test.ts`, `app/_layout.tsx` | New tokens and font. The test also checks `letterSpacing` and the growth limits |
| `components/` Text, Button, IconButton, Header, Icon, Message, Screen, Credit | New looks. Header is only a button row, and titles move into the page |
| `components/` new: Face, KindPicture, Tag, Strip, TextField, Sheet | |
| `features/group/` HomePicture, PersonRow, AreaSheet | Faces, new rows, new sheet. HomePicture is redrawn |
| `features/choose/` StopList, PriceField, ChooseScreen | StopList becomes tiles with an order list. PriceField uses TextField |
| `features/results/` OutingRow, RowShape, TripTime | Replaced by OutingCard |
| `features/results/` ListTop, ListEnd, LoadingRows, NothingToList, ResultsHeader, ResultsScreen | Map on top, sheet below |
| `features/results/` OutingActions | Moves into the opened outing |
| `features/evidence/` OutingEvidence, PersonTiles, StopList | Become the opened outing: travel bars and stop cards |
| `features/map/` AreaPin, NumberPinMarker, OutingMap | Faces, square and round pins, no chosen state |

Old colour names to new ones: `surface` ground, `surfaceMuted` paper, `line` divider, `lineStrong` outline, `green` ink, `greenPressed` inkPressed, `greenTint` paper, `onGreen` onInk, `person` and `ferry` ink, `personTint` and `ferryTint` ground. Old type names: `bigNumber` cardNumber, `bigUnit` unit, `tileNumber` and `evidenceTitle` name, `pinNumber` label.

## Build order

One pull request per step. After each, the app still runs.

| Step | Build | Done when |
|---|---|---|
| 1 | Font and tokens: `tokens.json`, and rename in the code. Needs a yes to install the font | Theme test passes, ₱ and digits look right on an iPhone |
| 2 | Text, buttons, icon button, tag, strip, text field, sheet | Each state in the table has a test |
| 3 | Face and KindPicture | All 10 faces and 7 pictures match `shapes.barkada.json` |
| 4 | Home, Who's coming, area sheet | Add, remove and choose an area, with 1 and 10 people |
| 5 | Choose screen | Pick, remove, reorder, type a price |
| 6 | Outing card, results sheet, loading and message screens | 1, 2 and 3 stops, all about the same, far, ferry, price unknown |
| 7 | Map pins and faces, bigger map | Merging, initials, nothing under a button |
| 8 | Opened outing, Directions, Send to chat | Every sentence in its table has a test |
| 9 | Save form, email, code, account | Wrong code, offline, delete with no answer |
| 10 | Saved plans and one saved plan | Decline, undo, final, keep, delete, logged out |
| 11 | Motion | Works with Reduce Motion on and off |
| 12 | Route lines | 1 and 10 people, 1 and 3 stops, a ferry part, one missing line, no lines at all |
| 13 | Largest text, small phone, VoiceOver, on a real iPhone | Every row in "Hard cases" |

Steps 9 and 10 need only steps 1 to 3, so they can run beside 4 to 8.

## Open questions

- About 3.5 of the 5 cards are in view, not all 5, because each shows its price and difference and the map stays on screen.
- Not checked yet: a real iPhone, VoiceOver, real Apple Maps under the pins, and real motion.
