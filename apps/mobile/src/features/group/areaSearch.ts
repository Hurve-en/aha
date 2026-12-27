import type { Area } from '@aha/api';

/** Every typed word must be in the area's name, city or town, or island. Names that start with the search come first. */
export function searchAreas(areas: Area[], query: string): Area[] {
  const start = simplify(query).trim();
  if (!start) return [];
  const words = start.split(/\s+/);
  const startsWithQuery = ({ name }: Area) => simplify(name).startsWith(start);

  return areas
    .filter(({ name, municipality, island }) => {
      const text = simplify(`${name} ${municipality} ${island ?? ''}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => Number(startsWithQuery(b)) - Number(startsWithQuery(a)));
}

/** The line under an area's name: its city or town and island, without repeating a town's own name. */
export function areaLocation({ name, municipality, island }: Area): string {
  const parts = [municipality === name ? null : municipality, island].filter(Boolean);
  return parts.join(' · ') || 'Cebu province, mainland';
}

/** NFD splits "ñ" into "n" and an accent, which is then dropped along with hyphens and other symbols. */
function simplify(text: string): string {
  return text.normalize('NFD').toLowerCase().replace(/[^a-z0-9\s]/g, '');
}
