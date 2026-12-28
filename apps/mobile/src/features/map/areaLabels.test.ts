import { expect, test } from '@jest/globals';

import { farFriendOutings, farFriendPlan, fiveOutings, samplePlan, tenPeopleOutings, tenPeoplePlan } from '../../fixtures';
import { matchPeople } from '../../outing';
import { areaLabels, arrangeLabels, frameOf } from './areaLabels';
import type { PersonLabel } from './labels';
import type { NumberPin } from './numberPins';

/** At this zoom, 0.001 degrees is 1 point. */
const ZOOM = 1000;
/** `x` to the right and `y` down, in points. */
const at = (x: number, y: number) => ({ lat: -y / ZOOM, lon: x / ZOOM });
const label = (who: string, x: number, y: number, isLongest = false): PersonLabel => ({ key: who, who, time: null, isLongest, ...at(x, y) });
const pin = (lowest: number, x: number, y: number): NumberPin => ({ key: `${lowest}`, look: 'result', text: `${lowest}`, lowest, ...at(x, y) });
const arrange = (labels: PersonLabel[], pins: NumberPin[], frame: Parameters<typeof arrangeLabels>[2]['frame'] = null) =>
  arrangeLabels(labels, pins, { pointsPerDegree: ZOOM, frame, textScale: 1 });

type Box = { left: number; right: number; top: number; bottom: number };
/** Measured in the design: "You" is 37 wide, and a label is 24 tall. */
const YOU_WIDTH = 37;
const boxOf = (x: number, y: number, { right, down }: { right: number; down: number }, width = YOU_WIDTH): Box => ({
  left: x + right - width / 2,
  right: x + right + width / 2,
  top: y + down - 12,
  bottom: y + down + 12,
});
/** The design's square: 28 wide, from 35 to 7 above its spot, with a white edge of 2. */
const squareOf = (x: number, y: number): Box => ({ left: x - 16, right: x + 16, top: y - 37, bottom: y - 5 });
const covers = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.1;

/** Five starts as close as five separate pins can be: 22 points apart. */
const CROWDS: Record<string, [number, number][]> = {
  'in a cross': [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]],
  'in a row': [[0, 0], [22, 0], [44, 0], [66, 0], [88, 0]],
  'in a column': [[0, 0], [0, 22], [0, 44], [0, 66], [0, 88]],
  'in a ring': [[0, -19], [18, -6], [11, 15], [-11, 15], [-18, -6]],
};

test('a label with nothing near it sits just below its spot', () => {
  expect(arrange([label('You', 0, 0)], [])).toMatchObject([{ right: 0, down: 14 }]);
});

test('three close pins, as in the Simulator, leave the whole label readable', () => {
  const spots: [number, number][] = [[17, 28], [20, -10], [3, 21]];
  const [you] = arrange([label('You', 0, 0)], spots.map(([x, y], index) => pin(index + 1, x, y)));

  expect(spots.filter(([x, y]) => covers(boxOf(0, 0, you!), squareOf(x, y)))).toEqual([]);
});

test.each(Object.entries(CROWDS))('five close starts %s never cover a label, wherever its area is', (_, spots) => {
  const pins = spots.map(([x, y], index) => pin(index + 1, x, y));
  const covered: string[] = [];
  for (let x = -60; x <= 120; x += 5) {
    for (let y = -60; y <= 120; y += 5) {
      const [you] = arrange([label('You', x, y)], pins);
      if (spots.some(([pinX, pinY]) => covers(boxOf(x, y, you!), squareOf(pinX, pinY)))) covered.push(`${x}, ${y}`);
    }
  }
  expect(covered).toEqual([]);
});

test('labels do not cover each other, and the longest trip keeps the best place', () => {
  const [ana, ben, kim] = arrange([label('Ana', 0, 0), label('Ben', 10, 0), label('Kim', 5, 5, true)], []);
  const boxes = [boxOf(0, 0, ana!), boxOf(10, 0, ben!), boxOf(5, 5, kim!)] as const;

  expect(kim).toMatchObject({ right: 0, down: 14 });
  expect([covers(boxes[0], boxes[1]), covers(boxes[0], boxes[2]), covers(boxes[1], boxes[2])]).toEqual([false, false, false]);
});

test('a label moves inside the frame, away from the edge', () => {
  const frame = { left: 0, right: 300, top: 0, bottom: 200 };
  const [you] = arrange([label('You', 5, 195)], [], frame);
  const box = boxOf(5, 195, you!);

  expect(box.left).toBeGreaterThanOrEqual(frame.left);
  expect(box.bottom).toBeLessThanOrEqual(frame.bottom);
});

test('with no free place, a label takes the least covered one instead of disappearing', () => {
  const wall = Array.from({ length: 400 }, (_, index) => pin(index, (index % 20) * 16 - 160, Math.floor(index / 20) * 16 - 160));

  expect(arrange([label('You', 0, 0)], wall)).toHaveLength(1);
});

test('the frame starts below the size button and ends above what covers the bottom', () => {
  const region = { latitude: 0, longitude: 0, latitudeDelta: 0.2, longitudeDelta: 0.4 };
  const frame = frameOf(region, ZOOM, 34);

  expect(frame.left).toBeCloseTo(-196);
  expect(frame.right).toBeCloseTo(196);
  expect(frame.top).toBeCloseTo(-44, 0);
  expect(frame.bottom).toBeCloseTo(66, 0);
});

const four = matchPeople(samplePlan.travellers, fiveOutings.origins);
const says = (labels: PersonLabel[]) => labels.map(({ who, time }) => [who, time].filter(Boolean).join(' '));

test('shows total travel: only the longest in the small map, everyone in the bigger one', () => {
  const [first] = fiveOutings.outings;

  expect(says(areaLabels(four, null, true, ZOOM))).toEqual(['You', 'Ana', 'Ben', 'Carlo']);
  expect(says(areaLabels(four, first!, false, ZOOM))).toEqual(['You', 'Ana', 'Ben 49 min', 'Carlo']);
  expect(says(areaLabels(four, first!, true, ZOOM))).toEqual(['You 28 min', 'Ana 45 min', 'Ben 49 min', 'Carlo 33 min']);
});

test('friends who share an area share a label, up to 10 people', () => {
  const ten = matchPeople(tenPeoplePlan.travellers, tenPeopleOutings.origins);

  expect(says(areaLabels(ten, null, false, ZOOM))).toEqual(['You + Gia + Migs', 'Ana + Dea', '3 people', 'Carlo + Fritz']);
});

test('a far friend keeps their own label when the others share one', () => {
  const people = matchPeople(farFriendPlan.travellers, farFriendOutings.origins);

  expect(says(areaLabels(people, farFriendOutings.outings[0]!, false, 100))).toEqual(['3 people', 'Ben 3h 49m']);
});
