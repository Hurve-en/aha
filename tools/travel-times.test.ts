import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { calculateTravelTimes, kilometresBetween, saveTravelTimes } from './travel-times.ts';

// A made-up map. Points are far apart, except the three on the islet, which are about 1 km from each other.
const POINTS = {
  home: { lat: 10, lon: 123 },
  cafe: { lat: 10.1, lon: 123.1 },
  bridged: { lat: 10.2, lon: 123.2 },
  harbour: { lat: 10.3, lon: 123.3 },
  pier: { lat: 10.4, lon: 123.4 },
  farHarbour: { lat: 10.5, lon: 123.5 },
  farPier: { lat: 10.6, lon: 123.6 },
  beach: { lat: 10.7, lon: 123.7 },
  isletPier: { lat: 11, lon: 124 },
  isletHome: { lat: 11.01, lon: 124 },
  isletBeach: { lat: 11.02, lon: 124 },
};
type Name = keyof typeof POINTS;

const at = (name: Name) => ({ id: name, name, ...POINTS[name] });
const crossing = (from: Name, to: Name, minutes: number) => ({ ports: [at(from), at(to)], minutes });

/** Answers like OSRM. `roads` holds minutes by "from-to", and `moved` how many metres OSRM shifted a point. */
const fakeOsrm = (roads: Record<string, number>, moved: Partial<Record<Name, number>> = {}, requests: URL[] = []) =>
  async (address: string) => {
    const url = new URL(address);
    requests.push(url);
    const names = (url.pathname.split('/').at(-1) ?? '').split(';').map((lonLat) => {
      const found = Object.entries(POINTS).find(([, { lat, lon }]) => lonLat === `${lon},${lat}`);
      return found?.[0] ?? assert.fail(`Unknown point ${lonLat}`);
    });
    const pick = (list: string) =>
      (url.searchParams.get(list) ?? '').split(';').map((index) => names[Number(index)] ?? assert.fail(list));
    const [sources, destinations] = [pick('sources'), pick('destinations')];
    const waypoints = (list: string[]) => list.map((name) => ({ distance: moved[name as Name] ?? 5 }));
    return Response.json({
      code: 'Ok',
      sources: waypoints(sources),
      destinations: waypoints(destinations),
      durations: sources.map((from) =>
        destinations.map((to) => {
          const minutes = from === to ? 0 : (roads[`${from}-${to}`] ?? roads[`${to}-${from}`]);
          return minutes === undefined ? null : minutes * 60;
        }),
      ),
    });
  };

const trip = async (
  from: Name,
  to: Name,
  crossings: ReturnType<typeof crossing>[],
  osrm: (address: string) => Promise<Response>,
) => {
  const [row, ...others] = await calculateTravelTimes({ origins: [at(from)], places: [at(to)], crossings }, osrm);
  assert.deepEqual(others, []);
  return row && [row.minutes, row.needs_ferry];
};

const FERRY = crossing('harbour', 'pier', 60);

test('a road trip is used as it is, even when a ferry is faster', async () => {
  const osrm = fakeOsrm({ 'home-cafe': 90, 'home-harbour': 1, 'pier-cafe': 1 });
  assert.deepEqual(await trip('home', 'cafe', [crossing('harbour', 'pier', 5)], osrm), [90, false]);
});

test('an island with a bridge needs no ferry', async () => {
  const osrm = fakeOsrm({ 'home-bridged': 25, 'home-harbour': 10, 'bridged-harbour': 20 });
  assert.deepEqual(await trip('home', 'bridged', [FERRY], osrm), [25, false]);
});

test('one ferry adds the roads at both ends, and works in both directions', async () => {
  const osrm = fakeOsrm({ 'home-harbour': 30, 'pier-beach': 7 });
  assert.deepEqual(await trip('home', 'beach', [FERRY], osrm), [97, true]);
  assert.deepEqual(await trip('beach', 'home', [FERRY], osrm), [97, true]);
});

test('two ferries are chained with the road between them', async () => {
  const osrm = fakeOsrm({ 'home-harbour': 30, 'pier-farHarbour': 15, 'farPier-beach': 5 });
  const crossings = [crossing('farHarbour', 'farPier', 20), FERRY];
  assert.deepEqual(await trip('home', 'beach', crossings, osrm), [130, true]);
});

test('the fastest of several ferries wins', async () => {
  const osrm = fakeOsrm({ 'home-harbour': 30, 'pier-beach': 7, 'home-farHarbour': 40, 'farPier-beach': 5 });
  assert.deepEqual(await trip('home', 'beach', [FERRY, crossing('farHarbour', 'farPier', 20)], osrm), [65, true]);
});

test('minutes are rounded once, at the end, and never down to 0', async () => {
  const osrm = fakeOsrm({ 'home-harbour': 10.4, 'pier-beach': 10.4, 'home-cafe': 0.2 });
  assert.deepEqual(await trip('home', 'beach', [FERRY], osrm), [81, true]);
  assert.deepEqual(await trip('home', 'cafe', [FERRY], osrm), [1, false]);
});

// OSRM moved these points to a mainland road and gave a false time.
const islet = fakeOsrm(
  { 'home-harbour': 30, 'isletHome-isletBeach': 4, 'home-isletBeach': 4, 'isletHome-harbour': 4 },
  { isletHome: 7700, isletBeach: 7700, isletPier: 7700 },
);
const ISLET_FERRY = crossing('harbour', 'isletPier', 35);

test('a trip inside an island without car roads is walked, without a ferry', async () => {
  // 1.11 km at 4 km/h.
  assert.deepEqual(await trip('isletHome', 'isletBeach', [ISLET_FERRY], islet), [17, false]);
});

test('an island without car roads is reached by ferry, then on foot', async () => {
  assert.deepEqual(await trip('home', 'isletBeach', [ISLET_FERRY], islet), [98, true]);
});

test('passing a port without sailing is not a ferry trip', async () => {
  // The beach has no road, but it is a short walk from the port, which has one.
  const osrm = fakeOsrm({ 'home-isletPier': 20 }, { isletBeach: 1500 });
  assert.deepEqual(await trip('home', 'isletBeach', [ISLET_FERRY], osrm), [53, false]);
});

test('a point moved exactly 1 km still uses the road', async () => {
  assert.deepEqual(await trip('home', 'cafe', [], fakeOsrm({ 'home-cafe': 9 }, { cafe: 1000 })), [9, false]);
});

test('a point too far from any road, and too far to walk, stops the tool', async () => {
  await assert.rejects(trip('home', 'cafe', [FERRY], fakeOsrm({ 'home-cafe': 9 }, { cafe: 1001 })), /home to cafe/);
});

test('a trip with no route stops the tool and says how many there are', async () => {
  const data = { origins: [at('home'), at('bridged')], places: [at('cafe'), at('beach')], crossings: [FERRY] };
  await assert.rejects(
    calculateTravelTimes(data, fakeOsrm({ 'home-cafe': 9, 'bridged-cafe': 9 })),
    /^Error: 2 trips have no route.*home to beach.*bridged to beach/s,
  );
});

test('OSRM is asked for roads only, 100 destinations at a time', async () => {
  const requests: URL[] = [];
  const places = Array.from({ length: 205 }, (_, index) => ({ ...at('cafe'), id: `cafe-${index}` }));
  const rows = await calculateTravelTimes(
    { origins: [at('home')], places, crossings: [FERRY] },
    fakeOsrm({ 'home-cafe': 9 }, {}, requests),
  );
  assert.equal(rows.length, 205);
  assert.ok(rows.every(({ minutes }) => minutes === 9));
  const sizes = requests.map(({ searchParams }) => searchParams.get('destinations')?.split(';').length);
  assert.deepEqual(sizes, [100, 100, 7]);
  assert.ok(requests.every(({ searchParams }) => searchParams.get('exclude') === 'ferry'));
});

const AREA_FILE = 'travel-times.csv';
const PLACE_FILE = 'place-travel-times.csv';
const madeUpFolder = (areas: Name[], places: Name[]) => {
  const folder = mkdtempSync(join(tmpdir(), 'aha-times-'));
  writeFileSync(join(folder, 'areas.json'), JSON.stringify(areas.map(at)));
  writeFileSync(join(folder, 'places.json'), JSON.stringify(places.map(at)));
  writeFileSync(join(folder, 'crossings.json'), JSON.stringify([FERRY]));
  return { url: pathToFileURL(`${folder}/`), read: (file: string) => readFileSync(join(folder, file), 'utf8'), folder };
};

// Every road here takes as long both ways, except the one-way street between the cafe and the bridged place.
const town = fakeOsrm({
  'home-cafe': 9, 'home-bridged': 8, 'home-harbour': 30, 'pier-beach': 7, 'cafe-harbour': 20, 'bridged-harbour': 25,
  'cafe-bridged': 3, 'bridged-cafe': 5,
});

test('the times from areas are saved', async () => {
  const { url, read } = madeUpFolder(['home'], ['cafe', 'beach']);
  await saveTravelTimes(url, town);
  assert.equal(read(AREA_FILE), 'place_id,area_id,minutes,needs_ferry\nbeach,home,97,true\ncafe,home,9,false\n');
});

test('the times between places are saved in both directions, without trips from a place to itself', async () => {
  const { url, read } = madeUpFolder(['home'], ['cafe', 'bridged', 'beach']);
  await saveTravelTimes(url, town);
  assert.deepEqual(read(PLACE_FILE).split('\n'), [
    'from_place_id,to_place_id,minutes,needs_ferry',
    'beach,bridged,92,true',
    'beach,cafe,87,true',
    'bridged,beach,92,true',
    'bridged,cafe,5,false',
    'cafe,beach,87,true',
    'cafe,bridged,3,false',
    '',
  ]);
});

test('the files have a fixed order, whatever the order of the data', async () => {
  const one = madeUpFolder(['home', 'harbour'], ['cafe', 'beach', 'bridged']);
  const other = madeUpFolder(['harbour', 'home'], ['bridged', 'beach', 'cafe']);
  await saveTravelTimes(one.url, town);
  await saveTravelTimes(other.url, town);
  for (const file of [AREA_FILE, PLACE_FILE]) assert.equal(one.read(file), other.read(file));
});

const assertNothingSaved = (folder: string) => {
  for (const file of [AREA_FILE, PLACE_FILE]) assert.equal(existsSync(join(folder, file)), false, file);
};

test('nothing is saved when only a trip between places has no route', async () => {
  const { url, folder } = madeUpFolder(['home'], ['cafe', 'bridged']);
  // OSRM finds the way from the area to both places, but not between them.
  await assert.rejects(
    saveTravelTimes(url, fakeOsrm({ 'home-cafe': 9, 'home-bridged': 8 })),
    /^Error: 2 trips have no route.*cafe to bridged.*bridged to cafe/s,
  );
  assertNothingSaved(folder);
});

// Three sources (home and both ports) and three destinations (both ports and the cafe).
const near = [{ distance: 5 }, { distance: 5 }, { distance: 5 }];
const row = [60, 60, 60];
const good = { code: 'Ok', sources: near, destinations: near, durations: [row, row, row] };
const FAILURES: Record<string, [() => Promise<Response>, RegExp]> = {
  'OSRM is unreachable': [() => Promise.reject(new TypeError('fetch failed')), /Can't reach OSRM/],
  'OSRM returns an error': [
    async () => Response.json({ code: 'TooBig', message: 'Too many table coordinates' }, { status: 400 }),
    /400.*TooBig/s,
  ],
  'OSRM answers something else': [async () => new Response('<html>'), /isn't JSON/],
  'the code is not Ok': [async () => Response.json({ ...good, code: 'NoTable' }), /NoTable/],
  'a row is missing': [async () => Response.json({ ...good, durations: [row, row] }), /incomplete/],
  'a time is missing': [async () => Response.json({ ...good, durations: [row, row, [60, 60]] }), /incomplete/],
  'a time is not a number': [async () => Response.json({ ...good, durations: [row, row, [60, 60, '9']] }), /incomplete/],
  'a moved distance is missing': [async () => Response.json({ ...good, sources: [{}, {}, {}] }), /incomplete/],
  'there are no destinations': [async () => Response.json({ ...good, destinations: undefined }), /incomplete/],
};
for (const [name, [osrm, message]] of Object.entries(FAILURES)) {
  test(`nothing is saved when ${name}`, async () => {
    const { url, folder } = madeUpFolder(['home'], ['cafe']);
    await assert.rejects(saveTravelTimes(url, osrm), message);
    assertNothingSaved(folder);
  });
}

// The real files. If these fail after data/ changed, run the tool again.
type Located = { id: string; island: string | null; lat: number; lon: number };
const readData = (file: string) => readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8');
const areas: Located[] = JSON.parse(readData('areas.json'));
const places: Located[] = JSON.parse(readData('places.json'));
const SAVED_FILES = {
  'travel-times.csv': { header: 'place_id,area_id,minutes,needs_ferry', others: areas },
  'place-travel-times.csv': { header: 'from_place_id,to_place_id,minutes,needs_ferry', others: places },
};

for (const [file, { header, others }] of Object.entries(SAVED_FILES)) {
  const readSaved = () => {
    const [savedHeader, ...lines] = readData(file).trimEnd().split('\n');
    const pairs = lines.map((line) => line.split(',').slice(0, 2).join(','));
    const trips = lines.flatMap((line) => {
      const [placeId, otherId, minutes, needsFerry] = line.split(',');
      const place = places.find(({ id }) => id === placeId);
      const other = others.find(({ id }) => id === otherId);
      return place && other ? [{ place, other, minutes: Number(minutes), needsFerry }] : [];
    });
    return { savedHeader, pairs, trips };
  };

  test(`${file} has every pair once, in order, and no others`, () => {
    const { savedHeader, pairs: actual } = readSaved();
    assert.equal(savedHeader, header);
    const expected = places
      .flatMap(({ id }) => others.filter((other) => other.id !== id).map((other) => `${id},${other.id}`))
      .sort();
    const [expectedSet, actualSet] = [new Set(expected), new Set(actual)];
    const rerun = 'data/ changed. Run tools/travel-times.ts again';
    assert.deepEqual(expected.filter((pair) => !actualSet.has(pair)).slice(0, 5), [], rerun);
    assert.deepEqual(actual.filter((pair) => !expectedSet.has(pair)).slice(0, 5), [], rerun);
    assert.deepEqual(actual, expected, 'A pair is repeated or out of order');
  });

  test(`every time in ${file} is believable`, () => {
    const wrong = readSaved().trips.filter(({ place, other, minutes }) => {
      const speed = kilometresBetween(place, other) / (minutes / 60);
      return !Number.isInteger(minutes) || minutes < 1 || minutes > 720 || speed > 80;
    });
    assert.deepEqual(wrong.slice(0, 5), []);
  });

  test(`a trip in ${file} needs a ferry exactly when no bridge or causeway joins the two sides`, () => {
    const joined: Record<string, string> = { Mactan: 'mainland', 'Poro (Camotes)': 'Pacijan (Camotes)' };
    const side = ({ island }: Located) => joined[island ?? 'mainland'] ?? island ?? 'mainland';
    const wrong = readSaved().trips.filter(({ place, other, needsFerry }) => needsFerry !== String(side(place) !== side(other)));
    assert.deepEqual(wrong.slice(0, 5), []);
  });
}
