// Calculates data/travel-times.csv and data/place-travel-times.csv. See "Travel times" in ARCHITECTURE.md for the rules and how to start OSRM.
// Run: node tools/travel-times.ts
import { readFileSync, writeFileSync } from 'node:fs';

type Point = { lat: number; lon: number };
type Located = Point & { id: string };
type Crossing = { ports: Point[]; minutes: number };
type TravelData = { origins: Located[]; places: Located[]; crossings: Crossing[] };
type TravelTime = { from: string; to: string; minutes: number; needs_ferry: boolean };
type Trip = { minutes: number; needsFerry: boolean };
type OsrmTable = { sources: Waypoint[]; destinations: Waypoint[]; durations: (number | null)[][] };
type Waypoint = { distance: number };
type FetchOsrm = (url: string) => Promise<Response>;

const OSRM_URL = process.env.OSRM_URL ?? 'http://127.0.0.1:5055';
const DESTINATIONS_PER_REQUEST = 100;
const MAX_MOVED_METRES = 1000;
const MAX_WALK_KM = 3;
const WALKING_KM_PER_MINUTE = 4 / 60;
const NO_ROUTE: Trip = { minutes: Infinity, needsFerry: false };

export const kilometresBetween = (a: Point, b: Point) =>
  Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) * 111.2;

const isListOf = (value: unknown, length: number, isValid: (item: unknown) => boolean) =>
  Array.isArray(value) && value.length === length && value.every(isValid);
const isDuration = (value: unknown) => value === null || (typeof value === 'number' && value >= 0);
const isWaypoint = (value: unknown) => typeof (value as Partial<Waypoint> | null)?.distance === 'number';

async function askOsrm(sources: Point[], destinations: Point[], fetchOsrm: FetchOsrm): Promise<OsrmTable> {
  const coordinates = [...sources, ...destinations].map(({ lat, lon }) => `${lon},${lat}`).join(';');
  const sourceIndexes = sources.map((_, index) => index).join(';');
  const destinationIndexes = destinations.map((_, index) => sources.length + index).join(';');
  const url = `${OSRM_URL}/table/v1/driving/${coordinates}?exclude=ferry&sources=${sourceIndexes}&destinations=${destinationIndexes}`;

  const response = await fetchOsrm(url).catch((cause: unknown) => {
    throw new Error(`Can't reach OSRM at ${OSRM_URL}. ARCHITECTURE.md shows how to start it.`, { cause });
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`OSRM answered ${response.status}: ${body}`);
  let table;
  try {
    table = JSON.parse(body);
  } catch (cause) {
    throw new Error("OSRM's answer isn't JSON.", { cause });
  }
  if (table?.code !== 'Ok') throw new Error(`OSRM answered ${table?.code}: ${table?.message}`);
  const isComplete =
    isListOf(table.sources, sources.length, isWaypoint) &&
    isListOf(table.destinations, destinations.length, isWaypoint) &&
    isListOf(table.durations, sources.length, (row) => isListOf(row, destinations.length, isDuration));
  if (!isComplete) throw new Error("OSRM's answer is incomplete.");
  return table;
}

/** Minutes from every source to every destination without a ferry. Infinity means there is no way. */
async function roadMinutes(sources: Point[], destinations: Point[], fetchOsrm: FetchOsrm): Promise<number[][]> {
  const minutes: number[][] = sources.map(() => []);
  for (let start = 0; start < destinations.length; start += DESTINATIONS_PER_REQUEST) {
    const batch = destinations.slice(start, start + DESTINATIONS_PER_REQUEST);
    const table = await askOsrm(sources, batch, fetchOsrm);
    sources.forEach((source, i) => {
      batch.forEach((destination, j) => {
        const moved = Math.max(table.sources[i]!.distance, table.destinations[j]!.distance);
        const walkKm = kilometresBetween(source, destination);
        const seconds = table.durations[i]![j] ?? Infinity;
        const walkMinutes = walkKm <= MAX_WALK_KM ? walkKm / WALKING_KM_PER_MINUTE : Infinity;
        minutes[i]!.push(moved > MAX_MOVED_METRES ? walkMinutes : seconds / 60);
      });
    });
  }
  return minutes;
}

const byRoad = (minutes: number): Trip => ({ minutes, needsFerry: false });
const join = (...trips: Trip[]): Trip => ({
  minutes: trips.reduce((total, { minutes }) => total + minutes, 0),
  needsFerry: trips.some(({ needsFerry }) => needsFerry),
});
const fastest = (trips: Trip[]) => trips.reduce((best, trip) => (trip.minutes < best.minutes ? trip : best), NO_ROUTE);

/** The fastest trip from every port to every port, using any number of roads and crossings (Floyd-Warshall). */
function portTrips(roads: number[][], crossings: Crossing[]): Trip[][] {
  let trips = roads.map((row) => row.map(byRoad));
  // Ports are numbered in the order of the crossings, two for each.
  crossings.forEach(({ minutes }, index) => {
    const [a, b] = [index * 2, index * 2 + 1];
    const sail = { minutes, needsFerry: true };
    trips[a]![b] = fastest([trips[a]![b]!, sail]);
    trips[b]![a] = fastest([trips[b]![a]!, sail]);
  });
  for (const via of trips.keys()) {
    trips = trips.map((row) => row.map((trip, to) => fastest([trip, join(row[via]!, trips[via]![to]!)])));
  }
  return trips;
}

export async function calculateTravelTimes(
  { origins, places, crossings }: TravelData,
  fetchOsrm: FetchOsrm,
): Promise<TravelTime[]> {
  const ports = crossings.flatMap((crossing) => crossing.ports);
  const roads = await roadMinutes([...origins, ...ports], [...ports, ...places], fetchOsrm);
  const portRoads = roads.slice(origins.length);
  const betweenPorts = portTrips(portRoads.map((row) => row.slice(0, ports.length)), crossings);

  const missing: string[] = [];
  const times = origins.flatMap((origin, o) => {
    const fromOrigin = roads[o]!;
    const toPorts = ports.map((_, to) =>
      fastest(betweenPorts.map((row, from) => join(byRoad(fromOrigin[from]!), row[to]!))),
    );
    return places.map((place, p) => {
      const column = ports.length + p;
      const direct = byRoad(fromOrigin[column]!);
      const trip = Number.isFinite(direct.minutes)
        ? direct
        : fastest(toPorts.map((toPort, port) => join(toPort, byRoad(portRoads[port]![column]!))));
      if (!Number.isFinite(trip.minutes)) missing.push(`${origin.id} to ${place.id}`);
      return {
        from: origin.id,
        to: place.id,
        minutes: Math.max(1, Math.round(trip.minutes)),
        needs_ferry: trip.needsFerry,
      };
    });
  });
  if (missing.length > 0) {
    throw new Error(`${missing.length} trips have no route. The first ones:\n${missing.slice(0, 10).join('\n')}`);
  }
  return times;
}

const toCsv = (columns: string, rows: string[]) => `${[columns, ...rows.sort()].join('\n')}\n`;

/** Saves the times from areas to places, and between places. Neither file is written if either has a problem. */
export async function saveTravelTimes(folder: URL, fetchOsrm: FetchOsrm) {
  const read = (file: string) => JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
  const [areas, places, crossings] = [read('areas.json'), read('places.json'), read('crossings.json')];
  const areaTimes = await calculateTravelTimes({ origins: areas, places, crossings }, fetchOsrm);
  const placeTimes = (await calculateTravelTimes({ origins: places, places, crossings }, fetchOsrm)).filter(
    ({ from, to }) => from !== to,
  );

  const areaRows = areaTimes.map((time) => `${time.to},${time.from},${time.minutes},${time.needs_ferry}`);
  const placeRows = placeTimes.map((time) => `${time.from},${time.to},${time.minutes},${time.needs_ferry}`);
  const save = (file: string, csv: string) => writeFileSync(new URL(file, folder), csv);
  save('travel-times.csv', toCsv('place_id,area_id,minutes,needs_ferry', areaRows));
  save('place-travel-times.csv', toCsv('from_place_id,to_place_id,minutes,needs_ferry', placeRows));
  return { areaTimes, placeTimes };
}

if (import.meta.main) {
  const { areaTimes, placeTimes } = await saveTravelTimes(new URL('../data/', import.meta.url), (url) =>
    fetch(url, { signal: AbortSignal.timeout(60_000) }),
  );
  const describe = (times: TravelTime[]) =>
    `${times.length}, of which ${times.filter(({ needs_ferry }) => needs_ferry).length} need a ferry`;
  console.log(`Saved the travel times.\nFrom areas: ${describe(areaTimes)}.\nBetween places: ${describe(placeTimes)}.`);
}
