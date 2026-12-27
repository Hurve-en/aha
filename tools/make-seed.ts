// Turns data/ into supabase/seed.sql. See "When a place is added" in ARCHITECTURE.md.
// Run: node tools/make-seed.ts
import { readFileSync, writeFileSync } from 'node:fs';

type Row = Record<string, unknown>;
type Check = (value: unknown) => boolean;

const KINDS: unknown[] = ['restaurant', 'cafe', 'games', 'karting', 'karaoke', 'beach', 'attraction'];
const TIMES_HEADER = 'place_id,area_id,minutes,needs_ferry';
const TIME_LINE = /^([^,]+),([^,]+),([1-9]\d{0,3}),(true|false)$/;
const MAX_PROBLEMS_SHOWN = 10;

const isText: Check = (value) => typeof value === 'string' && value.trim() !== '';
const isId: Check = (value) => typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const isBetween = (min: number, max: number): Check => (value) =>
  typeof value === 'number' && value >= min && value <= max;
const isPriceLevel: Check = (value) => Number.isInteger(value) && isBetween(1, 4)(value);
const isDate: Check = (value) => {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};
const isSource: Check = (value) => /^https?:\/\//.test(String((value as Row | null)?.url));
const isListOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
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
  price_level: orNull(isPriceLevel),
  price_note: orNull(isText),
  price_checked_on: orNull(isDate),
  osm_id: orNull(isText),
  sources: isSourceList,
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
      .filter(([field, isValid]) => !isValid(row?.[field]))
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

/** Reads the travel times, and checks that every place and area pair is there once. */
function readTimes(folder: URL, placeIds: string[], areaIds: string[]) {
  const [header, ...lines] = readFileSync(new URL('travel-times.csv', folder), 'utf8').trimEnd().split('\n');
  if (header !== TIMES_HEADER) throw new Error(`The first line of travel-times.csv must be ${TIMES_HEADER}`);

  const [knownPlaces, knownAreas, pairs] = [new Set(placeIds), new Set(areaIds), new Set<string>()];
  const problems: string[] = [];
  const times = lines.map((line) => {
    const [, placeId = '', areaId = '', minutes, needsFerry] = TIME_LINE.exec(line) ?? [];
    const pair = `${placeId},${areaId}`;
    if (!minutes) problems.push(`travel-times.csv: can't use the line ${line}`);
    else if (!knownPlaces.has(placeId)) problems.push(`travel-times.csv: unknown place ${placeId}`);
    else if (!knownAreas.has(areaId)) problems.push(`travel-times.csv: unknown area ${areaId}`);
    else if (pairs.has(pair)) problems.push(`travel-times.csv: ${pair} is repeated`);
    pairs.add(pair);
    return `('${placeId}','${areaId}',${minutes},${needsFerry})`;
  });
  const missing = placeIds
    .flatMap((placeId) => areaIds.map((areaId) => `${placeId},${areaId}`))
    .filter((pair) => !pairs.has(pair))
    .map((pair) => `travel-times.csv: no time for ${pair}. Run tools/travel-times.ts again`);
  stopIfAny([...problems, ...missing]);
  return times.sort(byText);
}

// "$" is written as its JSON code, so no text can contain the $seed$ that ends the block.
const toSqlJson = (row: Row) => JSON.stringify(row).replaceAll("'", "''").replaceAll('$', '\\u0024');

/** Rows that are no longer in the data stay in the table, switched off, because old plans still use them. */
function upsert(table: string, rows: Row[]) {
  const columns = Object.keys(rows[0]!);
  return `update public.${table} set is_active = false where is_active;
insert into public.${table} (${columns.join(', ')}, is_active)
select ${columns.join(', ')}, true from jsonb_populate_recordset(null::public.${table}, '[
${rows.map(toSqlJson).join(',\n')}
]')
on conflict (id) do update set ${columns.map((column) => `${column} = excluded.${column}`).join(', ')}, is_active = true;`;
}

export function makeSeed(folder: URL): string {
  const areas = readRows(folder, 'areas.json', AREA_FIELDS);
  const places = readRows(folder, 'places.json', PLACE_FIELDS);
  const times = readTimes(folder, places.map(({ id }) => id), areas.map(({ id }) => id));
  return `-- Made by tools/make-seed.ts from data/. Don't edit it: change data/ and run the tool again.
-- One statement, so it loads completely or not at all, whichever program runs it.
do $seed$
begin
${upsert('areas', areas)}

${upsert('places', places.map(({ category, ...place }) => ({ ...place, kind: category })))}

insert into public.travel_times (place_id, area_id, minutes, needs_ferry) values
${times.join(',\n')}
on conflict (place_id, area_id) do update set minutes = excluded.minutes, needs_ferry = excluded.needs_ferry;
end $seed$;
`;
}

export const saveSeed = (folder: URL, seedFile: URL) => writeFileSync(seedFile, makeSeed(folder));

if (import.meta.main) {
  saveSeed(new URL('../data/', import.meta.url), new URL('../supabase/seed.sql', import.meta.url));
  console.log('Saved supabase/seed.sql.');
}
