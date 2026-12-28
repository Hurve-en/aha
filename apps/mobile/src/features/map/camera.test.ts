import { expect, test } from '@jest/globals';
import type { Region } from 'react-native-maps';

import { pointsPerDegree, regionToFit, type Spot } from './camera';

const IPHONE = { width: 390, height: 425 };
const SMALL_PHONE = { width: 360, height: 280 };
const CREDIT_LINE = 20;
/** From a place's spot to the top of its pin. */
const PIN_HEIGHT = 37;

const edgeAbove = (covered: number) => ({ top: CREDIT_LINE + PIN_HEIGHT + 10, bottom: covered + 30, side: 48 });

const city: Spot[] = [
  { lat: 10.32, lon: 123.9 },
  { lat: 10.25, lon: 123.84 },
  { lat: 10.38, lon: 123.97 },
];
const farIslands: Spot[] = [
  { lat: 11.16, lon: 123.75 },
  { lat: 9.5, lon: 123.4 },
  { lat: 10.65, lon: 124.35 },
];

const northing = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

/** Where a spot lands on the screen, worked out from the region alone as Apple Maps does. */
function onScreen({ lat, lon }: Spot, region: Region, { width, height }: { width: number; height: number }) {
  const scale = width / region.longitudeDelta;
  return {
    x: width / 2 + (lon - region.longitude) * scale,
    y: height / 2 - (northing(lat) - northing(region.latitude)) * scale,
  };
}

test.each([
  ['a city group', city, IPHONE, 34],
  ['a city group above a tall sheet', city, IPHONE, 216],
  ['far islands', farIslands, IPHONE, 34],
  ['far islands above a tall sheet', farIslands, IPHONE, 216],
  ['far islands on a small phone above a tall sheet', farIslands, SMALL_PHONE, 124],
])('fits %s between the credit line and what covers the map', (_name, spots, size, coveredBottom) => {
  const region = regionToFit(spots, size, edgeAbove(coveredBottom));

  for (const spot of spots) {
    const { x, y } = onScreen(spot, region, size);
    expect(x).toBeGreaterThan(40);
    expect(x).toBeLessThan(size.width - 40);
    expect(y).toBeGreaterThan(CREDIT_LINE + PIN_HEIGHT + 5);
    expect(y).toBeLessThan(size.height - coveredBottom - 28);
  }
});

test('the region has the shape of the map, so Apple Maps shows exactly that much', () => {
  const region = regionToFit(city, IPHONE, edgeAbove(158));
  const top = onScreen({ lat: region.latitude + region.latitudeDelta / 2, lon: region.longitude }, region, IPHONE);

  expect(top.y).toBeCloseTo(0, 0);
});

test('stays at the size of a neighbourhood when everyone and the place are at one spot', () => {
  const spot = { lat: 10.32, lon: 123.9 };
  const region = regionToFit([spot, spot], IPHONE, edgeAbove(0));

  expect(region.longitudeDelta).toBeGreaterThan(0.03);
  expect(region.longitudeDelta).toBeLessThan(0.05);
  expect(onScreen(spot, region, IPHONE).x).toBeCloseTo(195);
});

test('still gives a real region when the sheet covers the whole map', () => {
  const region = regionToFit(city, SMALL_PHONE, edgeAbove(400));

  expect(Object.values(region).every(Number.isFinite)).toBe(true);
  expect(region.latitudeDelta).toBeGreaterThan(0);
});

test('gives the zoom as points for each degree of longitude', () => {
  expect(pointsPerDegree({ latitude: 10, longitude: 124, latitudeDelta: 1, longitudeDelta: 0.5 }, 390)).toBe(780);
});
