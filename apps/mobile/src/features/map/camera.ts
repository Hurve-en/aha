import type { Region } from 'react-native-maps';

export type Spot = { lat: number; lon: number };
export type MapSize = { width: number; height: number };

/** Space around the outermost spots, so their pins stay whole and clear of what covers the map. */
export type Edge = { top: number; bottom: number; side: number };

/** Kept even on a very small map. */
const MIN_FIT = 40;
/** About 4 km across an iPhone. Closer in, an area would look like an address. */
const MAX_POINTS_PER_DEGREE = 10_000;

const RADIANS = Math.PI / 180;

/** Latitude as the map draws it (Web Mercator), in the same unit as longitude. */
export const toNorthing = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RADIANS) / 2)) / RADIANS;
const toLatitude = (northing: number) => (2 * Math.atan(Math.exp(northing * RADIANS)) - Math.PI / 2) / RADIANS;

/** The zoom. The map is never rotated or tilted, so one number is enough. */
export const pointsPerDegree = ({ longitudeDelta }: Region, width: number) => width / longitudeDelta;

/** The closest view that shows every spot inside the edge. Needs at least one spot. */
export function regionToFit(spots: Spot[], { width, height }: MapSize, edge: Edge): Region {
  const x = middleAndLength(spots.map(({ lon }) => lon));
  const y = middleAndLength(spots.map(({ lat }) => toNorthing(lat)));
  const fitWidth = Math.max(MIN_FIT, width - 2 * edge.side);
  const fitHeight = Math.max(MIN_FIT, height - edge.top - edge.bottom);
  const scale = Math.min(fitWidth / x.length, fitHeight / y.length, MAX_POINTS_PER_DEGREE);

  const fromMiddleToFit = height / 2 - (edge.top + fitHeight / 2);
  const northing = y.middle - fromMiddleToFit / scale;
  const halfHeight = height / 2 / scale;
  const north = toLatitude(northing + halfHeight);
  const south = toLatitude(northing - halfHeight);
  return {
    latitude: (north + south) / 2,
    longitude: x.middle,
    latitudeDelta: north - south,
    longitudeDelta: width / scale,
  };
}

/**
 * What to ask Apple Maps for, so that the whole map shows `region`. It fits what it is asked for between the
 * status bar and the home indicator, so this is the part of the region between them.
 */
export function insideSafeArea(region: Region, { height }: MapSize, { top, bottom }: Pick<Edge, 'top' | 'bottom'>): Region {
  const northEdge = toNorthing(region.latitude + region.latitudeDelta / 2);
  const southEdge = toNorthing(region.latitude - region.latitudeDelta / 2);
  const point = (northEdge - southEdge) / height;
  const north = toLatitude(northEdge - top * point);
  const south = toLatitude(southEdge + bottom * point);
  return { ...region, latitude: (north + south) / 2, latitudeDelta: north - south };
}

function middleAndLength(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { middle: (min + max) / 2, length: max - min };
}
