import type { Area } from '@aha/api';

import type { Landmark } from './landmarks';

const NEAR_MISS_FROM_LETTERS = 4;

export type Suggestion = {
  area: Area;
  /** The well-known place that was found, when it was not the area itself. */
  landmark?: string;
};

/** What can be found, with the words it is found by. */
type Option = Suggestion & { names: string[]; places: string[] };

/** Best match first, areas before landmarks, then by name. One spelling mistake is forgiven only when nothing else matches. */
export function searchAreas(areas: Area[], landmarks: Landmark[], query: string): Suggestion[] {
  const typed = simplify(query);
  if (!typed) return [];
  const options = [...areas.map(areaOption), ...landmarks.flatMap((landmark) => landmarkOptions(landmark, areas))];
  const matches = sortByRank(options, (option) => matchRank(option, typed));
  if (matches.length > 0 || typed.replace(/ /g, '').length < NEAR_MISS_FROM_LETTERS) return matches;
  return sortByRank(options, (option) => nearMissRank(option, typed));
}

export function suggestionTitle({ area, landmark }: Suggestion): string {
  return landmark ?? areaTitle(area);
}

/** For a landmark, the area it leads to: "Apas, Cebu City". */
export function suggestionLocation({ area, landmark }: Suggestion): string {
  if (!landmark) return areaLocation(area);
  return [...new Set([areaTitle(area), area.municipality])].join(', ');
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

const areaOption = (area: Area): Option => ({
  area,
  names: [simplify(areaTitle(area))],
  places: [area.municipality, area.island ?? ''].map(simplify),
});

/** One for each of its areas. Not found by city, which would bury that city's areas. */
const landmarkOptions = ({ name, otherNames = [], areaIds }: Landmark, areas: Area[]): Option[] =>
  areas
    .filter(({ id }) => areaIds.includes(id))
    .map((area) => ({ area, landmark: name, names: [name, ...otherNames].map(simplify), places: [] }));

/** Leaves out the options without a rank. Lower is better. */
function sortByRank(options: Option[], rankOf: (option: Option) => number | null): Suggestion[] {
  return options
    .flatMap((option) => {
      const { area, landmark } = option;
      const rank = rankOf(option);
      return rank === null ? [] : [{ area, landmark, rank, name: simplify(`${landmark ?? ''} ${area.name}`) }];
    })
    .sort((a, b) => a.rank - b.rank || Number(!!a.landmark) - Number(!!b.landmark) || a.name.localeCompare(b.name))
    .map(({ area, landmark }) => ({ area, landmark }));
}

function matchRank({ names, places }: Option, typed: string): number | null {
  if (names.some((name) => name.startsWith(typed))) return 0;
  if (names.some((name) => name.includes(` ${typed}`))) return 1;
  if (places.some((place) => place.startsWith(typed))) return 2;
  const everything = [...names, ...places].join(' ');
  return typed.split(' ').every((word) => everything.includes(word)) ? 3 : null;
}

function nearMissRank({ names, places }: Option, typed: string): number | null {
  if (names.some((name) => startsAlmostWith(name, typed))) return 0;
  return places.some((place) => startsAlmostWith(place, typed)) ? 1 : null;
}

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
