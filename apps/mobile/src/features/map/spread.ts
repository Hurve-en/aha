import { size } from '../../theme';
import { toNorthing, type Spot } from './camera';
import type { PersonLabel } from './labels';
import { PLACE_PIN } from './pins';

/** `shift` is how far down the label sits from its spot, in points. */
export type SpreadLabel = PersonLabel & { shift: number };

type Box = { left: number; right: number; top: number; bottom: number };

const BESIDE_SPOT = 22;
/** On the spot, below it or above it. The first one that is free wins. */
const SHIFTS = [0, BESIDE_SPOT, -BESIDE_SPOT];
/** The furthest a label's edge gets from its spot. */
export const LABEL_REACH = BESIDE_SPOT + size.personPin / 2;

const LETTER_WIDTH = 6.5;
const LABEL_SIDES = 19;

/** Moves labels a little when a place or another label would hide them. The longest trip chooses first. */
export function spreadLabels(labels: PersonLabel[], places: Spot[], pointsPerDegree: number): SpreadLabel[] {
  const toPoint = ({ lat, lon }: Spot) => ({ x: lon * pointsPerDegree, y: -toNorthing(lat) * pointsPerDegree });
  const taken = places.flatMap((place) => placeBoxes(toPoint(place)));
  const shifts = new Map<string, number>();

  for (const label of [...labels].sort((a, b) => Number(b.isLongest) - Number(a.isLongest))) {
    const { x, y } = toPoint(label);
    const options = SHIFTS.map((shift) => {
      const box = boxAround(x, y + shift, labelWidth(label), size.personPin);
      return { shift, box, hidden: taken.reduce((sum, other) => sum + overlap(box, other), 0) };
    });
    const best = options.reduce((a, b) => (b.hidden < a.hidden ? b : a));
    taken.push(best.box);
    shifts.set(label.key, best.shift);
  }
  return labels.map((label) => ({ ...label, shift: shifts.get(label.key) ?? 0 }));
}

function placeBoxes({ x, y }: { x: number; y: number }): Box[] {
  const { dot, square } = PLACE_PIN;
  return [boxAround(x, y, dot, dot), boxAround(x, y - (dot + square) / 2, square, square)];
}

const labelWidth = ({ who, time }: PersonLabel) => (who.length + (time?.length ?? 0)) * LETTER_WIDTH + LABEL_SIDES;

const boxAround = (x: number, y: number, width: number, height: number): Box => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

function overlap(a: Box, b: Box): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}
