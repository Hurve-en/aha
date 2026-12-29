// Turns data/ into supabase/seed.sql. See "When a place is added" in ARCHITECTURE.md.
// Run: node tools/make-seed.ts
import { readFileSync, writeFileSync } from 'node:fs';

type Row = Record<string, unknown>;
type Check = (value: unknown, row?: Row | null) => boolean;

const KINDS: unknown[] = ['restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction', 'mall'];
const AREA_TIME_COLUMNS = 'place_id,area_id,minutes,needs_ferry';
const PLACE_TIME_COLUMNS = 'from_place_id,to_place_id,minutes,needs_ferry';
const TIME_LINE = /^([^,]+),([^,]+),([1-9]\d{0,3}),(true|false)$/;
const MAX_PROBLEMS_SHOWN = 10;

const isText: Check = (value) => typeof value === 'string' && value.trim() !== '';
const isId: Check = (value) => typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const isBetween = (min: number, max: number): Check => (value) =>
  typeof value === 'number' && value >= min && value <= max;
/** The same limits as the database. */
const isPrice: Check = (value) => Number.isInteger(value) && isBetween(0, 99_999)(value);
// The lowest price of levels 2, 3 and 4.
const LEVEL_STARTS = [200, 500, 1000];
const followsFromPrice: Check = (level, row) => {
  const price = row?.price_pesos;
  if (!isPrice(price)) return level === null && price === null;
  return level === 1 + LEVEL_STARTS.filter((start) => (price as number) >= start).length;
};
const isDate: Check = (value) => {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};
const isSource: Check = (value) => /^https?:\/\//.test(String((value as Row | null)?.url));
const isListOf = (check: Check): Check => (value) => Array.isArray(value) && value.every((item) => check(item));
const isSourceList: Check = (value) => isListOf(isSource)(value) && (value as unknown[]).length > 0;
const orNull = (check: Check): Check => (value) => value === null || check(value);

// The map extract used for travel times covers the same box.
const LOCATION = { lat: isBetween(9.35, 11.45), lon: isBetween(123.2, 124.65) };
const AREA_FIELDS: Record<string, Check> = {
  id: isId, name: isText, municipality: isText, island: orNull(isText), ...LOCATION,
};
const PLACE_FIELDS: Record<string, Check> = {
  ...AREA_FIELDS,
  category: (value) => KINDS.includes(value),
  tags: isListOf(isText),
  price_level: followsFromPrice,
  price_pesos: orNull(isPrice),
  price_note: orNull(isText),
  price_checked_on: orNull(isDate),
  osm_id: orNull(isText),
  sources: isSourceList,
  // Left out means active.
  is_active: (value) => value === undefined || typeof value === 'boolean',
};

function stopIfAny(problems: string[]) {
  if (problems.length === 0) return;
  const shown = problems.slice(0, MAX_PROBLEMS_SHOWN).join('\n');
  throw new Error(`Nothing was written. Problems found in the data: ${problems.length}. The first ones:\n${shown}`);
}

const repeated = (values: unknown[]) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
const byText = (a: string, b: string) => (a < b ? -1 : 1);

/** Reads a list of places or areas, checks every field, and returns it in id order. */
function readRows(folder: URL, file: string, fields: Record<string, Check>): (Row & { id: string })[] {
  let rows: unknown;
  try {
    rows = JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
  } catch (cause) {
    throw new Error(`Can't read ${file}: ${(cause as Error).message}`, { cause });
  }
  // An empty list would switch off everything in the database.
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`${file} must be a list with at least one item.`);

  const wrongFields = rows.flatMap((row: Row | null, index) =>
    Object.entries(fields)
      .filter(([field, isValid]) => !isValid(row?.[field], row))
      .map(([field]) => {
        const value = JSON.stringify(row?.[field]) ?? 'missing';
        return `${file}, ${row?.id ?? `item ${index + 1}`}: ${field} can't be ${value}`;
      }),
  );
  const repeatedIds = repeated(rows.map((row: Row | null) => row?.id)).map((id) => `${file}: ${id} is repeated`);
  stopIfAny([...wrongFields, ...repeatedIds]);
  return rows
    .map((row) => Object.fromEntries(Object.keys(fields).map((field) => [field, row[field]])) as Row & { id: string })
    .sort((a, b) => byText(a.id, b.id));
}

/** Reads a file of travel times, and checks that every expected pair of ids is there once, and no others. */
function readTimes(folder: URL, file: string, columns: string, expectedPairs: string[]) {
  const [header, ...lines] = readFileSync(new URL(file, folder), 'utf8').trimEnd().split('\n');
  if (header !== columns) throw new Error(`The first line of ${file} must be ${columns}`);

  const [expected, found] = [new Set(expectedPairs), new Set<string>()];
  const problems: string[] = [];
  const times = lines.map((line) => {
    const [, from = '', to = '', minutes, needsFerry] = TIME_LINE.exec(line) ?? [];
    const pair = `${from},${to}`;
    if (!minutes) problems.push(`${file}: can't use the line ${line}`);
    else if (!expected.has(pair)) problems.push(`${file}: unknown pair ${pair}`);
    else if (found.has(pair)) problems.push(`${file}: ${pair} is repeated`);
    found.add(pair);
    return `('${from}','${to}',${minutes},${needsFerry})`;
  });
  const missing = expectedPairs
    .filter((pair) => !found.has(pair))
    .map((pair) => `${file}: no time for ${pair}. Run tools/travel-times.ts again`);
  stopIfAny([...problems, ...missing]);
  return times.sort(byText);
}

// "$" is written as its JSON code, so no text can contain the $seed$ that ends the block.
const toSqlJson = (row: Row) => JSON.stringify(row).replaceAll("'", "''").replaceAll('$', '\\u0024');

/** Rows that are hidden or no longer in the data stay in the table, switched off, because old plans still use them. */
function upsert(table: string, rows: Row[]) {
  const columns = Object.keys(rows[0]!).filter((column) => column !== 'is_active');
  return `update public.${table} set is_active = false where is_active;
insert into public.${table} (${columns.join(', ')}, is_active)
select ${columns.join(', ')}, coalesce(is_active, true) from jsonb_populate_recordset(null::public.${table}, '[
${rows.map(toSqlJson).join(',\n')}
]')
on conflict (id) do update set ${columns.map((column) => `${column} = excluded.${column}`).join(', ')}, is_active = excluded.is_active;`;
}

/** Adds or updates travel times. The first two columns are the ids of the two ends. */
function upsertTimes(table: string, columns: string, times: string[]) {
  const [from, to] = columns.split(',');
  return `insert into public.${table} (${columns.replaceAll(',', ', ')}) values
${times.join(',\n')}
on conflict (${from}, ${to}) do update set minutes = excluded.minutes, needs_ferry = excluded.needs_ferry;`;
}

export function makeSeed(folder: URL): string {
  const areas = readRows(folder, 'areas.json', AREA_FIELDS);
  const places = readRows(folder, 'places.json', PLACE_FIELDS);
  const pairsWith = (others: { id: string }[]) =>
    places.flatMap(({ id }) => others.filter((other) => other.id !== id).map((other) => `${id},${other.id}`));
  const areaTimes = readTimes(folder, 'travel-times.csv', AREA_TIME_COLUMNS, pairsWith(areas));
  const placeTimes = readTimes(folder, 'place-travel-times.csv', PLACE_TIME_COLUMNS, pairsWith(places));
  return `-- Made by tools/make-seed.ts from data/. Don't edit it: change data/ and run the tool again.
-- Names, positions and travel times: © OpenStreetMap contributors, Open Database License, https://www.openstreetmap.org/copyright
-- One statement, so it loads completely or not at all, whichever program runs it.
do $seed$
begin
${upsert('areas', areas)}

${upsert('places', places.map(({ category, ...place }) => ({ ...place, kind: category })))}

${upsertTimes('travel_times', AREA_TIME_COLUMNS, areaTimes)}

${upsertTimes('place_travel_times', PLACE_TIME_COLUMNS, placeTimes)}
end $seed$;
`;
}

export const saveSeed = (folder: URL, seedFile: URL) => writeFileSync(seedFile, makeSeed(folder));

if (import.meta.main) {
  saveSeed(new URL('../data/', import.meta.url), new URL('../supabase/seed.sql', import.meta.url));
  console.log('Saved supabase/seed.sql.');
}
