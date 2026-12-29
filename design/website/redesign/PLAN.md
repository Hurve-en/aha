# New home page: plan

Open [direction-1.html](direction-1.html) in a browser. It needs no internet. Where the ideas came from: [REFERENCES.md](REFERENCES.md).

The first task was three directions. Hurveen then chose Pluck as the reference, so all the work went into one page.

## Why the old page fell flat
1. **It looked like a help page.** White boxes with text, all the same weight.
2. **The app was never shown.**
3. **The faces were tiny**, though they are the most lovable part of AHA.
4. **The best idea, 58 or 34 minutes, looked like a chart** you had to study.
5. **Nothing to do.** No touch, no surprise, and a big empty column on laptops.

## The new idea: it isn't fair without Bea
Bea lives the farthest. Her triangle face is the A in the giant word FAIR.

| Part | What it does |
|---|---|
| 1. FAIR | Says what AHA is and shows the app at once |
| 2. Close for four isn't fair for five | Bea's bar is far longer than the others, then all five are close. On a laptop the second card slides over the first |
| 3. Move a friend | You drag a face on a made-up island, and the fair spot jumps. Every face looks at it |
| 4. How it works | Three steps, with parts of the real app screens |
| 5. Private | What stays on the phone, what is sent, what is never asked |
| 6. Where AHA is now, and what it won't do | The honest part |
| 7. Coming soon | The group stands on the footer |

Colours, faces, pictures and font are the app's own. The extra-heavy weight (Geologica 900) is new and only for the website's big words.

## Texts that changed
All other texts are as in [the first plan](../PLAN.md), or split into shorter pieces.

| Where | New text |
|---|---|
| First screen | Button "Move a friend, find the fair spot". It goes to part 3 |
| First screen | "Travel times are by car, without traffic." |
| Phone picture | "2 fair outings, 1 much farther", in the app's own wording |
| Example | "Bea lives the farthest." |
| Example | "Four friends travel 9 to 18 minutes. Bea travels 58." and "The longest travel is 34 minutes, so AHA lists it first." |
| Bea's words | "58 minutes. Me again?" and "34? Okay, I'm in." |
| Island | All of it is new, and all of it is made up: areas, cafes and times |
| Opened outing | Shows a 5-minute trip between the stops. Made up, but the totals are the same |
| Private | Now three lists: "Stay on your phone", "Sent to AHA, and not saved", "Never asked for". Then "This is how AHA works without an account, and you don't need one to get suggestions. You pick a general area for each friend, never an address." |
| What it won't do | Now four short lines. Same facts |
| End | "Coming soon. To the App Store, iPhone first." |

The privacy page keeps its words. [privacy-sample.html](privacy-sample.html) shows only how its look would follow.

## What the small script is for
1. Moving friends on the island.
2. The bars growing once, when you reach them.
3. The faces' eyes following the mouse.

Without it the page still tells the whole story, and the island shows its starting picture. People who ask their device for less motion get no movement.

**The island doesn't rank anything.** Project rules say ranking lives only in the database. So the page holds a fixed list of answers for its made-up island, prepared once. It must never use real places.

## Checked
- 320, 375, 430, 768, 860, 1000, 1280 and 1920 wide: nothing scrolls sideways.
- Moving a friend by dragging, by tapping a face and then an area, and by keyboard in the list.
- Buttons, links and lists are at least 44 high, with a visible focus ring.
- Text at 200% on phone and laptop: page text stays complete. The island's labels crowd on a phone, but the list below says the same.
- Lowest text contrast is 6.34. The target is 4.5.
- The page makes no outside request.

Only checked in Chrome. **Not checked yet:** a real iPhone, Safari, Android, VoiceOver.

## Where it is still weaker than the references
- Pluck's characters are rich 3D drawings that move. Ours are flat and simple, as in the app.
- On a laptop the phone stands for the letter I. Most people should read FAIR, but ask two or three friends who haven't seen it.
- "How it works" is the calmest part and has the least surprise.
- The page is long on a phone, about 15 screens.

## To build it in Astro
- Replace the home page in `apps/web`, and reuse its `Face` and `KindPicture` parts.
- Load Geologica 500, 700 and 900 from `@fontsource/geologica`, already installed. No new package.
- Allow one small script. The first plan said the site needs none, so its tests may need to change.
- Move the island's list of answers into its own file.
- Update `design/website/PLAN.md`, then restyle the privacy page.
- Search once more that the made-up place names aren't real places in Cebu, including the five cafes: Harbour, Hillside, Garden, Bridge and Lookout.

## Questions for Hurveen
1. **Is this the one?** Recommended: yes. Open it on your phone too.
2. **May the site have one small script?** Recommended: yes. Moving a friend is the clearest way to feel what fair means.
3. **May Bea be the face of the website?** Recommended: yes. One friend is easier to remember than five.
