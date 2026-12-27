// Made-up areas, places and times, for tests and previews only. No shipped file may import this folder.
import type { Area, Category, Origin, PublicPlace, SuggestedPlace, SuggestResponse, Trip } from '@aha/api';

import type { ApiFailure } from '../api';
import type { MapPerson } from '../features/map/TripMap';
import type { PlanState } from '../plan';

const area = (id: string, name: string, municipality: string, lat: number, lon: number, island: string | null = null) =>
  ({ id, name, municipality, island, lat, lon }) satisfies Area;

const mango = area('sample-city-mango', 'Mango, Sample City', 'Sample City', 10.32, 123.9);
const papaya = area('sample-city-papaya', 'Papaya, Sample City', 'Sample City', 10.3, 123.88);
const coconut = area('coconut', 'Coconut', 'Coconut', 10.25, 123.84);
const guava = area('guava', 'Guava', 'Guava', 10.38, 123.97);
const starfruit = area('starfruit', 'Starfruit', 'Starfruit', 11.16, 123.75, 'Starfruit Island');

export const areas: Area[] = [coconut, guava, mango, papaya, starfruit];

export const categories: Category[] = [
  { category: 'restaurant', place_count: 12 },
  { category: 'games', place_count: 5 },
  { category: 'beach', place_count: 4 },
  { category: 'attraction', place_count: 3 },
];

const originOf = ({ id, name, lat, lon }: Area): Origin => ({ area_id: id, name, lat, lon });

const place = (details: Partial<PublicPlace> & Pick<PublicPlace, 'id' | 'name'>, trips: (number | Trip)[]): SuggestedPlace => {
  const fullTrips = trips.map((trip) => (typeof trip === 'number' ? { minutes: trip, needs_ferry: false } : trip));
  const minutes = fullTrips.map((trip) => trip.minutes);
  return {
    category: 'restaurant',
    kind: details.category ?? 'restaurant',
    tags: [],
    lat: 10.31,
    lon: 123.89,
    municipality: 'Sample City',
    island: null,
    price_level: 2,
    price_note: null,
    price_checked_on: '2026-12-01',
    ...details,
    longest_trip_minutes: Math.max(...minutes),
    total_trip_minutes: minutes.reduce((sum, value) => sum + value, 0),
    needs_ferry: fullTrips.some((trip) => trip.needs_ferry),
    trips: fullTrips,
  };
};

const ferry = (minutes: number): Trip => ({ minutes, needs_ferry: true });

/** You, Ana, Ben and Carlo. Their areas match the `origins` of the four-person answers below. */
export const samplePlan: PlanState = {
  travellers: [
    { id: 'you', name: 'You', area: mango },
    { id: 'sample-ana', name: 'Ana', area: coconut },
    { id: 'sample-ben', name: 'Ben', area: guava },
    { id: 'sample-carlo', name: 'Carlo', area: papaya },
  ],
  category: 'restaurant',
  budget: 1000,
};

const fourOrigins = [mango, coconut, guava, papaya].map(originOf);

export const threePlaces: SuggestResponse = {
  places: [
    place({ id: 'sample-grill', name: 'Sample Grill', price_level: 1 }, [15, 32, 35, 18]),
    place({ id: 'long-name-kitchen', name: 'The Very Long Sample Name Kitchen and Garden (Second Branch)', lat: 10.33, lon: 123.92 }, [12, 41, 30, 22]),
    place({ id: 'test-noodles', name: 'Test Noodles', price_level: 3, municipality: 'Guava', lat: 10.35, lon: 123.94 }, [25, 47, 14, 31]),
  ],
  origins: fourOrigins,
  left_out_unknown_price: 0,
};

/** Two matches in Games and activities, one of them karting, and 2 left out for an unknown price. */
export const twoPlaces: SuggestResponse = {
  places: [
    place({ id: 'sample-bowl', name: 'Sample Bowl', category: 'games' }, [14, 34, 30, 16]),
    place({ id: 'test-karts', name: 'Test Karts', category: 'games', kind: 'karting', price_level: 3, lat: 10.29, lon: 123.87 }, [20, 38, 36, 12]),
  ],
  origins: fourOrigins,
  left_out_unknown_price: 2,
};

export const onePlace: SuggestResponse = { ...twoPlaces, places: twoPlaces.places.slice(0, 1), left_out_unknown_price: 0 };

export const noPlaces: SuggestResponse = { places: [], origins: fourOrigins, left_out_unknown_price: 0 };

/** Nothing fits the price limit, and 2 were left out for an unknown price. */
export const noPlacesWithUnknownPrices: SuggestResponse = { ...noPlaces, left_out_unknown_price: 2 };

/** Three matches with any price. The second has no known price. */
export const unknownPrice: SuggestResponse = {
  ...threePlaces,
  places: threePlaces.places.map((item, index) => (index === 1 ? { ...item, price_level: null, price_checked_on: null } : item)),
};

/** The first two have the same longest trip, so the lower total comes first. */
export const tiedPlaces: SuggestResponse = {
  ...threePlaces,
  places: [
    place({ id: 'tie-low-total', name: 'Tie Cafe', price_level: 1 }, [10, 40, 20, 12]),
    place({ id: 'tie-high-total', name: 'Tie Diner', lat: 10.33, lon: 123.92 }, [30, 40, 25, 28]),
  ],
};

/** The third person starts on an island. The last place is on that island, so everyone else needs the ferry. */
export const ferryPlaces: SuggestResponse = {
  places: [
    place({ id: 'sample-park', name: 'Sample Park', category: 'attraction', price_level: 4, municipality: 'Guava', lat: 10.5, lon: 124 }, [80, 105, ferry(200)]),
    place({ id: 'test-temple', name: 'Test Temple', category: 'attraction', price_level: 1 }, [15, 30, ferry(265)]),
    place(
      { id: 'island-lookout', name: 'Island Lookout', category: 'attraction', municipality: 'Starfruit', island: 'Starfruit Island', lat: 11.17, lon: 123.76 },
      [ferry(270), ferry(290), 8],
    ),
  ],
  origins: [mango, coconut, starfruit].map(originOf),
  left_out_unknown_price: 0,
};

/** You, Ana and Ben, who starts on the island. Matches `ferryPlaces`. */
export const ferryPlan: PlanState = {
  travellers: [
    { id: 'you', name: 'You', area: mango },
    { id: 'sample-ana', name: 'Ana', area: coconut },
    { id: 'sample-ben', name: 'Ben', area: starfruit },
  ],
  category: 'attraction',
  budget: null,
};

/** The biggest group. Several people share an area. */
export const tenPeople: SuggestResponse = {
  places: [
    place({ id: 'sample-grill', name: 'Sample Grill', price_level: 1 }, [20, 45, 50, 32, 46, 58, 62, 28, 28, 18]),
    place({ id: 'test-noodles', name: 'Test Noodles', price_level: 3, lat: 10.35, lon: 123.94 }, [25, 60, 40, 41, 55, 70, 75, 33, 33, 22]),
  ],
  origins: [mango, coconut, guava, papaya, coconut, guava, guava, mango, mango, papaya].map(originOf),
  left_out_unknown_price: 0,
};

const NAMES = ['You', 'Ana', 'Ben', 'Carlo', 'Dea', 'Cristina', 'Josh', 'Gia', 'Migs', 'Fritz'];

/** People for `TripMap`, in the order of the answer's trips. */
export const people = ({ origins }: SuggestResponse): MapPerson[] =>
  origins.map((origin, index) => ({ name: NAMES[index] ?? `Friend ${index}`, origin }));

/** Every way a call can fail. */
export const failures: ApiFailure[] = [
  { kind: 'offline' },
  { kind: 'unreachable' },
  { kind: 'timeout' },
  { kind: 'server' },
  { kind: 'invalid_input', code: 'invalid_group_size' },
  { kind: 'invalid_input', code: 'unknown_area' },
  { kind: 'invalid_input', code: 'unknown_category' },
  { kind: 'invalid_input', code: 'invalid_budget' },
];
