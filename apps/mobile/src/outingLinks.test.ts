import { expect, test } from '@jest/globals';
import type { Outing, OutingStop } from '@aha/api';

import { farFriendOutings, ferryBetweenStops, fiveOutings, fivePlaces } from './fixtures';
import { chatText, directionsLink, MAP_APPS } from './outingLinks';

const firstOf = ([outing]: Outing[]): Outing => {
  if (!outing) throw new Error('The sample answer is empty');
  return outing;
};
const withStop = (outing: Outing, change: Partial<OutingStop>): Outing => ({
  ...outing,
  stops: outing.stops.map((stop, index) => (index === 0 ? { ...stop, ...change } : stop)),
});

test('directions give each map app only the destination, in its documented link', () => {
  const place = { lat: 10.31, lon: 123.89 };

  expect(MAP_APPS.map((app) => [app, directionsLink(app, place)])).toEqual([
    ['Waze', 'https://waze.com/ul?ll=10.31%2C123.89&navigate=yes'],
    ['Google Maps', 'https://www.google.com/maps/dir/?api=1&destination=10.31%2C123.89'],
    ['Apple Maps', 'https://maps.apple.com/?daddr=10.31%2C123.89'],
  ]);
});

test('the chat text has the stops in order, a map link for each, and the price', () => {
  expect(chatText(firstOf(fiveOutings.outings))).toBe(
    [
      'How about this?',
      '',
      '1. Sample Mall',
      'https://www.google.com/maps/search/?api=1&query=Sample%20Mall%2C%20Sample%20City%2C%20Cebu',
      '',
      '2. Sample Cafe',
      'https://www.google.com/maps/search/?api=1&query=Sample%20Cafe%2C%20Sample%20City%2C%20Cebu',
      '',
      '3. Sample Bowl (Inside the Very Long Sample Mall Name)',
      'https://www.google.com/maps/search/?api=1&query=Sample%20Bowl%20%28Inside%20the%20Very%20Long%20Sample%20Mall%20Name%29%2C%20Sample%20City%2C%20Cebu',
      '',
      'Up to ₱360 each in total',
      '',
      'Planned with AHA. Places © OpenStreetMap contributors',
    ].join('\n'),
  );
});

test('one place has no number, and its price is still for each person', () => {
  const text = chatText(firstOf(fivePlaces.outings));

  expect(text).toContain('\nSample Grill\n');
  expect(text).toContain('\nUp to ₱112 each\n');
});

test('special letters keep the link whole, and the name readable', () => {
  const name = "Osmeña's Café & Grill #2 (100% Tapa!) + Bar?";
  const text = chatText(withStop(firstOf(fivePlaces.outings), { name }));
  const link = text.split('\n').find((line) => line.startsWith('https://')) ?? '';

  expect(text).toContain(`\n${name}\n`);
  expect(link).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[\w%.~-]+$/);
  expect(new URL(link).searchParams.get('query')).toBe(`${name}, Sample City, Cebu`);
});

test("nothing about the friends' trips changes the chat text, not even a ferry that only some of them need", () => {
  const [cityBeach, , friendsBeach] = farFriendOutings.outings;
  for (const outings of [fiveOutings.outings, fivePlaces.outings, [cityBeach!, friendsBeach!]]) {
    for (const outing of outings) {
      const withoutFriends = { ...outing, trips: [], longest_total_minutes: 0, group_total_minutes: 0, moved_down: false, needs_ferry: false };
      expect(chatText(outing)).toBe(chatText(withoutFriends));
      expect(chatText(outing)).not.toMatch(/\d ?(min|h|m)\b|trip|travel|traffic|fair|ferry/i);
    }
  }
});

test('a ferry between the stops is about the places, so the price still mentions its fare', () => {
  expect(chatText(firstOf(ferryBetweenStops.outings))).toContain('Up to ₱1,350 each + ferry fare');
});

test('a place on an island that everyone needs a ferry to says so in its price', () => {
  const island = farFriendOutings.outings[1]!;

  expect(chatText(island)).toContain('\nUp to ₱160 + ferry fare each\n');
  expect(chatText(withStop(island, { price_pesos: 0 }))).toContain('\nFree + ferry fare\n');
});

test('friends who all start on an island are not given away by a place in the city', () => {
  expect(chatText(withStop(farFriendOutings.outings[1]!, { island: null }))).not.toMatch(/ferry/i);
});
