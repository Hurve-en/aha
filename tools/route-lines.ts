// Turns the trips behind the saved travel times into supabase/route-lines.sql, the lines the map draws.
// See "Route lines" in ARCHITECTURE.md. Needs the same OSRM as travel-times.ts. Run: node tools/route-lines.ts
import { readFileSync, writeFileSync } from 'node:fs';

import { askOsrm, calculateAllTrips, toOsrmPoints } from './travel-times.ts';
import type { FetchOsrm, Leg, Point, TravelTime } from './travel-times.ts';

type OsrmRoute = { duration?: number; geometry?: { coordinates?: [number, number][] } };

const TOLERANCE_METRES = 20;
const REQUESTS_AT_ONCE = 8;
// OSRM may round a route and a table differently, but a bigger gap means it took another road.
const MAX_DIFFERENCE_MINUTES = 0.1;
const LETTERS = { road: 'R', ferry: 'F', walk: 'W' };
// Steps of about 11 metres. The usual 1e5 makes the file 44% bigger, for detail that can't be seen at this tolerance.
const STEPS_PER_DEGREE = 1e4;

/** Writes points as text in Google's "encoded polyline" format, but with 4 decimals instead of 5. */
export function encodeLine(points: Point[]): string {
  let text = '';
  let [lastLat, lastLon] = [0, 0];
  const add = (change: number) => {
    let rest = change < 0 ? ~(change << 1) : change << 1;
    for (; rest >= 0x20; rest >>= 5) text += String.fromCharCode((0x20 | (rest & 0x1f)) + 63);
    text += String.fromCharCode(rest + 63);
  };
  for (const point of points) {
    const [lat, lon] = [Math.round(point.lat * STEPS_PER_DEGREE), Math.round(point.lon * STEPS_PER_DEGREE)];
    add(lat - lastLat);
    add(lon - lastLon);
    [lastLat, lastLon] = [lat, lon];
  }
  return text;
}

/** Drops the points that lie within the tolerance of the line through the others (Douglas-Peucker). */
export function simplify(points: Point[], toleranceMetres: number): Point[] {
  const [first, last] = [points[0]!, points.at(-1)!];
  const metresPerLon = 111_200 * Math.cos((first.lat * Math.PI) / 180);
  const [x, y] = [(last.lon - first.lon) * metresPerLon, (last.lat - first.lat) * 111_200];
  let [farthest, distance] = [0, toleranceMetres];
  points.forEach((point, index) => {
    const [px, py] = [(point.lon - first.lon) * metresPerLon, (point.lat - first.lat) * 111_200];
    const along = Math.min(1, Math.max(0, (px * x + py * y) / (x * x + y * y || 1)));
    const off = Math.hypot(px - along * x, py - along * y);
    if (off > distance) [farthest, distance] = [index, off];
  });
  if (farthest === 0) return [first, last];
  return [
    ...simplify(points.slice(0, farthest + 1), toleranceMetres).slice(0, -1),
    ...simplify(points.slice(farthest), toleranceMetres),
  ];
}

async function roadLine({ from, to, minutes }: Leg, fetchOsrm: FetchOsrm): Promise<string> {
  const path = toOsrmPoints([from, to]);
  const answer = await askOsrm(`/route/v1/driving/${path}?exclude=ferry&overview=full&geometries=geojson`, fetchOsrm);
  const route = (answer.routes as OsrmRoute[] | undefined)?.[0];
  const points = route?.geometry?.coordinates?.map(([lon, lat]) => ({ lat, lon })) ?? [];
  if (points.length < 2 || !points.every(({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon))) {
    throw new Error(`OSRM gave no line for ${path}`);
  }
  const found = Number(route?.duration) / 60;
  if (!(Math.abs(found - minutes) <= MAX_DIFFERENCE_MINUTES)) {
    throw new Error(`The line for ${path} takes ${found.toFixed(1)} minutes, but the saved trip ${minutes.toFixed(1)}`);
  }
  return encodeLine(simplify(points, TOLERANCE_METRES));
}

const keyOf = ({ kind, from, to }: Leg) => `${kind} ${toOsrmPoints([from, to])}`;

/** The text of every leg: its kind as one letter, then its line. A ferry or walk goes straight from end to end. */
async function writeLegs(trips: TravelTime[], fetchOsrm: FetchOsrm): Promise<Map<string, string>> {
  const legs = [...new Map(trips.flatMap((trip) => trip.legs).map((leg) => [keyOf(leg), leg])).values()];
  const texts = new Map<string, string>();
  const queue = legs.values();
  const work = async () => {
    for (const leg of queue) {
      const line = leg.kind === 'road' ? await roadLine(leg, fetchOsrm) : encodeLine([leg.from, leg.to]);
      texts.set(keyOf(leg), LETTERS[leg.kind] + line);
    }
  };
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, work));
  return texts;
}

/** Stops if the trips are not the ones behind the saved times, for example after an update of the map. */
function checkTimes(folder: URL, file: string, rows: string[]) {
  const saved = new Set(readFileSync(new URL(file, folder), 'utf8').trimEnd().split('\n').slice(1));
  const different = rows.filter((row) => !saved.has(row));
  if (different.length > 0 || saved.size !== rows.length) {
    throw new Error(
      `${file} doesn't match OSRM's times now: ${different.length} differ. The first ones:\n${different.slice(0, 5).join('\n')}\n` +
        'Run tools/travel-times.ts and tools/make-seed.ts first.',
    );
  }
}

function upsertLines(table: string, columns: [string, string], rows: string[]) {
  return `insert into public.${table} (${columns.join(', ')}, parts) values
${rows.sort().join(',\n')}
on conflict (${columns.join(', ')}) do update set parts = excluded.parts;`;
}

/** Nothing is written unless every trip has a line. */
export async function saveRouteLines(folder: URL, sqlFile: URL, fetchOsrm: FetchOsrm) {
  const { areaTimes, placeTimes } = await calculateAllTrips(folder, fetchOsrm);
  const areaRows = areaTimes.map((trip) => ({ ...trip, ids: [trip.to, trip.from] }));
  const placeRows = placeTimes.map((trip) => ({ ...trip, ids: [trip.from, trip.to] }));
  const toTimeRow = ({ ids, minutes, needs_ferry }: (typeof areaRows)[number]) => `${ids.join()},${minutes},${needs_ferry}`;
  checkTimes(folder, 'travel-times.csv', areaRows.map(toTimeRow));
  checkTimes(folder, 'place-travel-times.csv', placeRows.map(toTimeRow));

  const texts = await writeLegs([...areaTimes, ...placeTimes], fetchOsrm);
  const toSqlRow = ({ ids, legs }: (typeof areaRows)[number]) =>
    `('${ids.join("','")}','${legs.map((leg) => texts.get(keyOf(leg))).join(' ')}')`;
  writeFileSync(
    sqlFile,
    `-- Made by tools/route-lines.ts. Don't edit it: run the tool again. Load it after seed.sql.
-- Roads: © OpenStreetMap contributors, Open Database License, https://www.openstreetmap.org/copyright
-- One statement, so it loads completely or not at all, whichever program runs it.
do $lines$
begin
${upsertLines('travel_lines', ['place_id', 'area_id'], areaRows.map(toSqlRow))}

${upsertLines('place_travel_lines', ['from_place_id', 'to_place_id'], placeRows.map(toSqlRow))}
end $lines$;
`,
  );
  return areaRows.length + placeRows.length;
}

if (import.meta.main) {
  const count = await saveRouteLines(
    new URL('../data/', import.meta.url),
    new URL('../supabase/route-lines.sql', import.meta.url),
    // OSRM drops a kept connection after some hundreds of requests, sometimes in the middle of one.
    (url) => fetch(url, { headers: { connection: 'close' }, signal: AbortSignal.timeout(60_000) }),
  );
  console.log(`Saved ${count} trips in supabase/route-lines.sql.`);
}
