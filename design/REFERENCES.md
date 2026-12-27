# Design directions

Pick one. The real choice is **what leads the top 3 screen**.

| | 1. Departure board | 2. Magazine | 3. Guest list |
|---|---|---|---|
| **Leads with** | The travel time | The photo | The friends |
| **Question it answers** | "Is it fair for us?" | "Does it look good?" | "Who's in?" |
| **Feels** | Fast, precise, calm | Rich, polished | Warm, social |
| **Sunlight and slow data** | Best | Weakest | Middle |
| **Works without photos** | Yes | No | Mostly |
| **Main risk** | Feels like a bus app | We don't have the photos | Hides the fairness |

**Recommended: 1, Departure board.** Fairness is the one thing AHA does that a list of nice places doesn't, and only this direction makes it the biggest thing on the screen. It also needs no photos, and we have no photo source yet. The trade-off is less appetite appeal, so photos move to the details screen.

**One addition whichever you pick:** use direction 3's row of answer buttons on the friend's page. That page can't show travel times, so direction 1 has little to lead with there.

The apps below are iPhone screenshots. Borrow the ideas, then build them with normal Android behaviour. All links were opened on 2026-12-27.

---

## 1. Departure board (recommended)

*One row per place, one big number, everything else quiet.*

| Reference | Borrow | Leave out |
|---|---|---|
| [Flighty](https://apps.apple.com/us/app/flighty-live-flight-tracker/id1358823008), and [Apple's article on its design](https://developer.apple.com/news/?id=970ncww4) | Big times, small grey support text, colour only where it matters. The article's idea of airport boards: one line per flight | Live maps, dense flight details |
| [Transit](https://apps.apple.com/us/app/transit-subway-bus-times/id498151501) | Big minutes on the right of every row, readable at a glance | Full-colour rows, the map on top |
| [Citymapper](https://apps.apple.com/us/app/citymapper-all-live-transit/id469463298) | Options in one list with the minutes lined up | Mascots, many options at once |

**On AHA's top 3 screen:** three equal rows that fit on one screen. Each has the rank and place name on the left, and "35 min, longest trip, Ana" large on the right. Price sits small underneath. The first row has a "Fairest" label. When a friend drops out, the numbers change and the rows slide into their new order.

- **Colours:** white background, near-black text, one deep green for "Fairest" and the main button.
- **Type:** a clean sans serif. Very large, bold numbers of equal width, so they line up.
- **Main risk:** it can feel like a transport app, not a fun night out. Friendly wording and a small photo or category icon on each row help.

---

## 2. Magazine

*The place sells itself with one great photo.*

| Reference | Borrow | Leave out |
|---|---|---|
| [Airbnb](https://apps.apple.com/us/app/airbnb/id401626263) | Photo first, then only two short lines. A small label such as "Guest favorite" | Endless sideways rows, 3D icons |
| [The MICHELIN Guide](https://apps.apple.com/us/app/the-michelin-guide/id1541129177) | Warm off-white background, light type, lots of space | Four small icons on every card |
| [The Infatuation](https://apps.apple.com/us/app/the-infatuation/id465685575) | Strong place name, "Perfect for" tags | Long reviews, all-capitals text |

**On AHA's top 3 screen:** three large photo cards you scroll through. The name, longest trip and price sit below each photo. It looks the most high-end, but you can't see all three places at once.

- **Colours:** warm off-white and charcoal. The photos bring the colour.
- **Type:** an elegant serif for place names, a plain sans serif for facts.
- **Main risk:** it depends on good, legal photos for every place, and we don't have them. Photos also load slowly on weak data.

---

## 3. Guest list

*Planning feels like being with your friends.*

| Reference | Borrow | Leave out |
|---|---|---|
| [Partiful](https://apps.apple.com/us/app/partiful-party-invite-maker/id1662982304) | A group choosing between options, with a count on each and the friends listed below | Neon colours, animated effects |
| [Apple Invites](https://apps.apple.com/us/app/apple-invites/id6472498645) | Going, Not Going and Maybe as one clear row, each with an icon and a word | Dark blurred backgrounds, large cover photo |
| [Luma](https://apps.apple.com/us/app/luma-events-invites/id1546150895) | One main button placed high, one colour setting the mood | Chat, profiles, event discovery |

**On AHA's top 3 screen:** your friends sit in a row of coloured initials at the top. Each place card shows who likes it, who can't come and who hasn't answered. Longest trip and price are a small line below.

- **Colours:** a light background and one bright colour per plan. Initials get soft colours, always with a letter.
- **Type:** a rounded, friendly sans serif with large plan titles.
- **Main risk:** the cards look empty before anyone answers, which is exactly when the organizer first sees them. Responses also only arrive in slice 3. Heavy blur is worth avoiding: the [team that worked on Partiful's Android app](https://swmansion.com/case-studies/partiful/) replaced it with a gradient after poor performance.

---

## Your answer

Reply with **1, 2 or 3**, plus anything you want borrowed from another one. Next comes a small design system, then the top 3 screen.
