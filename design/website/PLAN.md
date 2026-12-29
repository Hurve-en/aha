# AHA promo website: plan

Planning only. Nothing here is built. The look comes from the barkada design (`design/DESIGN_SYSTEM.md` and `design/tokens.json` on `build/s2`).

| Version | Idea |
|---|---|
| [A](version-a.html) | The page is one giant outing card, with the whole group standing on top of it |
| [B](version-b.html), **recommended** | Two answers side by side, 58 minutes or 34, with the same five friends in the middle |

B shows why AHA exists on the first phone screen, and it is shorter. A has more character but its example starts lower. Screenshots are in [shots](shots/).

## Pages

| Page | Address | Title | Meta description |
|---|---|---|---|
| Home | `/` | AHA: fair outings for friend groups in Cebu | AHA helps your group in Cebu pick a fair place to meet. See up to 5 outings with everyone's travel time. iPhone first, coming soon to the App Store. |
| Privacy | `/privacy` | Draft privacy notice: AHA | How AHA would handle friends' names, areas and answers. This is a draft. It is not in force and no lawyer has reviewed it. |

In the drawings, the privacy sample sits under the footer and its links jump there. On the site they open `/privacy`, and the wordmark there opens `/`.

## Home: sections and texts

Order in A: 1 to 7. Order in B: 1, 2, 3, 5, 4, 6, 7. Texts are the same unless marked A or B.

### 1. First screen
Purpose: what AHA does, where, and on which phone (S5.1, S5.2, S5.3).

- Header: "AHA" and the link "Privacy"
- h1: **Meet somewhere fair for everyone**
- AHA is an app for friend groups in Cebu. Add who's coming and pick what to do. It suggests up to 5 outings and shows everyone's travel time.
- **iPhone first. Coming soon to the App Store.**
- The Android app isn't available yet.

### 2. The example
Purpose: show what "fair" means with one group.

- h2: **Close for four isn't fair for five**
- Label: Example with made-up people and places
- Time note, near the first number: By car, without traffic. Daytime in the city often takes twice as long.
- Kim, Jomar, Aya, Nico and Bea want dinner, then games, for up to ₱500 each. **Fairest means the longest travel is the shortest.**
- At Puso Diner, four friends travel 9 to 18 minutes, but Bea travels 58. At Tatlong Kanto Grill the longest travel is 34 minutes, so AHA lists it first.
- Travel is the trip to the first stop and on to the second. The trip home isn't counted.

| | Outing 1 | Outing 2 (A only) | Outing 3 |
|---|---|---|---|
| Dinner | Tatlong Kanto Grill | Parisukat Kitchen | Puso Diner |
| Games | Bilog Bowling | Bituin Arcade | Kwadrado Karaoke |
| Price | Up to ₱450 each in total | Up to ₱380 each in total | Up to ₱300 each in total |
| Kim, Jomar, Aya, Nico, Bea | 21, 24, 26, 17, 34 | Only the longest is shown | 9, 12, 14, 18, 58 |
| Longest | **34** | **41** (+7 min) | **58** (+24 min) |
| Tag | Fairest | none | Much farther |

- A only: beside the big number, "minutes is the longest travel. It's Bea's." and "By car, without traffic." Above the reason, the heading "Why isn't Puso Diner first?" Under each friend, "min". The time note appears again under outings 2 and 3.
- B only: under both big numbers, "min, Bea's travel". Row names: the friends, "Dinner", "Games". Hidden column name: "Friend".

The names of the places are invented from shapes (three-corner, circle, square, heart, star). None is in `data/places.json`, and one web search each for the restaurants and the games places found no match in Cebu. Look once more before launch.

### 3. How it works
- h2: **How it works**
- 1, **Add who's coming.** Type a name or nickname for each friend and pick their starting area from a list.
- 2, **Pick what to do.** Choose 1 to 3 kinds of stops, in the order you want them. You can also type the most each person can spend.
  - Kinds: Malls, Restaurants, Cafes, Games and activities, Beaches, Attractions
- 3, **Compare up to 5 outings.** See them on a map, with everyone's travel time. Open one to get directions, or send the stops and price to your group chat.
- A only: the five friends beside step 1, and a short message beside step 3: "1. Tatlong Kanto Grill / 2. Bilog Bowling / Up to ₱450 each in total". The real message also has Google Maps links.

### 4. Where AHA is now
Purpose: say honestly what exists. Check this section again on the day of launch.

- h2: **Where AHA is now**
- AHA is still being built, so you can't download it yet. The Android app isn't available yet.
- **Works in our test version:** Suggestions, everyone's travel time, the map, a price limit, directions and Send to chat.
- **Being built:** Accounts and saved plans.
- **Planned:** A link where friends can answer without an account.

### 5. Privacy
- h2: **Your friends' areas stay private**
- You pick a general area for each friend, never an address or GPS location. You don't need an account to get suggestions, and the names stay on your phone. Only the areas, the kinds of stops and your price limit are sent to AHA, and they aren't saved.
- Link: **Read the draft privacy notice**

This describes use without an account, which is all that works today. Rewrite it when saved plans ship.

### 6. Limits
- h2: **What it won't do**
- AHA covers Cebu province only. It doesn't know live traffic, opening hours or how long you'll stay at each stop. It doesn't book or pay for anything.

### 7. Footer, on both pages
- AHA
- iPhone first. Coming soon to the App Store. The Android app isn't available yet.
- Link: Privacy notice (draft)
- Place data and travel times: © OpenStreetMap contributors (links to https://www.openstreetmap.org/copyright)
- This website uses no cookies and no trackers.

## Privacy page: texts

- h1: **Privacy notice**
- Draft box, before everything else:
  - **Draft. Not in force.**
  - No lawyer has reviewed this notice, and it is not legal advice. AHA is still being built and nobody outside the project uses it yet. This describes the finished app. Items marked **[not decided]** must be filled in before any real person uses AHA.
- Then the text of `PRIVACY.md`, word for word, from "If a friend added you to a plan" to the end of "Who is responsible". The version read for this plan is commit `9188e74` on `build/s2`, lines 5 to 66.

Build the page from `PRIVACY.md`, so there is only one copy to keep right. The draft box replaces the file's own title and draft note. Stop at the `---` line: "Notes for the legal reviewer" never appears. Every "[not decided]", "[not known yet, to check before release]" and "[to check before release]" stays visible. The build must fail if the `---` line is missing.

## What visitors see

Everybody gets the same page. "iPhone first" and "The Android app isn't available yet" are true for all, so there is no device detection.

| Visitor | Sees |
|---|---|
| iPhone | "Coming soon to the App Store" as plain text. Nothing to tap that does nothing |
| Android | The same, with the Android sentence on the first screen and in the footer. No link to a store |
| Laptop | The same texts in the wider layout |

When the App Store page exists, the plain sentence gives way to one real link (S5.2). The Android sentence stays beside it (S5.3).

## Layout

| Width | A | B |
|---|---|---|
| 375 | One column, 20 at the sides. Lilac first screen with faces in rows of 3 and 4. The outing card runs edge to edge | Short lilac panel, then the comparison. Both big numbers show without scrolling at 375 x 667 |
| 430 | Same, larger faces | Same, all five friends show without scrolling at 430 x 932 |
| 1280 | Content up to 1200. Seven faces in one row, cut by the edges. The 34 is up to 336 px. Steps have 3 columns | Lilac panel on the left, 34% wide, stays in place while the right side scrolls. It doesn't stick in windows under 620 high |

- Changes at 760 and 1000 in A, 600 and 1000 in B. Nothing overflows at 320 either.
- In the tall laptop picture of B, the space under the lilac panel is empty only because a picture can't scroll.
- **Shared layout for later pages:** header with the wordmark, one column of up to 720, and the footer. The privacy page uses exactly this.

## Keyboard and accessibility

- Plain HTML in `header`, `nav`, `main` and `footer`. One h1 per page, and no skipped heading levels. In the drawings, the privacy title is an h2 only because both pages share one file.
- Everything on the page works without JavaScript. The site needs none.
- Tab order is the reading order. Focus is a 3 px outline in the text colour, 3 px away. No skip link, because only one link comes before the content on home. Add one if the header grows.
- Links are at least 44 x 44 and always underlined.
- Text is 13 px or larger and set in `rem`, so it follows the visitor's text size. Zoom is never blocked.
- Lowest measured text contrast: 6.34 (muted on paper). The target is 4.5.
- B's comparison is a real table with row and column names. Bars are decoration, and each has its minutes as text.
- Faces and pictures are hidden from screen readers. A face always has a name beside it, except in A's group on the first screen and the three sleeping faces.

## Motion

| Version | What | How |
|---|---|---|
| A | Faces on the first screen hop once | 240 ms, 60 ms apart, `easeOut` |
| B | Bars grow outward from the friends once | 500 ms, 40 ms apart, `easeOut`, with `clip-path` so the round ends keep their shape |

Nothing moves on scroll and nothing repeats. **With reduced motion:** A's faces stand still, and B's bars fade in over 150 ms. If animation fails, everything is already visible.

## Tokens used

| Token | Where |
|---|---|
| `lilac` | First screen, friends' names, chat message, draft box, B's privacy section |
| `ink` / `onInk` | Text, faces, bars, badges, "Fairest", A's footer |
| `paper` | Quiet sections in A, the page behind B |
| `ground` | A's page, white sheets in B, privacy page |
| `inkMuted` | Notes, only on `ground` or `paper` |
| `divider` | Lines between steps and rows |
| `restaurant`, `games` | The example's two stops |
| All six kind colours | Only the list of kinds in step 2 |
| `radius` 9, 24, 28, 32, full | Badge, card, sheet, first panel, tags |
| `minTouch`, `easeOut`, `fade` | Links, motion |

- Both outings in B have the same colours. The number, the bars and the tags show which is fairer.
- Font: Geologica 500 and 700. The drawings load it from Google Fonts. **The real site hosts the files itself**, as woff2 with `font-display: swap`, and makes no request to another company.
- Sizes above the app's `hero` (104) are for the website only.
- Faces and pictures come from `design/shapes.barkada.json`. Never redraw them.

## Checks before launch

| Check | How it is met |
|---|---|
| S5.1 | h1, first paragraph and bold line, all visible at 375 x 667 |
| S5.2 | Plain "Coming soon" text. No button, badge or sign-up |
| S5.3 | One sentence on the first screen, in section 4 and in the footer |
| S5.4 | "Privacy" in the header is one tap. The page opens with the draft box |

Also test on a real iPhone and a real Android phone, with VoiceOver, and with large text.

## Questions for the owner

1. **Which version?** Recommended: B.
2. **Can the site go online before the legal review?** The roadmap says a reviewed notice is needed first, but the site also has to show an unreviewed draft. Recommended: build it now, and don't put it online until the review is done. If you want it online earlier, the draft box is ready.
3. **Should search engines list the draft notice?** Recommended: no, add `noindex` to `/privacy` until the notice is in force.
4. **Does the notice cover people who only visit the website?** It mentions Cloudflare and IP addresses for plans, not for plain visits. Recommended: ask the legal reviewer to add one sentence.
5. **"No cookies and no trackers": can we keep that promise?** Only if Cloudflare's analytics and any bot protection that sets cookies stay off. Recommended: keep them off and check the live site before publishing the sentence.
6. **What is the web address?** Not decided. Recommended: start with the free Cloudflare address and buy a domain only when the app is close.
