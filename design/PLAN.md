# Design plan

Written before looking at any reference. No design system exists yet. Once Hurveen picks a direction in `REFERENCES.md`, a small one comes next: colours, type, spacing, card, button, chip.

## Who uses it, and where

| Person | Situation | What that means for the design |
|---|---|---|
| **Organizer**, in the Android app | Outdoors or on a jeepney, one hand, bright sun, slow data, friends waiting in the group chat | Few steps, big targets, strong contrast, useful before photos load |
| **Friend**, on the web page | Taps a link inside Messenger, has never heard of AHA, gives it 20 seconds | No login, no app needed, answer on the first screen |
| **Visitor**, on the website | Curious after a friend's link or a post | Understand it and get the app in one screen |

## Screens and flow

```mermaid
flowchart LR
  A[Home] --> B[Friends and areas] --> C[Category and filters] --> D[Top 3]
  D --> E[Place details] --> D
  D --> F[Sign in] --> G[Share link]
  G --> H[Friend's page]
  H --> I[Responses] --> J[Final place]
  I --> D
  K[Website] --> A
```

| Slice | Screen | The one thing it must make obvious |
|---|---|---|
| 1 | Home | Start a new plan |
| 1 | Friends and areas | Who is coming, and what is still missing |
| 1 | Category and filters | One category is enough. Filters are optional |
| 1 | **Top 3** | **Which place is fairest, and why** |
| 1 | Place details | Is this place right for us? |
| 2 | Sign in | Why it is needed: to save and share this plan |
| 2 | Saved plans | Which plan still needs action |
| 3 | Share link | One button to send it to the group chat |
| 3 | Friend's page (web) | The 3 places, and how to answer |
| 3 | Responses | Who can't come or dislikes a place, and what to do next |
| 3 | Final place | It is decided: where and when |
| 4 | Ratings and trending, added to Top 3 and Details | Why this place is popular, and who says so |
| 5 | Website | What AHA does, and where to get it |

**Speed target:** the organizer reaches the top 3 in under 60 seconds with 4 friends. This is a goal to test, not a measured result.

**Assumption to confirm:** sign in appears when the organizer saves or shares, not at the start. The README says log in first, but showing value first loses fewer people, and slice 1 has no accounts anyway.

## The top 3 card

A friend group argues about one thing first: "how far is it for me?" The card answers that.

| Shows | Leaves out (goes in Details) |
|---|---|
| Rank: 1, 2 or 3 | Full address and map |
| Place name and its area | Opening hours for the week |
| **Longest trip**, with that friend's name: "Longest trip 35 min, Ana" | Every friend's travel time |
| Price per person | Menu or price list |
| Rating, from slice 4 | Number of reviews, review text, videos |
| "Needs a ferry", only when true | Distance in km, total travel time, any fairness score |

- At most 3 numbers per card, not counting rank.
- One reason in words, such as "Fairest for everyone". Not a percentage nobody can check.
- All 3 places can be compared with little or no scrolling on a small phone (360 x 640).
- All 3 cards are the same height. A long name wraps to 2 lines, then cuts off.
- Travel times are estimates without live traffic, so the screen says "about".
- **Friend's page:** no areas, travel times or "longest trip". It shows name, area of the place, price and photo. Even the fairness reason must not hint at where someone lives.

## States

| State | What people see |
|---|---|
| **Loading** | Three grey card shapes in their final positions. Text arrives first, photos after |
| **Empty** (no match) | "No place fits these filters", plus one button that removes the strictest filter |
| **Fewer than 3** | The 1 or 2 real matches, and "Only 2 places fit". Never filler |
| **Error** | What failed in plain words, and Try again. Everything typed is kept |
| **Offline** | The last top 3 with "Saved, you're offline". Search and share explain that they need internet |
| **No photo** | A designed fallback: category icon on a plain colour. Plan for it, because we have no photo source yet |
| **Missing price or rating** | "Price unknown", never a blank or a zero |
| **Friend declined, list recalculated** | What changed and why: "Ben can't come. Places updated" |
| **Link expired or plan closed** | The final place if there is one, otherwise "This plan is closed" |

## Accessibility

- Text contrast at least 4.5:1, and 7:1 for the numbers on a card because of sunlight. Light theme first.
- Touch targets at least 48 x 48 dp, with main actions in thumb reach.
- Works with Android font size at 200%. Cards grow instead of cutting numbers.
- Never colour alone: rank, "can't come" and "no response" also have words or an icon.
- TalkBack reads a card as one sentence: "First, [place], longest trip about 35 minutes, 250 pesos each".
- Any swipe also has a button. Reduced motion replaces movement with a short fade.
- Motion explains a change, such as a replaced card moving in. It lasts about 200 to 300 ms and never delays a tap.

## What to look for in a reference

1. Compares a few options at a glance, with one clearly recommended.
2. Makes one number the hero and keeps the rest quiet.
3. Still looks good with a poor photo or none.
4. Readable in sunlight and light on data.
5. Friendly to a group without looking childish.
6. Real screens visible without logging in.

**The directions must differ in what leads the card**, such as the number, the photo or the map. Different colours on the same layout is not a real choice.
