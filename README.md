# AHA

AHA helps a group quickly agree on where to go by suggesting up to 5 outings in Cebu that fit everyone's distance, budget and interests.

> **Status:** in development, not released. Suggestions, the travel time evidence, the map with route lines, accounts and saved plans work on an iPhone simulator on our Mac. Accounts and saved plans are not online yet. The friends' response page is not built.

## The problem

Friends want to hang out, but the plan stalls because everyone needs something different:

- One lives far away and wants a place that is fair to travel to.
- One is on a budget.
- One does all the planning, searching TikTok, Instagram and Facebook for options.

## Who it's for

Any group that wants to spend time together: friends, couples or family.

## How it works

1. The group talks about what they need, as they already do in their group chat.
2. One person, the **organizer**, opens the app and adds each friend's name and the area they are coming from.
3. The organizer picks 1 to 3 categories in the order the group will visit them, such as games and then a restaurant, and can type the most each person wants to spend on the whole outing. A filter for trending places comes later.
4. AHA suggests **up to 5** outings that match and are fair for the group. A map shows the friends' areas and the places, with everyone's travel time.
5. The organizer signs in to save the plan.
6. The organizer shares a link in the group chat. Friends can respond without an account.
7. The organizer picks the final place, or declines the options to see more, if there are any.

## What "fair" means

The outing whose **longest trip is the shortest** comes first. If two tie, the one with the lower total travel time wins. A person's trip is the way to the first stop plus the travel between stops. The way home isn't counted.

**When one friend lives very far away,** an outing moves below the others if it makes the group travel more than twice as long in total as the best choice, and at least 30 minutes more per person. It is never hidden.

Times are estimates **without traffic**. Daytime in the city often takes about twice as long.

## Rules

- **Only the organizer needs an account,** and only to save or share a plan.
- **Responding is optional.** A friend who doesn't answer is shown as "no response", not as a yes.
- **"I don't like this place"** tells the organizer, who can replace that place with the next best one.
- **"I can't come"** removes that friend and recalculates the suggestions.
- **The organizer decides** and can finalize at any time. Responses close then, or when the hangout starts.
- **Starting locations stay private.** They are areas, never addresses. Only the organizer sees them; the shared page never does.

## Not included

- Booking or payments
- Places outside Cebu province. All of the province counts, including its islands
- Live traffic

## Tech stack

Everything is written in **TypeScript**.

| Part | Technology | What it does |
|---|---|---|
| Mobile app | Expo (React Native) | The main app, for the organizer. iPhone first, then Android from the same code |
| Backend | Supabase | Login, and a PostgreSQL database that also does the ranking |
| Travel times | OSRM with OpenStreetMap data, run on our Mac | Calculates area-to-place times once, then they are saved |
| Map | Apple Maps, through `react-native-maps` | Shows the areas and the places |
| Website | Astro, hosted on Cloudflare | Explains the app, links to the download, and hosts the page where friends respond |

**Launch order:** iPhone first, then Android.

**Costs:** building and testing slices 1 to 3 fits within free plans. Google ratings, in slice 4, need a payment card on file. Publishing costs $99 per year for the Apple App Store and $25 once for Google Play. Free Supabase projects pause after 1 week of inactivity, and the first paid plan starts at $25 per month.

## Where to look

| Question | Open |
|---|---|
| What are we building, and how do we check it? | [PRD.md](PRD.md) |
| In what order? | [ROADMAP.md](ROADMAP.md) |
| How does it work? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| What does it look like? | [design/DESIGN_SYSTEM.md](design/DESIGN_SYSTEM.md) |
| Who is doing what, and what was decided? | [MEMORY.md](MEMORY.md) |
| Where do the places come from? | [data/README.md](data/README.md) |

Places and travel times are based on © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
