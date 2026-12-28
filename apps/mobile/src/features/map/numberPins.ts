import type { Outing } from '@aha/api';

import { map, size } from '../../theme';
import { toNorthing, type Spot } from './camera';

/** `result` and `chosen` are square and count results. `stop` is round and counts a chosen outing's stops. */
export type NumberPin = Spot & { key: string; look: 'result' | 'chosen' | 'stop'; text: string; lowest: number };

type Numbered = Spot & { numbers: number[]; lowest: number };

/** Where each outing starts, or the stops of the chosen one. Pins that nearly touch are one pin with every number. */
export function numberPins(outings: Outing[], chosen: Outing | null, pointsPerDegree: number): NumberPin[] {
  if (chosen && chosen.stops.length > 1) {
    return joinClose(chosen.stops, map.mergeDistanceChosen / pointsPerDegree).map((pin) => toPin(pin, 'stop'));
  }
  const starts = outings.flatMap(({ stops }) => stops.slice(0, 1));
  if (chosen) {
    const index = outings.indexOf(chosen);
    return starts.slice(index, index + 1).map(({ lat, lon }) => toPin({ lat, lon, numbers: [index + 1], lowest: index + 1 }, 'chosen'));
  }
  return joinClose(starts, map.mergeDistance / pointsPerDegree).map((pin) => toPin(pin, 'result'));
}

const toPin = ({ lat, lon, numbers, lowest }: Numbered, look: NumberPin['look']): NumberPin => ({
  key: `${look}-${lowest}`,
  look,
  lat,
  lon,
  text: numberWords(numbers),
  lowest,
});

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

/** The dot's middle is the exact spot, and the number stands `above` it. Sizes include the white edges. */
export const NUMBER_PIN = { edge: 2, dot: 11, above: 5, height: size.placePin + 4 } as const;

const SHARED_WIDTH = 44;
const CHARACTER = 8;
const SIDES = 12;

export const numberPinWidth = (text: string) =>
  text.length === 1 ? NUMBER_PIN.height : Math.max(SHARED_WIDTH, text.length * CHARACTER + SIDES);

const LAYERS = { person: 0, longest: 100, number: 200 } as const;
const LAST = 99;

/** Which pin is on top when they overlap. The first in a list is above the next, so the order never changes by itself. */
export const layerOf = (kind: keyof typeof LAYERS, index: number) => LAYERS[kind] + LAST - index;

export const MAX_PIN_TEXT_SCALE = 1.2;
