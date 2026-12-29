import type { Area } from '@aha/api';

const NEAR_MISS_FROM_LETTERS = 4;

/** Best match first, then by name. Areas with one spelling mistake are found only when nothing else matches. */
export function searchAreas(areas: Area[], query: string): Area[] {
  const typed = simplify(query);
  if (!typed) return [];
  const matches = sortByRank(areas, (area) => matchRank(area, typed));
  if (matches.length > 0 || typed.replace(/ /g, '').length < NEAR_MISS_FROM_LETTERS) return matches;
  return sortByRank(areas, (area) => nearMissRank(area, typed));
}

/** The name without the city, which `areaLocation` says: "Banilad" for "Banilad, Mandaue City". */
export function areaTitle({ name, municipality }: Area): string {
  const city = `, ${municipality}`;
  return name.endsWith(city) ? name.slice(0, -city.length) : name;
}

/** The city or town and island beside an area's title, without repeating a town's own name. */
export function areaLocation({ name, municipality, island }: Area): string {
  const parts = [municipality === name ? null : municipality, island].filter(Boolean);
  return parts.join(' · ') || 'Cebu province, mainland';
}

/** Leaves out the areas without a rank. Lower is better. */
function sortByRank(areas: Area[], rankOf: (area: Area) => number | null): Area[] {
  return areas
    .flatMap((area) => {
      const rank = rankOf(area);
      return rank === null ? [] : [{ area, rank, name: simplify(area.name) }];
    })
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .map(({ area }) => area);
}

function matchRank(area: Area, typed: string): number | null {
  const { name, places } = searchable(area);
  if (name.startsWith(typed)) return 0;
  if (name.includes(` ${typed}`)) return 1;
  if (places.some((place) => place.startsWith(typed))) return 2;
  const everything = [name, ...places].join(' ');
  return typed.split(' ').every((word) => everything.includes(word)) ? 3 : null;
}

function nearMissRank(area: Area, typed: string): number | null {
  const { name, places } = searchable(area);
  if (startsAlmostWith(name, typed)) return 0;
  return places.some((place) => startsAlmostWith(place, typed)) ? 1 : null;
}

const searchable = (area: Area) => ({
  name: simplify(areaTitle(area)),
  places: [area.municipality, area.island ?? ''].map(simplify),
});

/** From any word in the text. What is typed can be one letter shorter or longer than what was meant. */
function startsAlmostWith(text: string, typed: string): boolean {
  const heard = bySound(typed);
  const words = bySound(text).split(' ');
  return words.some((_word, index) => {
    const rest = words.slice(index).join(' ');
    return [-1, 0, 1].some((extra) => isOneMistakeAway(heard, rest.slice(0, heard.length + extra)));
  });
}

/** One wrong, missing, extra or swapped letter, or none. */
function isOneMistakeAway(a: string, b: string): boolean {
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  const [restA, restB] = [a.slice(same), b.slice(same)];
  const isSwapped = restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1) || isSwapped;
}

/** "Mandaue" is said, and often written, as "Mandawe". */
const bySound = (text: string) => text.replace(/w/g, 'u');

/** NFD splits "ñ" into "n" and an accent, which is then dropped along with hyphens and other symbols. */
function simplify(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
