import { expect, test } from '@jest/globals';

import type { PersonLabel } from './labels';
import { spreadLabels } from './spread';

/** At this zoom, 0.001 degrees is 1 point. */
const ZOOM = 1000;
const HALF_LABEL = 12;
/** A place pin's square, from its spot upwards. */
const SQUARE = { top: 37, bottom: 5 };

/** `x` to the right and `y` down, in points. */
const at = (x: number, y: number) => ({ lat: -y / ZOOM, lon: x / ZOOM });
const label = (who: string, x: number, y: number, isLongest = false): PersonLabel => ({
  key: who,
  who,
  time: null,
  isLongest,
  ...at(x, y),
});
const shifts = (labels: PersonLabel[], places: { lat: number; lon: number }[]) =>
  spreadLabels(labels, places, ZOOM).map(({ shift }) => shift);

test('labels with nothing on them stay on their spot', () => {
  expect(shifts([label('You', 0, 0), label('Ana', 100, 0)], [at(50, 0)])).toEqual([0, 0]);
});

test('a label moves off a place in the same spot', () => {
  const [shift = 0] = shifts([label('You', 0, 0)], [at(0, 0)]);

  expect(shift - HALF_LABEL).toBeGreaterThanOrEqual(SQUARE.bottom);
});

test('one place never hides more than a third of a label, wherever it is', () => {
  for (let y = -80; y <= 80; y++) {
    const [shift = 0] = shifts([label('You', 0, 0)], [at(0, y)]);
    const hidden = Math.min(shift + HALF_LABEL, y - SQUARE.bottom) - Math.max(shift - HALF_LABEL, y - SQUARE.top);
    expect(hidden).toBeLessThanOrEqual(8);
  }
});

test('the longest trip picks its position first, and the next label avoids it', () => {
  const [you = 0, kim = 0] = shifts([label('You', 10, 0), label('Kim', 0, 0, true)], []);

  expect(kim).toBe(0);
  expect(Math.abs(you - kim)).toBeGreaterThan(20);
});

test('keeps the order and the words of the labels', () => {
  const labels = [label('You', 0, 0), label('Kim', 0, 5, true), label('Ana', 5, 0)];

  expect(spreadLabels(labels, [at(0, 0)], ZOOM)).toMatchObject(labels);
});
