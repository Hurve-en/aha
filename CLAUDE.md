# Agent instructions: AHA

These rules apply only to this project.

One-line summary: a mobile app that gives a group up to 5 fair outings of 1 to 3 stops in Cebu, iPhone first.

## Read when needed
| When | Open |
|---|---|
| Starting a session | `MEMORY.md` |
| Unsure what to build | `PRD.md` |
| Changing parts, data or permissions | `ARCHITECTURE.md` |
| Building a screen | `design/DESIGN_SYSTEM.md`, `design/tokens.json` |
| Choosing the next task | `ROADMAP.md` |
| Adding or changing a place | `data/README.md` |

## Commands
Add only commands that have been run and work.
- **Install:** `npm ci`
- **Run:** `npm start -w mobile`
- **Test:** `npm test`
- **Types and lint:** `npm run typecheck`, `npm run lint`
- **Build the iPhone bundle:** from `apps/mobile`, `npx expo export --platform ios --output-dir <folder outside the repo>`

## Project rules

**Working together**
- Branch from `dev`. Never commit to `dev` or `main` directly.
- Nobody approves their own work.
- Only the Orchestrator edits `MEMORY.md`. The Manager may when asked.
- Edit only the files your task owns on the board. For any other file, ask the Orchestrator.
- Tests use made-up places, areas and times, because `data/` keeps changing.
- Stop containers you started when you finish. Leave all others alone.

**API**
- The types in `ARCHITECTURE.md` are the contract between Backend, Mobile and Web. Change the document first, in its own commit, and tell the other agents.
- Ranking exists only in the database. Never repeat it in the app or website.
- Every new table gets Row Level Security in the same migration, and a test that another organizer can't read it.
- A `security definer` function checks the owner or token itself.

**Privacy**
- The friend link never returns areas, trip times, ferry flags or other people's answers. Keep the test that checks this.
- Never send a friend's name or area to Google or YouTube, and never write either to a log.
- The repo is public: no keys, personal details or real friends' data. Use made-up names in tests.

**Data**
- A missing travel time is never 0. Leave the place out.
- Never work out "needs a ferry" from `island`. Mactan has bridges.
- Call times "without traffic", and never promise an arrival time.
- Never change the `id` of a place or area.
- Never store Google ratings, or copy anything from Google Maps.
- Never use numbers from the YouTube API to filter or rank.
- Categories are grouped only in the database. Never repeat the grouping in the app.
- Never copy a price from OpenStreetMap.
- Show "© OpenStreetMap contributors" wherever places are listed.

**App**
- Slices 1 to 4 must run in Expo Go on an iPhone, without a paid Apple account. Use only packages marked "Included in Expo Go".
- Keep the Expo SDK on the version the App Store's Expo Go supports.
- The list must work without the map. The map may draw calculated road lines from `route_lines`, labelled "without traffic". Never draw a straight line that looks like a road: ferries and walks are dashed.
- Never show Google ratings on a screen with a map that isn't Google's.

## Ask first
Deleting data, database migrations on an online project, deploying, force-pushing, creating an online account or project, or spending money.

## Before ending a session
Give the Orchestrator what changed for `MEMORY.md`, and update any document the work changed.
