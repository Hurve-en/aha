import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { encodeLine, saveRouteLines, simplify } from './route-lines.ts';

// A made-up map: home and the harbour are on the mainland, the islet has a pier, a beach and no car roads.
const HOME = { lat: 10, lon: 123 };
const CAFE = { lat: 10.1, lon: 123.1 };
const HARBOUR = { lat: 10.3, lon: 123.3 };
const PIER = { lat: 11, lon: 124 };
const BEACH = { lat: 11.01, lon: 124 };
const BEND = { lat: 10.05, lon: 123.2 };
const MAINLAND = [HOME, CAFE, HARBOUR];

const at = (id: string, point: typeof HOME) => ({ id, name: id, ...point });
/** Reads a line back, as the app does. */
function decodeLine(text: string) {
  const points: (typeof HOME)[] = [];
  let [index, lat, lon] = [0, 0, 0];
  const next = () => {
    let [value, shift, chunk] = [0, 0, 0];
    do {
      chunk = text.charCodeAt(index++) - 63;
      value |= (chunk & 0x1f) << shift;
      shift += 5;
    } while (chunk >= 0x20);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (index < text.length) {
    lat += next();
    lon += next();
    points.push({ lat: lat / 1e4, lon: lon / 1e4 });
  }
  return points;
}

const parsePoints = (path: string) =>
  path.split('/').at(-1)!.split(';').map((point) => {
    const [lon, lat] = point.split(',').map(Number);
    return { lat: lat!, lon: lon! };
  });
const onMainland = ({ lat, lon }: typeof HOME) => MAINLAND.some((point) => point.lat === lat && point.lon === lon);

/** Answers like OSRM: every mainland road takes 30 minutes and has a bend. `route` changes the answer for a line. */
const fakeOsrm = (route: Record<string, unknown> = {}, requests: URL[] = []) => async (address: string) => {
  const url = new URL(address);
  requests.push(url);
  const points = parsePoints(url.pathname);
  if (url.pathname.startsWith('/route/')) {
    const geometry = { coordinates: [points[0]!, BEND, points[1]!].map(({ lat, lon }) => [lon, lat]) };
    return Response.json({ code: 'Ok', routes: [{ duration: 1800, geometry, ...route }] });
  }
  const pick = (list: string) => url.searchParams.get(list)!.split(';').map((index) => points[Number(index)]!);
  const [sources, destinations] = [pick('sources'), pick('destinations')];
  const waypoints = (list: (typeof HOME)[]) => list.map((point) => ({ distance: onMainland(point) ? 5 : 7700 }));
  const durations = sources.map((from) => destinations.map((to) => (from.lat === to.lat && from.lon === to.lon ? 0 : 1800)));
  return Response.json({ code: 'Ok', sources: waypoints(sources), destinations: waypoints(destinations), durations });
};

/** A data folder with saved times. Home to the beach is 30 min by road, 35 by ferry and 17 on foot. */
const madeUpData = (beachTime = '82,true') => {
  const folder = mkdtempSync(join(tmpdir(), 'aha-lines-'));
  const write = (file: string, content: string) => writeFileSync(join(folder, file), content);
  write('areas.json', JSON.stringify([at('home', HOME)]));
  write('places.json', JSON.stringify([at('cafe', CAFE), at('beach', BEACH)]));
  write('crossings.json', JSON.stringify([{ ports: [HARBOUR, PIER], minutes: 35 }]));
  write('travel-times.csv', `place_id,area_id,minutes,needs_ferry\nbeach,home,${beachTime}\ncafe,home,30,false\n`);
  write('place-travel-times.csv', 'from_place_id,to_place_id,minutes,needs_ferry\nbeach,cafe,82,true\ncafe,beach,82,true\n');
  const output = join(folder, 'route-lines.sql');
  return {
    save: (osrm: ReturnType<typeof fakeOsrm>) => saveRouteLines(pathToFileURL(`${folder}/`), pathToFileURL(output), osrm),
    sql: () => readFileSync(output, 'utf8'),
    isSaved: () => existsSync(output),
  };
};
const partsOf = (sql: string, from: string, to: string) =>
  new RegExp(`\\('${from}','${to}','([^']*)'\\)`).exec(sql)![1]!.split(' ').map((part) => [part[0], decodeLine(part.slice(1))]);

test('a line comes back from its text as it was, to 4 decimals', () => {
  const line = [{ lat: 10.33111, lon: 123.90009 }, { lat: 10.3, lon: -123.45 }, { lat: -9.4349, lon: 123.3901 }];
  assert.deepEqual(decodeLine(encodeLine(line)), [{ lat: 10.3311, lon: 123.9001 }, line[1], line[2]]);
  // The example from Google's description of the format. It has 5 decimals, so here every number is 10 times as big.
  assert.equal(encodeLine([{ lat: 385, lon: -1202 }, { lat: 407, lon: -1209.5 }, { lat: 432.52, lon: -1264.53 }]), '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
});

test('simplifying keeps both ends and every bend that can be seen, and drops the rest', () => {
  const metres = (north: number, east: number) => ({ lat: 10 + north / 111_200, lon: 123 + east / 109_500 });
  const line = [metres(0, 0), metres(5, 500), metres(0, 1000), metres(400, 1000), metres(400, 1003)];
  assert.deepEqual(simplify(line, 20), [line[0], line[2], line[4]]);
  assert.deepEqual(simplify([line[0]!, line[0]!], 20), [line[0], line[0]]);
});

test('a road trip is one road part that follows the bend', async () => {
  const { save, sql } = madeUpData();
  await save(fakeOsrm());
  assert.deepEqual(partsOf(sql(), 'cafe', 'home'), [['R', [HOME, BEND, CAFE]]]);
});

test('a ferry trip has a road, a crossing from port to port, and a walk, in travel order', async () => {
  const { save, sql } = madeUpData();
  await save(fakeOsrm());
  assert.deepEqual(partsOf(sql(), 'beach', 'home'), [['R', [HOME, BEND, HARBOUR]], ['F', [HARBOUR, PIER]], ['W', [PIER, BEACH]]]);
  assert.deepEqual(partsOf(sql(), 'beach', 'cafe'), [['W', [BEACH, PIER]], ['F', [PIER, HARBOUR]], ['R', [HARBOUR, BEND, CAFE]]]);
});

test('OSRM is asked for each road once, without ferries', async () => {
  const requests: URL[] = [];
  await madeUpData().save(fakeOsrm({}, requests));
  const roads = requests.filter(({ pathname }) => pathname.startsWith('/route/'));
  assert.ok(roads.every(({ searchParams }) => searchParams.get('exclude') === 'ferry'));
  assert.equal(new Set(roads.map(({ pathname }) => pathname)).size, roads.length);
});

for (const [name, route, message] of [
  ['a road has no line', { geometry: undefined }, /no line/],
  ['a line has a broken point', { geometry: { coordinates: [[123, 10], [123, null]] } }, /no line/],
  ['a line is another road than the saved time', { duration: 2400 }, /40.0 minutes.*30.0/],
] as const) {
  test(`nothing is saved when ${name}`, async () => {
    const { save, isSaved } = madeUpData();
    await assert.rejects(save(fakeOsrm(route)), message);
    assert.equal(isSaved(), false);
  });
}

test('nothing is saved when a saved time no longer matches', async () => {
  const { save, isSaved } = madeUpData('81,true');
  await assert.rejects(save(fakeOsrm()), /beach,home,82,true.*travel-times.ts/s);
  assert.equal(isSaved(), false);
});

// The real file. If this fails after data/ changed, run the tools again.
test('every saved travel time has a line, and there are no others', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const pairsIn = (file: string) => read(`../data/${file}`).trimEnd().split('\n').slice(1).map((line) => line.split(',').slice(0, 2).join(','));
  const lines = [...read('../supabase/route-lines.sql').matchAll(/^\('([^']+)','([^']+)','[RFW][^']+'\),?$/gm)].map(([, a, b]) => `${a},${b}`);
  const times = [...pairsIn('travel-times.csv'), ...pairsIn('place-travel-times.csv')];
  const [withLine, withTime] = [new Set(lines), new Set(times)];
  assert.deepEqual(times.filter((pair) => !withLine.has(pair)).slice(0, 5), [], 'Run tools/route-lines.ts again');
  assert.deepEqual(lines.filter((pair) => !withTime.has(pair)).slice(0, 5), [], 'Run tools/route-lines.ts again');
  assert.equal(lines.length, times.length);
});
