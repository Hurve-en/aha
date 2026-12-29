import { size } from '../../theme';
import type { PersonLabel } from './labels';
import { numberPinWidth, type NumberPin } from './numberPins';

export type Box = { left: number; right: number; top: number; bottom: number };
type Point = { x: number; y: number };
/** How far something's middle is from its spot, in points. */
export type Offset = { right: number; down: number };

export type PlacedLabel = PersonLabel & { side: Side };
export type PlacedPin = NumberPin & { offset: Offset };

export const NAME = { height: 18, maxWidth: 180, gap: 1, padding: 5 } as const;
/** `rise` is from the exact spot to the number's middle. */
export const PIN = { dot: 9, ring: 2, rise: 20, farRise: 34, beside: 11, farBeside: 29, besideRise: 11 } as const;

/** In the order they are tried. */
const SIDES = ['below', 'right', 'left', 'above'] as const;
type Side = (typeof SIDES)[number];

const LETTER = 8;

type Scene = {
  /** From a place on earth to a point on the map. */
  toPoint: (spot: { lat: number; lon: number }) => Point;
  /** Buttons, the status bar and the credit. */
  covered: Box[];
  /** The edges of the map. Null once the user has moved it. */
  bounds: Box | null;
  faceSize: number;
  textScale: number;
};

/**
 * Faces and dots stand on their exact spots. Names go beside their face, the picked person first,
 * and then numbers go above their dot, or to the nearest free side. With no free side, the least covered one wins.
 */
export function arrange(labels: PersonLabel[], pins: NumberPin[], { toPoint, covered, bounds, faceSize, textScale }: Scene) {
  const spots = [
    ...labels.map((label) => boxAround(toPoint(label), faceSize, faceSize)),
    ...pins.map((pin) => boxAround(toPoint(pin), PIN.dot, PIN.dot)),
  ];
  const byImportance = [...labels].sort((a, b) => Number(b.isPicked) - Number(a.isPicked));
  const names = byImportance.map((label) => SIDES.map((side) => nameBox(toPoint(label), nameWidth(label, textScale), faceSize, side)));
  const numbers = pins.map((pin) => {
    const { x, y } = toPoint(pin);
    const width = numberPinWidth(pin.text) + PIN.ring;
    return offsetsOf(pin.text).map(({ right, down }) => boxAround({ x: x + right, y: y + down }, width, size.pin + PIN.ring));
  });

  const chosen = settle([...names, ...numbers], { spots, covered, bounds });
  return {
    labels: labels.map((label): PlacedLabel => ({ ...label, side: SIDES[chosen[byImportance.indexOf(label)]!]! })),
    pins: pins.map((pin, index): PlacedPin => ({ ...pin, offset: offsetsOf(pin.text)[chosen[labels.length + index]!]! })),
  };
}

/** Who a tap is on: the nearest face or name, each with at least 44 points to touch. */
export function labelAt(tap: Point, labels: PlacedLabel[], { toPoint, faceSize, textScale }: Pick<Scene, 'toPoint' | 'faceSize' | 'textScale'>) {
  const [nearest] = labels
    .flatMap((label) => {
      const spot = toPoint(label);
      const boxes = [boxAround(spot, faceSize, faceSize), nameBox(spot, nameWidth(label, textScale), faceSize, label.side)];
      return boxes.filter((box) => isInTouchArea(tap, box)).map((box) => ({ label, distance: distanceTo(tap, box) }));
    })
    .sort((a, b) => a.distance - b.distance);
  return nearest?.label;
}

function isInTouchArea({ x, y }: Point, { left, right, top, bottom }: Box) {
  const reach = (length: number) => Math.max(length, size.minTouch) / 2;
  return Math.abs(x - (left + right) / 2) <= reach(right - left) && Math.abs(y - (top + bottom) / 2) <= reach(bottom - top);
}

const distanceTo = ({ x, y }: Point, { left, right, top, bottom }: Box) =>
  Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));

type Around = Pick<Scene, 'covered' | 'bounds'> & { spots: Box[] };

const ROUNDS = 4;
/** Covering another pin a little is better than covering a button or the credit. */
const KEEP_CLEAR = 100;

/** Picks one box for each item. In the later rounds, an item can make room for the ones placed after it. */
function settle(items: Box[][], { spots, covered, bounds }: Around): number[] {
  const chosen: number[] = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    const before = chosen.join();
    items.forEach((choices, index) => {
      const others = chosen.flatMap((choice, other) => (other === index ? [] : items[other]![choice]!));
      chosen[index] = leastCovered(choices, { spots: [...spots, ...others], covered, bounds });
    });
    if (chosen.join() === before) break;
  }
  return chosen;
}

/** The first free box, or the one with the smallest part covered or outside the map. */
function leastCovered(choices: Box[], { spots, covered, bounds }: Around): number {
  let best = { index: 0, hidden: Infinity };
  for (const [index, box] of choices.entries()) {
    const outside = bounds ? areaOf(box) - overlap(box, bounds) : 0;
    const partOver = (others: Box[]) => others.reduce((sum, other) => sum + overlap(box, other), 0);
    const hidden = outside + KEEP_CLEAR * partOver(covered) + partOver(spots);
    // A little is allowed, so rounding never moves anything.
    if (hidden < 1) return index;
    if (hidden < best.hidden) best = { index, hidden };
  }
  return best.index;
}

/** From the nearest to the farthest, above before below. */
function offsetsOf(text: string): Offset[] {
  const { rise, farRise, beside, farBeside, besideRise } = PIN;
  const aside = numberPinWidth(text) / 2 + beside;
  const farAside = numberPinWidth(text) / 2 + farBeside;
  const at = (rights: number[], downs: number[]) => downs.flatMap((down) => rights.map((right) => ({ right, down })));
  return [
    ...at([0], [-rise, rise]),
    ...at([aside, -aside], [-besideRise, besideRise, 0]),
    ...at([aside / 2, -aside / 2], [-rise, rise]),
    ...at([aside, -aside], [-rise, rise]),
    ...at([farAside, -farAside], [-besideRise, besideRise, 0, -rise, rise]),
    ...at([0, aside / 2, -aside / 2, aside, -aside], [-farRise, farRise]),
  ];
}

/** As wide as every name and time in it, up to the most that fits. */
export const nameWidth = ({ who, time }: PersonLabel, textScale: number) =>
  Math.min(NAME.maxWidth, [who, time].filter(Boolean).join(' ').length * LETTER * textScale + 2 * NAME.padding);

function nameBox({ x, y }: Point, width: number, faceSize: number, side: Side): Box {
  const aside = faceSize / 2 + NAME.gap + width / 2;
  const down = faceSize / 2 + NAME.gap + NAME.height / 2;
  const middles: Record<Side, Point> = {
    below: { x, y: y + down },
    right: { x: x + aside, y },
    left: { x: x - aside, y },
    above: { x, y: y - down },
  };
  return boxAround(middles[side], width, NAME.height);
}

const boxAround = ({ x, y }: Point, width: number, height: number): Box => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

const areaOf = ({ left, right, top, bottom }: Box) => (right - left) * (bottom - top);

function overlap(a: Box, b: Box): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}
