import { expect, test } from '@jest/globals';

import { arrange, nameWidth, type Box, type Offset } from './arrange';
import type { PersonLabel } from './labels';
import { numberPinWidth, type NumberPin } from './numberPins';

const FACE = 22;
/** `x` to the right and `y` down, in points. */
const at = (x: number, y: number) => ({ lat: -y, lon: x });
const label = (who: string, x: number, y: number, isLongest = false): PersonLabel => ({ key: who, face: 0, who, time: null, isLongest, ...at(x, y) });
const pin = (lowest: number, x: number, y: number): NumberPin => ({ key: `${lowest}`, look: 'outing', text: `${lowest}`, lowest, ...at(x, y) });
const place = (labels: PersonLabel[], pins: NumberPin[], { bounds = null, covered = [] }: { bounds?: Box | null; covered?: Box[] } = {}) =>
  arrange(labels, pins, { toPoint: ({ lat, lon }) => ({ x: lon, y: -lat }), covered, bounds, faceSize: FACE, textScale: 1 });

const around = (x: number, y: number, width: number, height: number): Box => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});
const numberBox = (x: number, y: number, { right, down }: Offset) => around(x + right, y + down, numberPinWidth('1'), 26);
const nameBox = (one: PersonLabel & { side: string }): Box => {
  const width = nameWidth(one, 1);
  const [x, y] = [one.lon, -one.lat];
  if (one.side === 'left' || one.side === 'right') return around(x + (one.side === 'left' ? -1 : 1) * (FACE / 2 + 1 + width / 2), y, width, 18);
  return around(x, y + (one.side === 'above' ? -21 : 21), width, 18);
};
const covers = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

/** Five starts as close as five separate pins can be: 22 points apart. */
const CROWDS: Record<string, [number, number][]> = {
  'in a cross': [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]],
  'in a row': [[0, 0], [22, 0], [44, 0], [66, 0], [88, 0]],
  'in a column': [[0, 0], [0, 22], [0, 44], [0, 66], [0, 88]],
  'in a ring': [[0, -19], [18, -6], [11, 15], [-11, 15], [-18, -6]],
};

test('with nothing near them, a name is below its face and a number above its dot', () => {
  const { labels, pins } = place([label('You', 0, 0)], [pin(1, 200, 0)]);

  expect(labels[0]?.side).toBe('below');
  expect(pins[0]?.offset.right).toBe(0);
  expect(pins[0]?.offset.down).toBeLessThan(0);
});

test.each(Object.entries(CROWDS))('five close starts %s never cover a name, wherever its area is', (_, spots) => {
  const covered: string[] = [];
  for (let x = -60; x <= 120; x += 5) {
    for (let y = -60; y <= 120; y += 5) {
      const { labels, pins } = place([label('You', x, y)], spots.map(([pinX, pinY], index) => pin(index + 1, pinX, pinY)));
      if (pins.some(({ lon, lat, offset }) => covers(nameBox(labels[0]!), numberBox(lon, -lat, offset)))) covered.push(`${x}, ${y}`);
    }
  }
  expect(covered).toEqual([]);
});

test('names do not cover each other, and the longest trip keeps the best place', () => {
  const { labels } = place([label('Ana', 0, 0), label('Ben', 24, 0), label('Kim', 12, 24, true)], []);
  const [ana, ben, kim] = labels.map(nameBox) as [Box, Box, Box];

  expect(labels[2]?.side).toBe('below');
  expect([covers(ana, ben), covers(ana, kim), covers(ben, kim)]).toEqual([false, false, false]);
});

test('names and numbers stay inside the map and clear of what lies over it', () => {
  const bounds = { left: 0, right: 300, top: 0, bottom: 200 };
  const button = { left: 240, right: 300, top: 0, bottom: 60 };
  const { labels, pins } = place([label('You', 14, 186)], [pin(1, 230, 45), pin(2, 100, 8)], { bounds, covered: [button] });
  const boxes = [nameBox(labels[0]!), ...pins.map(({ lon, lat, offset }) => numberBox(lon, -lat, offset))];

  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(bounds.left);
    expect(box.top).toBeGreaterThanOrEqual(bounds.top);
    expect(box.bottom).toBeLessThanOrEqual(bounds.bottom);
    expect(covers(box, button)).toBe(false);
  }
});

test('with no free place, a name takes the least covered one instead of disappearing', () => {
  const wall = Array.from({ length: 144 }, (_, index) => pin(index, (index % 12) * 16 - 88, Math.floor(index / 12) * 16 - 88));

  expect(place([label('You', 0, 0)], wall).labels).toHaveLength(1);
});
