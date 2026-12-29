import { afterEach, describe, expect, jest, test } from '@jest/globals';

import { deletionWords, stopsWords } from './words';

afterEach(() => {
  jest.restoreAllMocks();
});

const at = (time: string) => Date.parse(time);

/** Noon on December 28 in Manila. */
const NOON = at('2026-12-28T12:00:00+08:00');

describe('when a plan will be deleted', () => {
  test.each([
    ['4 days', '2027-01-01T12:00:00+08:00', 'Will be deleted on Jan 1', false],
    ['3 days', '2026-12-31T12:00:00+08:00', 'Will be deleted in 3 days, on Dec 31', true],
    ['2 days', '2026-12-30T12:00:00+08:00', 'Will be deleted in 2 days, on Dec 30', true],
    ['1 day', '2026-12-29T12:00:00+08:00', 'Will be deleted tomorrow, on Dec 29', true],
    ['later today', '2026-12-28T12:00:01+08:00', 'Will be deleted today, on Dec 28', true],
    ['right now', '2026-12-28T12:00:00+08:00', 'Deleted on Dec 28', true],
    ['yesterday', '2026-12-27T12:00:00+08:00', 'Deleted on Dec 27', true],
  ])('%s', (_case, deletesAt, text, isSoon) => {
    expect(deletionWords(deletesAt, NOON)).toMatchObject({ text, isSoon });
  });

  test('VoiceOver gets the whole month', () => {
    expect(deletionWords('2027-01-27T04:00:00+00:00', NOON).spoken).toBe('Will be deleted on January 27');
    expect(deletionWords('2026-12-30T04:00:00+00:00', NOON).spoken).toBe('Will be deleted in 2 days, on December 30');
  });

  test('the date changes at midnight in Manila, which is 16:00 in UTC', () => {
    expect(deletionWords('2027-01-26T15:59:59+00:00', NOON).text).toBe('Will be deleted on Jan 26');
    expect(deletionWords('2027-01-26T16:00:00+00:00', NOON).text).toBe('Will be deleted on Jan 27');
  });

  test('days are counted on the calendar in Manila, not in blocks of 24 hours', () => {
    const deletesAt = '2026-12-30T00:30:00+08:00';
    expect(deletionWords(deletesAt, at('2026-12-28T23:59:59+08:00')).text).toBe('Will be deleted in 2 days, on Dec 30');
    expect(deletionWords(deletesAt, at('2026-12-29T00:00:00+08:00')).text).toBe('Will be deleted tomorrow, on Dec 30');
    expect(deletionWords(deletesAt, at('2026-12-30T00:00:00+08:00')).text).toBe('Will be deleted today, on Dec 30');
  });

  test('counts across a new year', () => {
    const newYearsEve = at('2026-12-31T23:00:00+08:00');
    expect(deletionWords('2027-01-02T01:00:00+08:00', newYearsEve).text).toBe('Will be deleted in 2 days, on Jan 2');
  });

  test("reads the database's fractions of a second", () => {
    expect(deletionWords('2027-01-26T16:00:00.12345+00:00', NOON).text).toBe('Will be deleted on Jan 27');
  });

  test("never asks for the phone's own time zone", () => {
    const localTime = ['getTimezoneOffset', 'getFullYear', 'getMonth', 'getDate', 'getDay', 'getHours', 'toLocaleDateString', 'toLocaleString'] as const;
    const asked = localTime.map((name) => jest.spyOn(Date.prototype, name));

    expect(deletionWords('2026-12-29T15:59:59+00:00', NOON).text).toBe('Will be deleted tomorrow, on Dec 29');
    expect(deletionWords('2026-12-29T16:00:00+00:00', NOON).text).toBe('Will be deleted in 2 days, on Dec 30');
    for (const method of asked) expect(method).not.toHaveBeenCalled();
  });
});

describe('the stops and the price', () => {
  test.each([
    ['an amount', 500, 'Malls, then Cafes, up to ₱500 each', 'Malls, then Cafes, up to 500 pesos each'],
    ['thousands', 1500, 'Malls, then Cafes, up to ₱1,500 each', 'Malls, then Cafes, up to 1,500 pesos each'],
    ['0, which is not the same as no price', 0, 'Malls, then Cafes, free only', 'Malls, then Cafes, free only'],
    ['no price', null, 'Malls, then Cafes', 'Malls, then Cafes'],
  ])('%s', (_case, budget, text, spoken) => {
    expect(stopsWords(['mall', 'cafe'], budget)).toEqual({ text, spoken });
  });

  test('names all three, in the order they are visited', () => {
    expect(stopsWords(['restaurant', 'games', 'cafe'], null).text).toBe('Restaurants, then Games, then Cafes');
  });

  test.each([
    [500, 'Up to ₱500 each', 'Up to 500 pesos each'],
    [0, 'Free only', 'Free only'],
    [null, '', ''],
  ])('with no kind of stop this version knows and a price of %s, only the price is left', (budget, text, spoken) => {
    expect(stopsWords([], budget)).toEqual({ text, spoken });
  });

  test('one stop has its whole name', () => {
    expect(stopsWords(['games'], null).text).toBe('Games and activities');
  });
});
