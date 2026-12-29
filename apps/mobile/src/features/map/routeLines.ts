import type { RouteLinesResponse, RoutePart } from '@aha/api';
import type { LatLng } from 'react-native-maps';

import type { Spot } from './camera';
import { decodeLine } from './decodeLine';

export type LegPart = { kind: RoutePart['kind']; points: LatLng[] };
/** One trip. `corners` are enough to fit the map to it. */
export type Leg = { parts: LegPart[]; corners: [Spot, Spot] };
export type RouteLines = {
  /** In the order of the plan. Null draws nothing. */
  toFirstStop: (Leg | null)[];
  betweenStops: (Leg | null)[];
};

const KINDS: string[] = ['road', 'ferry', 'walk'] satisfies RoutePart['kind'][];

export const readRouteLines = ({ to_first_stop, between_stops }: RouteLinesResponse): RouteLines => ({
  toFirstStop: to_first_stop.map(readLeg),
  betweenStops: between_stops.map(readLeg),
});

/** A trip with one damaged part is left out whole, because a road with a hole looks like another road. */
function readLeg(parts: unknown): Leg | null {
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const read = parts.flatMap((part: Partial<RoutePart> | null): LegPart[] => {
    const points = typeof part?.line === 'string' ? decodeLine(part.line) : null;
    return part?.kind && KINDS.includes(part.kind) && points ? [{ kind: part.kind, points }] : [];
  });
  return read.length === parts.length ? { parts: read, corners: cornersOf(read.flatMap(({ points }) => points)) } : null;
}

function cornersOf(points: LatLng[]): Leg['corners'] {
  const lats = points.map(({ latitude }) => latitude);
  const lons = points.map(({ longitude }) => longitude);
  return [
    { lat: Math.min(...lats), lon: Math.min(...lons) },
    { lat: Math.max(...lats), lon: Math.max(...lons) },
  ];
}

/** The middle of every ferry part. A ferry that several friends take has one. */
export function ferryMiddles(legs: Leg[]): LatLng[] {
  const ferries = legs.flatMap(({ parts }) => parts.filter(({ kind }) => kind === 'ferry'));
  const middles = ferries.map(({ points }) => {
    const [from, to] = [points[0]!, points.at(-1)!];
    return { latitude: (from.latitude + to.latitude) / 2, longitude: (from.longitude + to.longitude) / 2 };
  });
  return [...new Map(middles.map((middle) => [JSON.stringify(middle), middle])).values()];
}
