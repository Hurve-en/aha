import { expect, test } from '@jest/globals';

import { scrollToShow } from './scrollToShow';

const list = { offset: 100, height: 400 };

test.each([
  ['already in view: stays', { top: 120, evidenceTop: 216, bottom: 450 }, 100],
  ['ends below the list: scrolls just enough', { top: 300, evidenceTop: 396, bottom: 620 }, 220],
  ['starts above the list: scrolls back to the row', { top: 40, evidenceTop: 136, bottom: 300 }, 40],
  ['row and evidence are too tall together: the row is cut', { top: 300, evidenceTop: 396, bottom: 750 }, 350],
  ['the evidence alone is too tall: starts at its title', { top: 300, evidenceTop: 396, bottom: 900 }, 396],
])('%s', (_case, open, offset) => {
  expect(scrollToShow(open, list)).toBe(offset);
});
