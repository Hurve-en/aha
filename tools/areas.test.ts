import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

type Point = { lat: number; lon: number; island: string | null };
type Area = Point & { id: string; name: string; municipality: string };
type Port = Point & { name: string };
type Crossing = {
  id: string;
  ports: [Port, Port];
  minutes: number;
  is_estimate: boolean;
  source: { url: string; note: string };
};

const readData = (file: string) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
const areas: Area[] = readData('areas.json');
const crossings: Crossing[] = readData('crossings.json');
const places: (Point & { id: string; municipality: string })[] = readData('places.json');

// 3 highly urbanized cities, 6 component cities and 44 municipalities.
// Source: https://www.philatlas.com/visayas/r07/cebu.html, which republishes the PSA's list.
const MUNICIPALITIES = [
  'Cebu City', 'Lapu-Lapu City', 'Mandaue City',
  'Bogo City', 'Carcar City', 'Danao City', 'Naga City', 'Talisay City', 'Toledo City',
  'Alcantara', 'Alcoy', 'Alegria', 'Aloguinsan', 'Argao', 'Asturias', 'Badian', 'Balamban', 'Bantayan', 'Barili',
  'Boljoon', 'Borbon', 'Carmen', 'Catmon', 'Compostela', 'Consolacion', 'Cordova', 'Daanbantayan', 'Dalaguete',
  'Dumanjug', 'Ginatilan', 'Liloan', 'Madridejos', 'Malabuyoc', 'Medellin', 'Minglanilla', 'Moalboal', 'Oslob',
  'Pilar', 'Pinamungajan', 'Poro', 'Ronda', 'Samboan', 'San Fernando', 'San Francisco', 'San Remigio', 'Santa Fe',
  'Santander', 'Sibonga', 'Sogod', 'Tabogon', 'Tabuelan', 'Tuburan', 'Tudela',
];

// Official barangay counts. Lapu-Lapu has 30, less the islets Cawhagan, Pangan-an and Caubian.
const BARANGAYS = { 'Cebu City': 80, 'Mandaue City': 27, 'Lapu-Lapu City': 27 };

// Rough boxes around the land: [south, north, west, east]. The mainland is cut into strips
// because one box around it would also hold parts of Negros and Bohol.
type Box = [number, number, number, number];
const LAND: Record<string, Box[]> = {
  mainland: [
    [9.4, 9.5, 123.28, 123.41], [9.5, 9.6, 123.28, 123.49], [9.6, 9.7, 123.3, 123.52], [9.7, 9.8, 123.32, 123.55],
    [9.8, 9.9, 123.35, 123.62], [9.9, 10, 123.36, 123.64], [10, 10.1, 123.39, 123.69], [10.1, 10.2, 123.46, 123.76],
    [10.2, 10.3, 123.53, 123.93], [10.3, 10.4, 123.57, 124.01], [10.4, 10.5, 123.65, 124.04],
    [10.5, 10.7, 123.69, 124.04], [10.7, 10.9, 123.78, 124.06], [10.9, 11.2, 123.88, 124.05],
    [11.2, 11.3, 123.92, 124.08],
  ],
  Mactan: [[10.235, 10.335, 123.925, 124.045]],
  Olango: [[10.225, 10.3, 124.03, 124.08]],
  Bantayan: [[11.12, 11.31, 123.69, 123.82]],
  Sumilon: [[9.428, 9.436, 123.385, 123.393]],
  Malapascua: [[11.32, 11.345, 124.105, 124.125]],
  'Pacijan (Camotes)': [[10.6, 10.7, 124.28, 124.395]],
  'Poro (Camotes)': [[10.61, 10.73, 124.395, 124.52]],
  'Ponson (Camotes)': [[10.74, 10.83, 124.53, 124.6]],
};

const isOnItsIsland = ({ lat, lon, island }: Point) =>
  (LAND[island ?? 'mainland'] ?? []).some(
    ([south, north, west, east]) => lat >= south && lat <= north && lon >= west && lon <= east,
  );

const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const repeated = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);

const kilometresBetween = (a: Point, b: Point) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180));

test('area ids are unique, readable, and start with the city or town', () => {
  assert.deepEqual(repeated(areas.map(({ id }) => id)), []);
  const wrong = areas.filter(({ id, municipality }) => {
    const prefix = simplify(municipality);
    return id !== simplify(id) || (id !== prefix && !id.startsWith(`${prefix}-`));
  });
  assert.deepEqual(wrong, []);
});

test('a user can tell every two areas apart by name', () => {
  assert.deepEqual(repeated(areas.map(({ name }) => simplify(name))), []);
  // "Basak" alone would be unclear beside "Basak, Mandaue City".
  const shortName = (name: string) => simplify(name.split(',')[0] ?? '');
  const shared = new Set(repeated(areas.map(({ name }) => shortName(name))));
  const unclear = areas.filter(
    ({ name, municipality }) => shared.has(shortName(name)) && !name.endsWith(`, ${municipality}`),
  );
  assert.deepEqual(unclear, []);
});

test('every area is on land in Cebu, on the island it names', () => {
  assert.deepEqual(areas.filter((area) => !isOnItsIsland(area)), []);
});

test('no two areas share a point', () => {
  assert.deepEqual(repeated(areas.map(({ lat, lon }) => `${lat},${lon}`)), []);
});

test('all 53 cities and towns are covered, and no others', () => {
  assert.equal(MUNICIPALITIES.length, 53);
  assert.deepEqual([...new Set(areas.map(({ municipality }) => municipality))].sort(), [...MUNICIPALITIES].sort());
});

test('every place is in a city or town that the areas use, spelled the same way', () => {
  const municipalities = new Set(areas.map(({ municipality }) => municipality));
  const unknown = places.filter(({ municipality }) => !municipalities.has(municipality));
  assert.deepEqual(unknown.map(({ id, municipality }) => `${id}: ${municipality}`), []);
});

test('the three largest cities have all their barangays', () => {
  for (const [city, count] of Object.entries(BARANGAYS)) {
    assert.equal(areas.filter(({ municipality }) => municipality === city).length, count, city);
  }
});

test('each crossing joins two islands, with each port on its own side', () => {
  assert.deepEqual(repeated(crossings.map(({ id }) => id)), []);
  for (const { id, ports } of crossings) {
    assert.equal(ports.length, 2, id);
    assert.notEqual(ports[0].island, ports[1].island, id);
    assert.deepEqual(ports.filter((port) => !isOnItsIsland(port)), [], id);
  }
});

test('every island without a bridge has a port', () => {
  const ports = new Set(crossings.flatMap((crossing) => crossing.ports.map(({ island }) => island)));
  const islands = new Set([...areas, ...places].map(({ island }) => island).filter((island) => island !== null && island !== 'Mactan'));
  assert.deepEqual([...islands].filter((island) => !ports.has(island)), []);
});

test('each crossing has a believable time and says where it came from', () => {
  for (const { id, ports, minutes, is_estimate, source } of crossings) {
    const speed = kilometresBetween(...ports) / (minutes / 60);
    assert.ok(Number.isInteger(minutes) && speed > 5 && speed < 40, `${id}: ${speed.toFixed(1)} km/h`);
    assert.match(source.url, /^https:\/\//, id);
    assert.equal(is_estimate, source.note.startsWith('Our estimate'), id);
  }
});
