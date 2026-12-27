import { size } from '../../theme';

const LAYERS = { other: 0, person: 100, normal: 200, longest: 300, chosen: 400 } as const;
const LAST = 99;

/** Which pin is on top when they overlap. The first in a list is above the next, so the order never changes by itself. */
export const pinLayer = (kind: keyof typeof LAYERS, index: number) => LAYERS[kind] + LAST - index;

export const MAX_PIN_TEXT_SCALE = 1.2;

const RING = 2;
/** A place pin: a square with a white ring, standing on a dot whose middle is the exact spot. */
export const PLACE_PIN = { ring: RING, dot: 10, square: size.placePin + 2 * RING } as const;
