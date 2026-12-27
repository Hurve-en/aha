# AHA

AHA helps a group quickly agree on where to go by suggesting 3 places in Cebu that fit everyone's distance, budget and interests.

> **Status:** planning. Nothing is built yet.

## The problem

Friends want to hang out, but the plan stalls because everyone needs something different:

- One lives far away and wants a place that is fair to travel to.
- One is on a budget.
- One does all the planning, searching TikTok, Instagram and Facebook for options.

## Who it's for

Any group that wants to spend time together: friends, couples or family.

## How it works

1. The group talks about what they need, as they already do in their group chat.
2. One person, the **organizer**, logs in and creates a plan.
3. The organizer adds each friend's name and where they are coming from.
4. The organizer picks a category, such as restaurant, games or kart racing, and any filters that fit it, such as affordable or trending.
5. aha suggests the **top 3** places that match and are fair for the group.
6. The organizer shares a link in the group chat. Friends can respond without an account.
7. The organizer picks the final place, or declines the options to see more, if there are any.

## Rules

- **Only the organizer needs an account.**
- **Responding is optional.** A friend who doesn't answer is shown as "no response", not as a yes.
- **"I don't like this place"** tells the organizer, who can replace that place with the next best one.
- **"I can't come"** removes that friend and recalculates the suggestions.
- **The organizer decides** and can finalize at any time. Responses close then, or when the hangout starts.
- **Starting locations stay private.** The shared page never shows where each friend is coming from.

## Not included

- Booking or payments
- Places outside Cebu

## Tech stack

Everything is written in **TypeScript**.

| Part | Technology | What it does |
|---|---|---|
| Mobile app | Expo (React Native) | The main app, for the organizer. One codebase for Android and iPhone |
| Backend | Supabase | Login, PostgreSQL database and server functions |
| Location search | PostGIS, inside Supabase | Finds places near the group |
| Website | Astro, hosted on Cloudflare | Explains the app, links to the download, and hosts the page where friends respond |

**Launch order:** Android first, then iPhone.

**Costs:** building and testing fits within free plans. Publishing costs $25 once for Google Play and $99 per year for the Apple App Store. Free Supabase projects pause after 1 week of inactivity, and the first paid plan starts at $25 per month.

## Still to decide

- **What "fair" means exactly.** Proposed: compare travel times, keep the longest trip short, and avoid big gaps between friends.
- **How to know a place is trending.** Ideas: high ratings, or popularity on TikTok, Instagram and Facebook. We still need to check whether those platforms make that data available.
- **Where the place data comes from,** including prices and ratings.
- **How far "Cebu" reaches:** the whole province or only Metro Cebu.
