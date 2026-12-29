# AHA's new look: plan

Two directions to choose from, drawn in [screens.html](screens.html). `DESIGN_SYSTEM.md` stays as it is until Hurveen picks one.

## Why it looks like an MVP
1. **Everything has the same weight.** Rows, boxes and labels are one size and one outline, so nothing leads.
2. **Too many small facts.** Results open with two explanations and two column titles, and each row has 6 or 7 facts.
3. **No pictures.** A mall and a beach look the same.
4. **The people are missing.** "Who's coming?" is mostly blank, though the group is the whole point.

## Personality: candid, calm, barkada
Candid: it says what it doesn't know. Calm: one answer first. Barkada: it's about your friends, not a map.

## What we borrow from Apple, and what we don't
| From Apple's guidelines | In AHA |
|---|---|
| [Remove what isn't needed, so every element earns its place](https://developer.apple.com/design/human-interface-guidelines/design-principles) | One explanation, fewer facts per row |
| [Group with space, shapes or lines](https://developer.apple.com/design/human-interface-guidelines/layout) | Space and thin lines replace the boxes in A. Cards group in B |
| [Few typefaces; size and weight show importance](https://developer.apple.com/design/human-interface-guidelines/typography) | One font per version. The minutes are 2 to 6 times bigger than anything near them |
| [One colour, one meaning, and never colour alone](https://developer.apple.com/design/human-interface-guidelines/color) | Every state also has a number, word, shape or outline |
| [Dark colours aren't flipped light ones](https://developer.apple.com/design/human-interface-guidelines/dark-mode) | A separate dark set |
| [Brief motion that people can interrupt](https://developer.apple.com/design/human-interface-guidelines/motion) | Short, with a fade for Reduce Motion |

Not borrowed: Apple's font, blue, glass effect and symbols. **Only AHA has** everyone's minutes as the design itself.

## The two ideas
- **A, The ruler.** Black, white and one mango yellow. Each trip is a mark on a ruler of minutes, which opens into bars. Font: Geologica.
- **B, The barkada.** Flat colours. Each friend is a shape with a face, seen on every screen where travel appears. Outings stack like cards, and the opened card fills the screen. Font: Baloo 2.

**Recommendation: B.** It fixes the two biggest gaps, no people and no pictures, and is the harder one to forget. It costs more: ten shapes, six pictures and the card motion.

## Building it
- `react-native-svg`, already installed, draws every shape and picture. React Native's own `Animated` covers the motion. The new fonts are free Expo packages; Hurveen approves them first. Both have the ₱ sign.
- Apple Maps can't be recoloured, only muted or dark. Keep its logo and legal link visible, and the OpenStreetMap credit.
- **Large text:** B's stack becomes a normal list, and A's number moves above the names. Not drawn yet.
- **Photos** would need our own shots, written permission from each place, or a paid source with rules on showing and storing them.
