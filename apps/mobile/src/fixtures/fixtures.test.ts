import { expect, test } from '@jest/globals';
import type { SuggestResponse } from '@aha/api';

import * as fixtures from './index';

const answers = Object.entries(fixtures).filter(
  (entry): entry is [string, SuggestResponse] => typeof entry[1] === 'object' && 'places' in entry[1],
);

test('covers 0, 1, 2 and 3 places', () => {
  expect(new Set(answers.map(([, answer]) => answer.places.length))).toEqual(new Set([0, 1, 2, 3]));
});

test.each(answers)('%s agrees with itself, in fair order', (_name, { places, origins }) => {
  for (const place of places) {
    const minutes = place.trips.map((trip) => trip.minutes);
    expect(place.trips).toHaveLength(origins.length);
    expect(place.longest_trip_minutes).toBe(Math.max(...minutes));
    expect(place.total_trip_minutes).toBe(minutes.reduce((sum, value) => sum + value, 0));
    expect(place.needs_ferry).toBe(place.trips.some((trip) => trip.needs_ferry));
  }
  const fairest = [...places].sort(
    (a, b) => a.longest_trip_minutes - b.longest_trip_minutes || a.total_trip_minutes - b.total_trip_minutes,
  );
  expect(places).toEqual(fairest);
});
