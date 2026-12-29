import type { Outing } from '@aha/api';

import { map, size } from '../../theme';
import { toNorthing, type Spot } from './camera';

/** `outing` is square and counts results. `stop` is round and counts an opened outing's stops. */
export type NumberPin = Spot & { key: string; look: 'outing' | 'stop'; text: string; lowest: number };

type Numbered = Spot & { numbers: number[]; lowest: number };

/** Where each outing starts, or the stops of the opened one. Pins that nearly touch are one pin with every number. */
export function numberPins(shown: Outing[] | Outing, pointsPerDegree: number): NumberPin[] {
  const [look, spots, distance] = Array.isArray(shown)
    ? (['outing', shown.flatMap(({ stops }) => stops.slice(0, 1)), map.mergeDistance] as const)
    : (['stop', shown.stops, map.mergeDistanceStops] as const);
  return joinClose(spots, distance / pointsPerDegree).map(({ lat, lon, numbers, lowest }) => ({
    key: `${look}-${lowest}`,
    look,
    lat,
    lon,
    text: numberWords(numbers),
    lowest,
  }));
}

/** A joined pin stands on its lowest number's spot, so no two pins are ever closer than `minDistance`. */
function joinClose(spots: Spot[], minDistance: number): Numbered[] {
  const pins: Numbered[] = [];
  spots.forEach(({ lat, lon }, index) => {
    const near = pins.find((pin) => Math.hypot(pin.lon - lon, toNorthing(pin.lat) - toNorthing(lat)) < minDistance);
    if (near) near.numbers.push(index + 1);
    else pins.push({ lat, lon, numbers: [index + 1], lowest: index + 1 });
  });
  return pins;
}

/** "1, 3", or "1–3" for three or more in a row. The numbers must be in order. */
export function numberWords(numbers: number[]): string {
  const runs: number[][] = [];
  for (const number of numbers) {
    const run = runs.at(-1);
    if (run?.at(-1) === number - 1) run.push(number);
    else runs.push([number]);
  }
  return runs.map((run) => (run.length > 2 ? `${run[0]}–${run.at(-1)}` : run.join(', '))).join(', ');
}

const CHARACTER = 8;
const SIDES = 12;

/** Without its white edge. */
export const numberPinWidth = (text: string) => (text.length === 1 ? size.pin : text.length * CHARACTER + SIDES);

const LAYERS = { ferry: 0, person: 100, picked: 200, number: 300 } as const;
const LAST = 99;

/** Which pin is on top when they overlap. The first in a list is above the next, so the order never changes by itself. */
export const layerOf = (kind: keyof typeof LAYERS, index: number) => LAYERS[kind] + LAST - index;

export const MAX_PIN_TEXT_SCALE = 1.2;
