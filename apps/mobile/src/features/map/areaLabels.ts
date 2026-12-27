import type { Outing } from '@aha/api';
import type { Region } from 'react-native-maps';

import type { Person } from '../../outing';
import { size } from '../../theme';
import { toNorthing, type Spot } from './camera';
import { personLabels, type PersonLabel } from './labels';
import { NUMBER_PIN, numberPinWidth, type NumberPin } from './numberPins';

/** `right` and `down` are how far the label's middle sits from its area's spot, in points. */
export type AreaLabel = PersonLabel & { right: number; down: number };

type Box = { left: number; right: number; top: number; bottom: number };
type Offset = { right: number; down: number };

export const HALO_RADIUS = 22;
export const MAX_LABEL_WIDTH = 200;
/** The furthest a label's middle can be from its spot. */
export const REACH = { right: 72, down: 48 } as const;

const JUST_BELOW: Offset = { right: 0, down: 2 + size.personPin / 2 };
const STEP = 6;
const stepsTo = (reach: number) => Array.from({ length: (2 * reach) / STEP + 1 }, (_, index) => index * STEP - reach);
const moved = ({ right, down }: Offset) => Math.hypot(right - JUST_BELOW.right, down - JUST_BELOW.down);
/** Just below the spot, then further and further from there. */
const OFFSETS: Offset[] = [
  JUST_BELOW,
  ...stepsTo(REACH.down).flatMap((down) => stepsTo(REACH.right).map((right) => ({ right, down }))),
].sort((a, b) => moved(a) - moved(b));

const LETTER = 7;
const SIDES = 23;
/** The credit line and the size button are above this. */
const FRAME = { top: 56, side: 4 };

/** Everyone's total travel at their area when an outing is chosen. The small map has room for the longest only. */
export function areaLabels(people: Person[], chosen: Outing | null, isBig: boolean, pointsPerDegree: number): PersonLabel[] {
  const labels = personLabels(people, chosen && asPlace(chosen), pointsPerDegree);
  return isBig ? labels : labels.map((label) => (label.isLongest ? label : { ...label, time: null }));
}

/** The first stop, with each person's whole travel as their trip, which is what `personLabels` reads. */
function asPlace({ stops, trips, longest_total_minutes, group_total_minutes, needs_ferry }: Outing) {
  const [first] = stops;
  if (!first) return null;
  return {
    ...first,
    // Not read. Slice 1's type, which `personLabels` still uses, has no malls.
    category: 'restaurant' as const,
    kind: 'restaurant' as const,
    trips: trips.map(({ to_first_stop, total_minutes }) => ({ ...to_first_stop, minutes: total_minutes })),
    longest_trip_minutes: longest_total_minutes,
    total_trip_minutes: group_total_minutes,
    needs_ferry,
  };
}

/** The part of a view where labels are clear of the buttons and the screen's edges. */
export function frameOf(region: Region, pointsPerDegree: number, coveredBottom: number): Box {
  const { latitude, longitude, latitudeDelta, longitudeDelta } = region;
  const y = (lat: number) => -toNorthing(lat) * pointsPerDegree;
  return {
    left: (longitude - longitudeDelta / 2) * pointsPerDegree + FRAME.side,
    right: (longitude + longitudeDelta / 2) * pointsPerDegree - FRAME.side,
    top: y(latitude + latitudeDelta / 2) + FRAME.top,
    bottom: y(latitude - latitudeDelta / 2) - coveredBottom,
  };
}

/**
 * Puts each label where no number and no other label covers it. The longest trip chooses first.
 * It stays on its circle if it can, then goes further out, and only then takes the least covered place.
 */
export function arrangeLabels(
  labels: PersonLabel[],
  pins: NumberPin[],
  { pointsPerDegree, frame, textScale }: { pointsPerDegree: number; frame: Box | null; textScale: number },
): AreaLabel[] {
  const toPoint = ({ lat, lon }: Spot) => ({ x: lon * pointsPerDegree, y: -toNorthing(lat) * pointsPerDegree });
  const taken = pins.flatMap((pin) => pinBoxes(toPoint(pin), pin.text));
  const offsets = new Map<string, Offset>();

  for (const label of [...labels].sort((a, b) => Number(b.isLongest) - Number(a.isLongest))) {
    const { x, y } = toPoint(label);
    const width = labelWidth(label, textScale);
    const boxAt = ({ right, down }: Offset) => boxAround(x + right, y + down, width, size.personPin);
    const hiddenAt = (offset: Offset) => {
      const box = boxAt(offset);
      const outside = frame ? width * size.personPin - overlap(box, frame) : 0;
      return taken.reduce((sum, other) => sum + overlap(box, other), outside);
    };
    const isFree = (offset: Offset) => hiddenAt(offset) < 0.01;
    const isOnCircle = (offset: Offset) => distanceTo(boxAt(offset), x, y) < HALO_RADIUS;
    const best =
      OFFSETS.find((offset) => isOnCircle(offset) && isFree(offset)) ??
      OFFSETS.find(isFree) ??
      OFFSETS.reduce((a, b) => (hiddenAt(b) < hiddenAt(a) ? b : a));
    taken.push(boxAt(best));
    offsets.set(label.key, best);
  }
  return labels.map((label) => ({ ...label, ...(offsets.get(label.key) ?? JUST_BELOW) }));
}

function pinBoxes({ x, y }: { x: number; y: number }, text: string): Box[] {
  const { dot, above, height } = NUMBER_PIN;
  return [boxAround(x, y, dot, dot), boxAround(x, y - above - height / 2, numberPinWidth(text), height)];
}

const labelWidth = ({ who, time }: PersonLabel, textScale: number) =>
  Math.min(MAX_LABEL_WIDTH, (who.length + (time?.length ?? 0)) * LETTER * textScale + SIDES);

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

const distanceTo = ({ left, right, top, bottom }: Box, x: number, y: number) =>
  Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
