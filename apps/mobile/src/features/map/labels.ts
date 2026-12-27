import type { SuggestedPlace } from '@aha/api';

import { tripTime } from '../../components';
import { map } from '../../theme';
import { toNorthing, type Spot } from './camera';
import type { MapPerson } from './TripMap';

export type PersonLabel = Spot & { key: string; who: string; time: string | null; isLongest: boolean };

type Member = MapPerson & { initials: string; minutes: number | null; isLongest: boolean };
/** People who share a label. `areas` has one spot for each different area. */
type Group = { key: string; members: Member[]; areas: Spot[] };

/** About what fits beside a time without being cut. */
const MAX_NAMES_LENGTH = 18;

/** The labels to draw at a zoom. Times appear when a place is chosen. */
export function personLabels(people: MapPerson[], chosen: SuggestedPlace | null, pointsPerDegree: number): PersonLabel[] {
  const initials = initialsOf(people.map(({ name }) => name));
  const members = people.map((person, index): Member => {
    const minutes = chosen?.trips[index]?.minutes ?? null;
    return {
      ...person,
      initials: initials[index] ?? '',
      minutes,
      isLongest: minutes !== null && minutes === chosen?.longest_trip_minutes,
    };
  });
  const groups = groupByArea(members);
  const isShort = groups.length >= map.initialsFromAreas;
  const minDistance = (chosen ? map.mergeDistanceChosen : map.mergeDistance) / pointsPerDegree;

  return mergeClose(groups, minDistance).map((group) => {
    const isLongest = hasLongest(group);
    return {
      key: group.key,
      ...middleOf(group),
      who: whoWords(group, isShort),
      time: isShort && !isLongest ? null : timeWords(group),
      isLongest,
    };
  });
}

function groupByArea(members: Member[]): Group[] {
  const groups = new Map<string, Group>();
  for (const member of members) {
    const { area_id: key, lat, lon } = member.origin;
    const group = groups.get(key);
    if (group) group.members.push(member);
    else groups.set(key, { key, members: [member], areas: [{ lat, lon }] });
  }
  return [...groups.values()];
}

/** Joins the closest two groups until none are too close. The longest trip always stays alone. */
function mergeClose(groups: Group[], minDistance: number): Group[] {
  const canMerge = groups.filter((group) => !hasLongest(group));
  const [closest] = canMerge
    .flatMap((a, index) => canMerge.slice(index + 1).map((b) => ({ a, b, distance: distanceBetween(a, b) })))
    .sort((one, other) => one.distance - other.distance);
  if (!closest || closest.distance >= minDistance) return groups;

  const { a, b } = closest;
  const merged = { key: a.key, members: [...a.members, ...b.members], areas: [...a.areas, ...b.areas] };
  return mergeClose(
    groups.filter((group) => group !== b).map((group) => (group === a ? merged : group)),
    minDistance,
  );
}

const hasLongest = ({ members }: Group) => members.some(({ isLongest }) => isLongest);

function distanceBetween(a: Group, b: Group): number {
  const [from, to] = [middleOf(a), middleOf(b)];
  return Math.hypot(from.lon - to.lon, toNorthing(from.lat) - toNorthing(to.lat));
}

function middleOf({ areas }: Group): Spot {
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { lat: average(areas.map(({ lat }) => lat)), lon: average(areas.map(({ lon }) => lon)) };
}

function whoWords({ members, areas }: Group, isShort: boolean): string {
  const names = members.map(({ name, initials }) => (isShort ? initials : name)).join(' + ');
  const canName = members.length === 1 || (areas.length === 1 && names.length <= MAX_NAMES_LENGTH);
  return canName ? names : `${members.length} people`;
}

/** "35 min", or "up to 35 min" for several trips. Null when any trip is unknown, so no time is ever wrong. */
function timeWords({ members, areas }: Group): string | null {
  const minutes = members.flatMap((member) => member.minutes ?? []);
  if (minutes.length < members.length) return null;
  const longest = Math.max(...minutes);
  const isOneTime = areas.length === 1 && minutes.every((value) => value === longest);
  return isOneTime ? tripTime(longest) : `up to ${tripTime(longest)}`;
}

/** One letter each, or two when someone with another name has the same first letter. */
function initialsOf(names: string[]): string[] {
  const letters = names.map((name) => Array.from(name.trim()));
  const first = letters.map(([letter = '']) => letter.toUpperCase());
  const plain = letters.map((name) => name.join('').toLowerCase());
  return letters.map((name, index) => {
    const clashes = first.some((letter, other) => letter === first[index] && plain[other] !== plain[index]);
    return `${first[index]}${clashes ? (name[1] ?? '') : ''}`;
  });
}
