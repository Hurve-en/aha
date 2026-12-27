# Project memory: AHA

The shared task board. The Orchestrator updates it at every handoff. After a crash or restart, read this first, then run `git worktree list`.

## Now
- **Current phase:** planning
- **Last thing that ran:** repo setup
- **Next action:** finish the four planning tasks, then Hurveen picks a design
- **Blocked by:** Gmail tools don't load in the Claude session, so design references go on a private page until they do

## Task board
States: todo, doing, checking, done, blocked. A task stops after 3 failed tries.

| ID | Task | Agent | Branch | State | Tries |
|---|---|---|---|---|---|
| P1 | PRD, roadmap and privacy notice | Product | `docs/product` | doing | 1 |
| P2 | Architecture, API, database design, travel times, project rules | Architect | `docs/architecture` | doing | 1 |
| P3 | First 20 Cebu places, one on an island | Place data | `data/first-places` | doing | 1 |
| P4 | Design plan, then references | UI/UX designer | `design/references` | doing | 1 |
| P5 | Check the four results against each other | Manager | - | todo | 0 |
| S1 | Slice 1: top 3 | Backend, Mobile | - | todo | 0 |
| S2 | Slice 2: accounts and saved plans | Backend, Mobile | - | todo | 0 |
| S3 | Slice 3: friend link and response page | Backend, Web | - | todo | 0 |
| S4 | Slice 4: ratings and trending | Backend, Mobile | - | todo | 0 |
| S5 | Slice 5: website | Web | - | todo | 0 |

## Decisions
| Date | Decision | Why | What we gave up |
|---|---|---|---|
| 2026-12-27 | Fair means the longest trip is the shortest. Ties go to the lower total travel time | "Equal" alone can pick a place that is far for everyone | Friends who live close together may travel more |
| 2026-12-27 | Cover the whole Cebu province, including islands. Mark trips that need a ferry | Hurveen's choice | Ferry waiting time is unreliable, so those times are less exact |
| 2026-12-27 | Travel times come from OSRM, run on the Mac. Calculate area-to-place times once and save them | No cost per search | No live traffic |
| 2026-12-27 | Friends' starting points are chosen from a list of Cebu areas, never exact addresses | Privacy, and it makes saved travel times possible | Less exact than GPS |
| 2026-12-27 | Places start from OpenStreetMap, with prices and gaps researched by us | Free, and may be stored with credit | Manual work to keep prices current |
| 2026-12-27 | Trending means recent with many views, or strong ratings and reviews. YouTube videos are shown beside a place but not scored | YouTube's rules limit combining its data. TikTok's research access isn't open to us | No automatic trending score |
| 2026-12-27 | Google ratings are looked up live for a short list and never stored | Google's rules, and a small free limit | Ratings can't rank every place |
| 2026-12-27 | Only the organizer has an account. Friends respond through an expiring link and see no areas or travel times | Quick to use, and private | Anyone with the link can respond |
| 2026-12-27 | Build in 5 slices, Android first | A working result early | iPhone users wait |

## How we work
- Branch from `dev` for every task. Checked work merges into `dev`. Only Hurveen approves `dev` into `main`.
- Nobody approves their own work.
- The repo is public: no keys, personal details or real friends' data.
- Ask Hurveen before spending money, publishing, deleting data or changing an online database.

## Things to know
- OpenStreetMap returned 1,123 named entries for Cebu on 2026-12-27, but no kart tracks, prices or ratings.
- The Android SDK is in `~/Library/Android/sdk`. `adb` and `emulator` are not on the PATH.
