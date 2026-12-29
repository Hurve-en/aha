import { expect, test } from '@jest/globals';
import type { PlanView, SuggestOutingsResponse } from '@aha/api';

import * as fixtures from './index';

const outingAnswers = Object.entries(fixtures).filter(
  (entry): entry is [string, SuggestOutingsResponse] => typeof entry[1] === 'object' && 'outings' in entry[1],
);

test('covers 0 to 5 outings, 1 to 3 stops, and every reason for no outing', () => {
  const answered = outingAnswers.map(([, answer]) => answer);
  const outings = answered.flatMap((answer) => answer.outings);
  expect(answered.map((answer) => answer.outings.length)).toEqual(expect.arrayContaining([0, 1, 2, 5]));
  expect(new Set(outings.map(({ stops }) => stops.length))).toEqual(new Set([1, 2, 3]));
  expect(outings.some(({ moved_down }) => moved_down)).toBe(true);
  expect(outings.some(({ price_pesos }) => price_pesos === null)).toBe(true);
  expect(outings.some(({ stops }) => stops.some(({ from_previous_stop: leg }) => leg?.needs_ferry))).toBe(true);
  expect(answered.some(({ cheapest_pesos }) => cheapest_pesos !== null)).toBe(true);
  expect(new Set(answered.flatMap(({ blocked_stops }) => blocked_stops.map(({ reason }) => reason)))).toEqual(
    new Set(['no_match', 'no_known_price']),
  );
});

test.each(outingAnswers)('%s follows the rules of the backend', (_name, answer) => {
  const { outings, origins, cheapest_pesos, blocked_stops } = answer;
  for (const outing of outings) {
    const legs = outing.stops.slice(1).map(({ from_previous_stop: leg }) => leg);
    const between = legs.reduce((sum, leg) => sum + (leg?.minutes ?? NaN), 0);
    const totals = outing.trips.map(({ total_minutes }) => total_minutes);
    const prices = outing.stops.map(({ price_pesos }) => price_pesos);
    expect(outing.stops[0]?.from_previous_stop).toBeNull();
    expect(outing.trips).toHaveLength(origins.length);
    expect(totals).toEqual(outing.trips.map(({ to_first_stop }) => to_first_stop.minutes + between));
    expect(outing.longest_total_minutes).toBe(Math.max(...totals));
    expect(outing.group_total_minutes).toBe(totals.reduce((sum, value) => sum + value, 0));
    expect(outing.needs_ferry).toBe(
      legs.some((leg) => leg?.needs_ferry) || outing.trips.some(({ to_first_stop }) => to_first_stop.needs_ferry),
    );
    expect(outing.price_pesos).toBe(
      prices.includes(null) ? null : prices.reduce<number>((sum, price) => sum + (price ?? 0), 0),
    );
  }
  expect(new Set(outings.map(({ stops }) => stops[0]?.id)).size).toBe(outings.length);
  expect(outings).toEqual(
    [...outings].sort(
      (a, b) =>
        Number(a.moved_down) - Number(b.moved_down) ||
        a.longest_total_minutes - b.longest_total_minutes ||
        a.group_total_minutes - b.group_total_minutes,
    ),
  );
  // A saved plan can run out without a reason, when its area was switched off.
  if (answer === fixtures.emptyPlan) return;
  const explanations = Number(cheapest_pesos !== null) + Number(blocked_stops.length > 0);
  expect(explanations).toBe(outings.length === 0 ? 1 : 0);
});

const plans = outingAnswers.filter((entry): entry is [string, PlanView] => 'friends' in entry[1]);

test('covers a friend who answered, changed an answer, gave none, and one who cannot come', () => {
  const friends = plans.flatMap(([, plan]) => plan.friends);
  expect(friends.some(({ answer_changed, answers }) => answers.length > 0 && !answer_changed)).toBe(true);
  expect(friends.some(({ answer_changed }) => answer_changed)).toBe(true);
  expect(plans.some(([, { starts_at, friends: all }]) => starts_at && all.some(({ cannot_come, answers }) => !cannot_come && answers.length === 0))).toBe(true);
  expect(friends.some(({ cannot_come }) => cannot_come)).toBe(true);
});

test.each(plans)('%s names the organizer, then the friends who can come', (_name, { names, origins, friends, starts_at, deletes_at }) => {
  expect(names.slice(1)).toEqual(friends.filter(({ cannot_come }) => !cannot_come).map(({ name }) => name));
  expect(origins).toHaveLength(names.length);
  if (starts_at) expect(Date.parse(deletes_at) - Date.parse(starts_at)).toBe(30 * 24 * 60 * 60 * 1000);
});
