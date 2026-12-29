import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { makeSeed, saveSeed } from './make-seed.ts';

const area = (id: string, changes = {}) => ({
  id, name: `Area ${id}`, municipality: 'Testville', island: null, lat: 10.3, lon: 123.9, ...changes,
});
const place = (id: string, changes = {}) => ({
  id, name: `Place ${id}`, category: 'restaurant', tags: ['groups'], lat: 10.3, lon: 123.9, municipality: 'Testville',
  island: null, price_level: 1, price_pesos: 100, price_note: '₱100 each', price_checked_on: '2026-10-29', osm_id: null,
  sources: [{ url: 'https://example.com', supports: 'Open' }], ...changes,
});
const HEADER = 'place_id,area_id,minutes,needs_ferry';
const PLACE_HEADER = 'from_place_id,to_place_id,minutes,needs_ferry';
const GOOD = {
  'areas.json': JSON.stringify([area('north'), area('south')]),
  'places.json': JSON.stringify([place('diner'), place('grill')]),
  'travel-times.csv': [
    HEADER, 'diner,north,10,false', 'diner,south,20,true', 'grill,north,30,false', 'grill,south,40,false', '',
  ].join('\n'),
  'place-travel-times.csv': [PLACE_HEADER, 'diner,grill,50,true', 'grill,diner,55,true', ''].join('\n'),
};

/** A folder with made-up data files. */
const madeUpFolder = (changes: Partial<typeof GOOD> = {}) => {
  const path = mkdtempSync(join(tmpdir(), 'aha-seed-'));
  for (const [file, text] of Object.entries({ ...GOOD, ...changes })) writeFileSync(join(path, file), text);
  return pathToFileURL(`${path}/`);
};
const withPlaces = (...places: unknown[]) => ({ 'places.json': JSON.stringify(places) });
const withAreas = (...areas: unknown[]) => ({ 'areas.json': JSON.stringify(areas) });
const withTimes = (from: string, to: string) => ({
  'travel-times.csv': GOOD['travel-times.csv'].replace(from, to),
});
const withPlaceTimes = (from: string, to: string) => ({
  'place-travel-times.csv': GOOD['place-travel-times.csv'].replace(from, to),
});

test('the seed holds every place, area and travel time, and the times between places', () => {
  const sql = makeSeed(madeUpFolder());
  for (const id of ['north', 'south', 'diner', 'grill']) assert.match(sql, new RegExp(`^\\{"id":"${id}",`, 'm'));
  assert.match(sql, /^\('diner','south',20,true\)/m);
  assert.match(sql, /insert into public\.place_travel_times \(from_place_id, to_place_id, minutes, needs_ferry\) values/);
  assert.match(sql, /^\('grill','diner',55,true\)/m);
  assert.equal(sql.match(/^\('/gm)?.length, 6);
});

test('the seed credits OpenStreetMap', () => {
  assert.match(makeSeed(madeUpFolder()), /^-- .*© OpenStreetMap contributors.*Open Database License/m);
});

test('a price level follows from the price, at both ends of every level', () => {
  const prices = { 0: 1, 199: 1, 200: 2, 499: 2, 500: 3, 999: 3, 1000: 4, 25000: 4 };
  for (const [pesos, level] of Object.entries(prices)) {
    const priced = (price_level: number) =>
      madeUpFolder(withPlaces(place('diner', { price_level, price_pesos: Number(pesos) }), place('grill')));
    assert.match(makeSeed(priced(level)), new RegExp(`"price_level":${level},"price_pesos":${pesos},`));
    assert.throws(() => makeSeed(priced(level === 1 ? 2 : level - 1)), /diner.*price_level/, `${pesos} pesos`);
  }
});

test('an unknown price stays null, and a free place stays 0', () => {
  const unknown = place('diner', { price_level: null, price_pesos: null });
  const sql = makeSeed(madeUpFolder(withPlaces(unknown, place('grill', { category: 'mall', price_pesos: 0 }))));
  assert.match(sql, /^\{"id":"diner".*"price_level":null,"price_pesos":null,/m);
  assert.match(sql, /^\{"id":"grill".*"price_level":1,"price_pesos":0,.*"kind":"mall"/m);
});

test("a place's category is stored as its kind", () => {
  const sql = makeSeed(madeUpFolder(withPlaces(place('diner', { category: 'karting' }), place('grill'))));
  assert.match(sql, /"kind":"karting"/);
  assert.doesNotMatch(sql, /category/);
});

test('the order of the data does not change the seed', () => {
  const reversed = (file: 'travel-times.csv' | 'place-travel-times.csv') => {
    const [header, ...lines] = GOOD[file].trimEnd().split('\n');
    return { [file]: `${[header, ...lines.reverse()].join('\n')}\n` };
  };
  const shuffled = madeUpFolder({
    ...withAreas(area('south'), area('north')),
    ...withPlaces(place('grill'), place('diner')),
    ...reversed('travel-times.csv'),
    ...reversed('place-travel-times.csv'),
  });
  assert.equal(makeSeed(shuffled), makeSeed(madeUpFolder()));
});

test('names cannot end the SQL text early', () => {
  const name = `Tita's $seed$ "Grill" \\ ₱99; --`;
  const sql = makeSeed(madeUpFolder(withPlaces(place('diner', { name }), place('grill'))));
  assert.equal(sql.match(/\$seed\$/g)?.length, 2, 'only the start and end of the block');
  const line = sql.split('\n').find((text) => text.startsWith('{"id":"diner"')) ?? '';
  assert.doesNotMatch(line.replaceAll("''", ''), /'/);
  assert.equal(JSON.parse(line.replaceAll("''", "'").replace(/,$/, '')).name, name);
});

test('the seed is one statement, so it loads completely or not at all', () => {
  const sql = makeSeed(madeUpFolder()).replace(/^--.*\n/gm, '');
  assert.match(sql, /^do \$seed\$\nbegin\n[^$]*\nend \$seed\$;\n$/);
});

test('a price can be 99,999, the most the database takes', () => {
  const sql = makeSeed(madeUpFolder(withPlaces(place('diner', { price_pesos: 99_999, price_level: 4 }), place('grill'))));
  assert.match(sql, /"price_pesos":99999\b/);
});

test('a place is hidden only when is_active is false, and keeps its data and travel times', () => {
  const sql = makeSeed(madeUpFolder({
    ...withPlaces(place('diner', { is_active: false }), place('grill'), place('kiosk', { is_active: true })),
    'travel-times.csv': `${GOOD['travel-times.csv']}kiosk,north,10,false\nkiosk,south,20,false\n`,
    'place-travel-times.csv': `${GOOD['place-travel-times.csv']}${
      ['diner,kiosk', 'kiosk,diner', 'grill,kiosk', 'kiosk,grill'].map((pair) => `${pair},5,false\n`).join('')}`,
  }));
  assert.match(sql, /^\{"id":"diner","name":"Place diner",.*"price_pesos":100,.*"is_active":false/m);
  assert.doesNotMatch(sql, /^\{"id":"grill".*is_active/m);
  assert.match(sql, /^\{"id":"kiosk".*"is_active":true/m);
  assert.match(sql, /^\('diner','south',20,true\)/m);
  assert.match(sql, /^\('diner','grill',50,true\)/m);
});

test('loading the seed again hides a place that was active before', () => {
  const sql = makeSeed(madeUpFolder(withPlaces(place('diner', { is_active: false }), place('grill'))));
  const places = sql.slice(sql.indexOf('insert into public.places '), sql.indexOf('insert into public.travel_times '));
  assert.match(places, /^select .*, coalesce\(is_active, true\) from jsonb_populate_recordset\(null::public\.places,/m);
  assert.match(places, /^on conflict \(id\) do update set .*, is_active = excluded\.is_active;$/m);
  assert.equal(places.match(/is_active = /g)?.length, 1);
});

test('nothing is ever deleted', () => {
  assert.doesNotMatch(makeSeed(madeUpFolder()), /\b(delete|truncate|drop)\b/i);
});

const BAD_DATA: Record<string, [Partial<typeof GOOD>, RegExp]> = {
  'a kind is unknown': [withPlaces(place('diner', { category: 'museum' }), place('grill')), /diner.*category.*"museum"/],
  'a price level is 0': [withPlaces(place('diner', { price_level: 0 }), place('grill')), /diner.*price_level.*0/],
  'a price level is 5': [withPlaces(place('diner', { price_level: 5 }), place('grill')), /diner.*price_level.*5/],
  'a price level is not whole': [withPlaces(place('diner', { price_level: 1.5 }), place('grill')), /price_level.*1\.5/],
  'a price level is text': [withPlaces(place('diner', { price_level: '1' }), place('grill')), /price_level.*"1"/],
  'a price level is missing': [withPlaces(place('diner', { price_level: undefined }), place('grill')), /price_level.*missing/],
  'a price is negative': [withPlaces(place('diner', { price_pesos: -1 }), place('grill')), /diner.*price_pesos.*-1/],
  'a price is over 99,999': [withPlaces(place('diner', { price_pesos: 100_000, price_level: 4 }), place('grill')), /diner.*price_pesos.*100000/],
  'a price is not whole': [withPlaces(place('diner', { price_pesos: 99.5 }), place('grill')), /diner.*price_pesos.*99\.5/],
  'a price is text': [withPlaces(place('diner', { price_pesos: '100' }), place('grill')), /diner.*price_pesos.*"100"/],
  'a price is missing': [withPlaces(place('diner', { price_pesos: undefined }), place('grill')), /price_pesos.*missing/],
  'only the price is unknown': [withPlaces(place('diner', { price_pesos: null }), place('grill')), /diner.*price_level.*1/],
  'only the level is unknown': [withPlaces(place('diner', { price_level: null }), place('grill')), /diner.*price_level.*null/],
  'a date does not exist': [withPlaces(place('diner', { price_checked_on: '2026-02-30' }), place('grill')), /2026-02-30/],
  'is_active is text': [withPlaces(place('diner', { is_active: 'false' }), place('grill')), /diner.*is_active.*"false"/],
  'is_active is null': [withPlaces(place('diner', { is_active: null }), place('grill')), /diner.*is_active.*null/],
  'is_active is a number': [withPlaces(place('diner', { is_active: 0 }), place('grill')), /diner.*is_active.*0/],
  'a name is blank': [withPlaces(place('diner', { name: ' ' }), place('grill')), /diner.*name/],
  'an id has a capital': [withPlaces(place('Diner'), place('grill')), /id.*"Diner"/],
  'latitude and longitude are swapped': [withAreas(area('north', { lat: 123.9, lon: 10.3 }), area('south')), /north.*lat/],
  'tags are not a list': [withPlaces(place('diner', { tags: 'groups' }), place('grill')), /diner.*tags/],
  'a place has no source': [withPlaces(place('diner', { sources: [] }), place('grill')), /diner.*sources/],
  'a place is not an object': [withPlaces(null, place('grill')), /places\.json/],
  'a place is repeated': [withPlaces(place('diner'), place('diner'), place('grill')), /places\.json.*diner.*repeated/],
  'an area is repeated': [withAreas(area('north'), area('north'), area('south')), /areas\.json.*north.*repeated/],
  'there are no places': [withPlaces(), /places\.json/],
  'a file is not JSON': [{ 'areas.json': '[' }, /areas\.json/],
  'a file is not a list': [{ 'areas.json': '{}' }, /areas\.json/],
  'a time is for an unknown place': [withTimes('diner,north', 'nowhere,north'), /unknown pair nowhere,north/],
  'a time is for an unknown area': [withTimes('diner,north', 'diner,nowhere'), /unknown pair diner,nowhere/],
  'a pair is missing': [withTimes('diner,south,20,true\n', ''), /no time.*diner,south/],
  'a pair is repeated': [withTimes('grill,north', 'diner,north,11,false\ngrill,north'), /diner,north.*repeated/],
  'a time is 0': [withTimes('diner,north,10', 'diner,north,0'), /diner,north,0/],
  'a time is not whole': [withTimes('diner,north,10', 'diner,north,1.5'), /diner,north,1\.5/],
  'a ferry flag is wrong': [withTimes('20,true', '20,yes'), /diner,south,20,yes/],
  'a trip between places is missing one direction': [
    withPlaceTimes('grill,diner,55,true\n', ''), /place-travel-times\.csv: no time for grill,diner/,
  ],
  'a trip between places is repeated': [
    withPlaceTimes('grill,diner', 'diner,grill,51,true\ngrill,diner'), /place-travel-times\.csv: diner,grill is repeated/,
  ],
  'a trip goes from a place to itself': [withPlaceTimes('diner,grill', 'diner,diner'), /unknown pair diner,diner/],
  'a trip goes to an unknown place': [withPlaceTimes('diner,grill', 'diner,north'), /unknown pair diner,north/],
  'a time between places is 0': [withPlaceTimes('diner,grill,50', 'diner,grill,0'), /diner,grill,0/],
  'the columns between places changed': [withPlaceTimes(PLACE_HEADER, HEADER), /first line of place-travel-times/],
  'the columns changed': [withTimes(HEADER, 'area_id,place_id,minutes,needs_ferry'), /first line/],
};
for (const [name, [changes, message]] of Object.entries(BAD_DATA)) {
  test(`nothing is written when ${name}`, () => {
    const folder = madeUpFolder(changes);
    const seed = new URL('seed.sql', folder);
    assert.throws(() => saveSeed(folder, seed), message);
    assert.equal(existsSync(seed), false);
  });
}

test('several problems are reported together', () => {
  const bad = withPlaces(place('diner', { price_level: 9 }), place('grill', { category: 'bar' }));
  assert.throws(() => makeSeed(madeUpFolder(bad)), /diner.*\n.*grill/);
});

test('good data is saved', () => {
  const folder = madeUpFolder();
  const seed = new URL('seed.sql', folder);
  saveSeed(folder, seed);
  assert.equal(readFileSync(seed, 'utf8'), makeSeed(folder));
});

// The real files. GitHub Actions runs this too, so an old seed can't be merged.
test('supabase/seed.sql matches data/', () => {
  const saved = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
  const isCurrent = saved === makeSeed(new URL('../data/', import.meta.url));
  assert.ok(isCurrent, 'seed.sql is out of date. Run: node tools/make-seed.ts');
});
