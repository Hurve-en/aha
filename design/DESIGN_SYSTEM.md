# AHA design system

Light theme only. iPhone first, Android later from the same Expo code. `tokens.json` holds the values, and [screens.html](screens.html) is built from them. If they ever differ, `tokens.json` wins.

**The idea:** a departure board for a night out. One row per place, one big number, everything else quiet. The map is the proof.

## Three colours with a meaning

| Colour | Means | Never used for |
|---|---|---|
| Green | Fairest, chosen, or the main button | Decoration |
| Clay (`person`) | A person, and whoever has the longest trip | Places or errors |
| Ink | Places and text | |

Blue is only for ferries. Red is only for "I can't come" and errors. A word or icon always says the same thing as the colour.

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
| `danger` / `dangerTint` | #A3261F / #FBE9E7 | "I can't come", errors |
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

**Times:** under 60 minutes, "35 min". From 60, "1h 15m". The column title is always "Longest trip, without traffic". The word "about" sits in the evidence sentence. Never promise a real arrival time: these are times on empty roads.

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
| Games and activities | `bowling` | Filters | `tune-variant` |
| Beaches | `beach` | Close | `close` |
| Attractions | `binoculars` | Chosen, saved | `check` |
| Cafes, when there are 3 places | `coffee-outline` | Needs a ferry | `ferry` |
| Works for me | `party-popper` | Not this place | `thumb-down-outline` |
| I can't come | `calendar-remove-outline` | Map failed (later) | `map-marker-off-outline` |

## Motion

All movement uses the curve `easeOut` (0.2, 0, 0, 1). A tap always works during an animation.

| Token | ms | What moves |
|---|---|---|
| `press` | 100 | A button darkens or a row tints |
| `fade` | 150 | Text changes, map appears |
| `evidenceIn` / `evidenceOut` | 240 / 180 | The evidence slides up or down |
| `mapCamera` | 300 | The map moves to fit friends and the chosen place |
| `reorder` | 300 | Rows slide to a new order after a change |
| `pulse` | 1200 | Loading shapes, 100% to 55% opacity and back |

With Reduce Motion on, use a `fade` for everything, jump the map camera, and stop the pulse.

## Top 3 screen

From top to bottom: screen bar, column titles, three rows, then the map in all remaining space.

| Screen | Rows | Map, nothing chosen | Map still visible, place chosen |
|---|---|---|---|
| 390 x 844 | 3 x 96 | 425 | 267 (209 with 6 to 10 people) |
| 360 x 640 | 3 x 88 | 280 | 156 |

- **Rows never move or resize when one is chosen.** The evidence slides over the bottom of the map.
- **Rows don't wait for the map.** Draw them as soon as the places arrive.
- The screen doesn't scroll at normal text size, so the map can be dragged freely.

### Place row

| Part | Rule |
|---|---|
| Number | Same shape, number and colour as its map pin |
| Tags | "Fairest" on row 1 only. "Needs a ferry" when anyone needs one to reach it |
| Name | 2 lines at most, then "..." |
| Support line | Category icon, price, area. Price is never cut, area can be. "Price unknown" when missing. In Games and activities, the kind comes first: "Karting · ₱500–₱999" |
| Price | From `price_level`: "Under ₱200", "₱200–₱499", "₱500–₱999" or "₱1,000+". The friends' page adds "each". Never an exact price: `price_note` is a sentence for people, not a number |
| Time | Longest trip, then whose it is: "Ben's trip" or "Your trip" |

| State | Look |
|---|---|
| Normal | White, `ink` pin |
| Pressed | `greenTint` |
| Chosen | `greenTint`, 2-point `green` outline, `green` pin, evidence open. Tap again to close |
| Loading | Number, plus grey shapes in the final positions |

### Map and pins

- **Person pin:** a rounded label over a soft circle. The circle says "around here", not an address. **Place pin:** a numbered square with a dot on the exact spot.
- **Nothing chosen:** names only. Fit every friend and place.
- **Place chosen:** its pin turns green, the others shrink and turn grey. Each friend's label adds their trip time, and the longest turns solid clay. Fit the friends and the chosen place inside the part the evidence doesn't cover.
- **Never draw a line between a person and a place.** It would look like a route we don't have. The only lines are short stems from a moved label to its own spot.
- **Crowding, in this order:**
  1. Same area: one label, "Gia + Migs".
  2. Areas closer than 22 points (26 when a place is chosen): "3 people", or "3 people up to 1h 45m". Never merge the longest trip.
  3. From 7 areas: initials only, two letters if they clash. Only the longest trip keeps its time.
  4. Labels still touching: move them apart with a 3-point gap and draw the stem.
  5. Under 700 tall with a place chosen: use initials and hide the other places.
- **Slice 1 builds rules 1, 2 and 3.** It also moves a label 22 points down or up when a place or another label would hide it. The rest of rules 4 and 5 come later, if real use shows overlaps.
- **On top, in this order:** the chosen place, the longest trip, places 1, 2 and 3, people in the order of the plan, then places not chosen. The order never changes between two identical searches. The evidence already lists everyone.
- Pins stay below the top 20 points, where one `label` line sits: "Shown by area · © OpenStreetMap contributors". It opens openstreetmap.org/copyright. The screens still show the older "Friends shown by area". When there is no map, the line sits under the rows. With large text it sits above the map, never over it. Keep Apple's own map logo and legal link visible too: the evidence must never cover them.
- The "Stand-in map" note in `screens.html` is not part of the app.

### Evidence

- **First line** answers "is it fair?" Place 1: "Without traffic, about 35 min or less each", or "Without traffic, your trip is about 15 min" for one person. Others: "About 6 min longer than the fairest place". If the longest trips tie: "Same longest trip as place 1, more travel in total".
- **Second line** gives the other places' longest trips, whose trip is longest, or "Ferry waiting makes Ely's time less exact". Leave it out under 700 tall, except for the ferry line, which replaces the first.
- **People:** one tile each, longest trip first, with a bar compared to the longest. Friends with the same name also show their area, and only their line of tiles gets taller. 5 per line, 2 lines for 6 to 10 people. Under 700 tall, one line that scrolls sideways, with part of the next tile showing.
- It never depends on the map.

### States

| State | What changes |
|---|---|
| Loading | Row shapes in place, "Checking how far everyone travels" in the map space |
| Map slow | Plain `mapSea` background, then the map fades in |
| Map failed (not in slice 1: the map library reports no tile error, so pins may sit on a plain background) | "The map didn't load" and "Try the map again". Rows and evidence still work |
| Offline during a search | The search failed layout, with "You're offline". Results already on screen stay usable |
| Only 1 or 2 matches | Real rows only, and a strip: "2 more were left out because we don't know their price" with "Change filters" |
| 3 matches, some left out | The same strip, one line, 44 tall, under the rows |
| No match | Names the filter that blocked it. The main button removes the price limit and searches again. The second goes back to the categories |
| Search failed | Uses the no match layout: "We couldn't check the places", "Try again". Everything entered is kept |

## Other components

| Component | States |
|---|---|
| Main button | Normal, pressed (`greenPressed`), loading (spinner, same width), disabled (`line` fill, with the reason written above it) |
| Second button | White, `lineStrong` outline, `green` text. Pressed: `greenTint` |
| Danger button | Outlined `danger` to start "I can't come". Solid `danger` only to confirm. Pressed outline: `dangerTint` |
| Person row | Area chosen, area missing (`person` outline, "Choose area"), swipe left to remove, which is also offered inside the area sheet. "You" can't be removed |
| Area sheet | Search box, matches, areas already in this plan. No match: "No area called ..., try the town name" |
| Category choice | One at a time. Chosen: `greenTint`, `green` outline and a check |
| Price chip | One at a time: Any, ₱200, ₱500, ₱1,000. These match the price levels. Each chip means every price in the range fits the limit |
| Answer button | Normal, chosen (solid with a check), saving, failed ("Not saved. Try again") |

## Not in slice 1
The place details screen (no photo source or extra facts yet), and the map failed state.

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

- **VoiceOver** reads a row as one button: "1, fairest. Ngohiong Express, Hipodromo. Longest trip about 35 minutes, Ben. Under 200 pesos each. Cebu City." Opening the evidence moves focus to its first line. Map pins are hidden from VoiceOver, because the evidence says the same.
- **Dynamic Type:** text grows with the phone's setting. Rows grow and the whole screen scrolls, with the map fixed at 280 tall. Limit `bigNumber` to 1.4 times and pin labels to 1.2 times. Tags may wrap.
- **Back swipe** from the left edge always works, so the map leaves its first 24 points to it. Android's back button does the same: it closes the evidence first.
- Every swipe also has a button.
