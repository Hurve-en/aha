// Made-up areas, places and times, for tests and previews only. No shipped file may import this folder.
import type {
  Area,
  Category,
  Origin,
  Outing,
  OutingStop,
  PublicPlace,
  StopCategoryCount,
  StopPlace,
  SuggestedPlace,
  SuggestOutingsResponse,
  SuggestResponse,
  Trip,
} from '@aha/api';

import type { ApiFailure, OutingFailure } from '../api';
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

export const outingFailures: OutingFailure[] = [...failures, { kind: 'invalid_input', code: 'invalid_stops' }];

// ---- Outings: 1 to 3 stops and a typed price ----

export const stopCategories: StopCategoryCount[] = [{ category: 'mall', place_count: 5 }, { category: 'cafe', place_count: 4 }, ...categories];

type StopDetails = Partial<StopPlace> & Pick<StopPlace, 'id' | 'name' | 'category' | 'price_pesos'>;

const levelOf = (pesos: number | null) => (pesos === null ? null : pesos < 200 ? 1 : pesos < 500 ? 2 : pesos < 1000 ? 3 : 4);

const stop = (details: StopDetails, leg: number | Trip | null = null): OutingStop => ({
  kind: details.category,
  tags: [],
  lat: 10.31,
  lon: 123.89,
  municipality: 'Sample City',
  island: null,
  price_level: levelOf(details.price_pesos),
  price_note: null,
  price_checked_on: details.price_pesos === null ? null : '2026-12-01',
  ...details,
  from_previous_stop: typeof leg === 'number' ? { minutes: leg, needs_ferry: false } : leg,
});

/** `trips` are to the first stop. The totals are worked out like the backend does. */
const outing = (stops: OutingStop[], trips: (number | Trip)[], movedDown = false): Outing => {
  const legs = stops.flatMap(({ from_previous_stop: leg }) => leg ?? []);
  const between = legs.reduce((sum, leg) => sum + leg.minutes, 0);
  const toFirst = trips.map((trip) => (typeof trip === 'number' ? { minutes: trip, needs_ferry: false } : trip));
  const totals = toFirst.map(({ minutes }) => minutes + between);
  return {
    stops,
    trips: toFirst.map((trip) => ({ to_first_stop: trip, total_minutes: trip.minutes + between })),
    longest_total_minutes: Math.max(...totals),
    group_total_minutes: totals.reduce((sum, value) => sum + value, 0),
    moved_down: movedDown,
    needs_ferry: [...toFirst, ...legs].some((trip) => trip.needs_ferry),
    price_pesos: stops.reduce<number | null>(
      (sum, { price_pesos }) => (sum === null || price_pesos === null ? null : sum + price_pesos),
      0,
    ),
  };
};

const answerOf = (outings: Outing[], change: Partial<SuggestOutingsResponse> = {}): SuggestOutingsResponse => ({
  outings,
  origins: fourOrigins,
  left_out_unknown_price: 0,
  cheapest_pesos: null,
  blocked_stops: [],
  ...change,
});

const mall = (id: string, name: string, lat: number, lon: number) =>
  stop({ id, name, category: 'mall', price_pesos: 0, lat, lon });

const kartTrack = (leg: number) =>
  stop({ id: 'test-karts', name: 'Test Karts', category: 'games', kind: 'karting', price_pesos: 950, lat: 10.29, lon: 123.87 }, leg);

/** Mall, cafe, then games, for `samplePlan`'s people. The 2nd has an unknown price. The last two are much farther. */
export const fiveOutings = answerOf([
  outing(
    [
      mall('sample-mall', 'Sample Mall', 10.318, 123.905),
      stop({ id: 'sample-cafe', name: 'Sample Cafe', category: 'cafe', price_pesos: 160, lat: 10.32, lon: 123.91 }, 5),
      stop({ id: 'sample-bowl', name: 'Sample Bowl (Inside the Very Long Sample Mall Name)', category: 'games', price_pesos: 200, lat: 10.312, lon: 123.918 }, 9),
    ],
    [14, 31, 35, 19],
  ),
  outing(
    [
      mall('test-mall', 'Test Mall', 10.311, 123.918),
      stop({ id: 'test-coffee', name: 'Test Coffee', category: 'cafe', price_pesos: 300, lat: 10.315, lon: 123.915 }, 6),
      stop({ id: 'test-karaoke', name: 'Test Karaoke', category: 'games', kind: 'karaoke', price_pesos: null, lat: 10.325, lon: 123.905 }, 8),
    ],
    [17, 39, 28, 22],
  ),
  outing([mall('north-mall', 'North Mall', 10.33, 123.907), stop({ id: 'tea-room', name: 'Tea Room', category: 'cafe', price_pesos: 180 }, 4), kartTrack(18)], [12, 41, 30, 24]),
  outing([mall('guava-mall', 'Guava Mall', 10.37, 123.96), stop({ id: 'tea-room', name: 'Tea Room', category: 'cafe', price_pesos: 180 }, 14), kartTrack(18)], [16, 34, 9, 25]),
  outing([mall('coconut-mall', 'Coconut Mall', 10.255, 123.845), stop({ id: 'tea-room', name: 'Tea Room', category: 'cafe', price_pesos: 180 }, 30), kartTrack(18)], [28, 5, 52, 20]),
]);

/** One stop, for `samplePlan`'s people: fairest, 6 more, 12 more, then two much farther. The last has no known price. */
export const fivePlaces = answerOf([
  outing([stop({ id: 'sample-grill', name: 'Sample Grill', category: 'restaurant', price_pesos: 112 })], [15, 32, 35, 18]),
  outing([stop({ id: 'long-name-kitchen', name: 'The Very Long Sample Name Kitchen and Garden (Second Branch)', category: 'restaurant', price_pesos: 460, lat: 10.33, lon: 123.92 })], [12, 41, 30, 22]),
  outing([stop({ id: 'test-noodles', name: 'Test Noodles', category: 'restaurant', price_pesos: 636, municipality: 'Guava', lat: 10.35, lon: 123.94 })], [25, 47, 14, 31]),
  outing([stop({ id: 'coconut-roast', name: 'Coconut Roast', category: 'restaurant', price_pesos: 225, municipality: 'Coconut', lat: 10.25, lon: 123.85 })], [33, 6, 55, 24]),
  outing([stop({ id: 'hill-view', name: 'Hill View', category: 'restaurant', price_pesos: null, municipality: 'Guava', lat: 10.45, lon: 124 })], [58, 82, 21, 64]),
]);

/** Mall, then cafe, for ₱500. Only two fit, and 6 places were left out for an unknown price. */
export const twoOutings = answerOf(
  [
    outing([mall('sample-mall', 'Sample Mall', 10.318, 123.905), stop({ id: 'sample-cafe', name: 'Sample Cafe', category: 'cafe', price_pesos: 160 }, 5)], [14, 31, 35, 19]),
    outing([mall('test-mall', 'Test Mall', 10.311, 123.918), stop({ id: 'test-coffee', name: 'Test Coffee', category: 'cafe', price_pesos: 300 }, 6)], [17, 39, 28, 22]),
  ],
  { left_out_unknown_price: 6 },
);

export const oneOuting: SuggestOutingsResponse = { ...twoOutings, outings: twoOutings.outings.slice(0, 1), left_out_unknown_price: 0 };

/** One stop. The first two have the same longest trip, so the lower total comes first. */
export const tiedOutings = answerOf([
  outing([stop({ id: 'tie-low-total', name: 'Tie Beach', category: 'beach', price_pesos: 50 })], [10, 40, 20, 12]),
  outing([stop({ id: 'tie-high-total', name: 'Tie Cove', category: 'beach', price_pesos: 0, lat: 10.33, lon: 123.92 })], [30, 40, 25, 28]),
]);

/** Nothing for the typed price, such as ₱119. The cheapest is ₱120. */
export const priceTooLow = answerOf([], { cheapest_pesos: 120 });

/** A price was typed, and no games place has a known one. */
export const noKnownPrice = answerOf([], {
  left_out_unknown_price: 5,
  blocked_stops: [{ category: 'games', reason: 'no_known_price' }],
});

export const noMatch = answerOf([], { blocked_stops: [{ category: 'beach', reason: 'no_match' }] });

/** Cafe, then a beach across the water. Nobody's own trip needs a ferry. */
export const ferryBetweenStops = answerOf([
  outing(
    [
      stop({ id: 'port-coffee', name: 'Port Coffee', category: 'cafe', price_pesos: 200, lat: 10.4, lon: 124 }),
      stop({ id: 'island-bay', name: 'Island Bay', category: 'beach', price_pesos: 1150, municipality: 'Starfruit', island: 'Starfruit Island', lat: 11.17, lon: 123.76 }, ferry(165)),
    ],
    [35, 52, 20, 44],
  ),
]);

/** You, Ana, Cai, and Ben, who starts on an island. Matches `farFriendOutings`. */
export const farFriendPlan: PlanState = {
  travellers: [
    { id: 'you', name: 'You', area: mango },
    { id: 'sample-ana', name: 'Ana', area: papaya },
    { id: 'sample-cai', name: 'Cai', area: coconut },
    { id: 'sample-ben', name: 'Ben', area: starfruit },
  ],
  category: 'beach',
  budget: null,
  stops: ['beach'],
};

/** PRD check S1B.14 with made-up names. Only Ben needs a ferry to the first beach, but all four do to the second. */
export const farFriendOutings = answerOf(
  [
    outing([stop({ id: 'city-beach', name: 'City Beach', category: 'beach', price_pesos: 1300, lat: 10.31, lon: 124.02 })], [29, 24, 34, ferry(229)]),
    outing(
      [stop({ id: 'other-island-beach', name: 'Other Island Beach', category: 'beach', price_pesos: 160, municipality: 'Banana', island: 'Banana Island', lat: 11.33, lon: 124.11 })],
      [ferry(202), ferry(197), ferry(207), ferry(193)],
      true,
    ),
    outing(
      [stop({ id: 'starfruit-beach', name: 'Starfruit Beach', category: 'beach', price_pesos: 30, municipality: 'Starfruit', island: 'Starfruit Island', lat: 11.15, lon: 123.8 })],
      [ferry(260), ferry(255), ferry(262), 15],
      true,
    ),
  ],
  { origins: [mango, papaya, coconut, starfruit].map(originOf) },
);

/** The biggest group, one stop. Several people share an area. */
export const tenPeopleOutings = answerOf(
  [
    outing([stop({ id: 'sample-grill', name: 'Sample Grill', category: 'restaurant', price_pesos: 112 })], [20, 45, 50, 32, 46, 58, 62, 28, 28, 18]),
    outing([stop({ id: 'test-noodles', name: 'Test Noodles', category: 'restaurant', price_pesos: 636, lat: 10.35, lon: 123.94 })], [25, 60, 40, 41, 55, 70, 75, 33, 33, 22]),
  ],
  { origins: tenPeople.origins },
);

/** Everyone in `tenPeopleOutings`. */
export const tenPeoplePlan: PlanState = {
  travellers: [mango, coconut, guava, papaya, coconut, guava, guava, mango, mango, papaya].map((home, index) => ({
    id: index === 0 ? 'you' : `sample-${index}`,
    name: NAMES[index] ?? '',
    area: home,
  })),
  category: 'restaurant',
  budget: null,
  stops: ['restaurant'],
};
