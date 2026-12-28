import type { Outing, OutingStop } from '@aha/api';

import { priceWords } from './outing';

export const MAP_APPS = ['Waze', 'Google Maps', 'Apple Maps'] as const;
export type MapApp = (typeof MAP_APPS)[number];

/**
 * A web link, so it also works without the app. It leaves the start out: the map app then uses the phone's own
 * location, which AHA never sees. Coordinates, because a name could lead to another branch.
 */
export function directionsLink(app: MapApp, { lat, lon }: Pick<OutingStop, 'lat' | 'lon'>): string {
  const destination = encode(`${lat},${lon}`);
  switch (app) {
    case 'Waze':
      return `https://waze.com/ul?ll=${destination}&navigate=yes`;
    case 'Google Maps':
      return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    case 'Apple Maps':
      return `https://maps.apple.com/?daddr=${destination}`;
  }
}

/** The plan for a group chat. Only facts about the places: never who is coming, from where, or how long it takes them. */
export function chatText(outing: Outing): string {
  const { stops } = outing;
  const isOneStop = stops.length === 1;
  const places = stops.map((stop, index) => `${isOneStop ? '' : `${index + 1}. `}${stop.name}\n${placeLink(stop)}`);
  return ['How about this?', ...places, chatPrice(outing), 'Planned with AHA. Places © OpenStreetMap contributors'].join('\n\n');
}

function chatPrice(outing: Outing): string {
  const { stops } = outing;
  const needsFerry = needsFerryForAll(outing) || stops.some(({ from_previous_stop: leg }) => leg?.needs_ferry);
  if (stops.length > 1) return priceWords({ stops, needs_ferry: needsFerry }).text;
  const { text } = priceWords({ stops, needs_ferry: false });
  return `${text}${needsFerry ? ' + ferry fare' : ''}${stops[0]?.price_pesos ? ' each' : ''}`;
}

/**
 * Only when it is about the place: it is on an island, and everyone needs a ferry to it.
 * `outing.needs_ferry` alone would tell the chat that a friend starts on an island.
 */
const needsFerryForAll = ({ stops, trips }: Outing) =>
  Boolean(stops[0]?.island) && trips.length > 0 && trips.every(({ to_first_stop }) => to_first_stop.needs_ferry);

/** By name, so the page that opens is the place's own, with photos and hours. */
const placeLink = ({ name, municipality }: OutingStop) =>
  `https://www.google.com/maps/search/?api=1&query=${encode(`${name}, ${municipality}, Cebu`)}`;

/** Also encodes the marks that `encodeURIComponent` leaves, because chat apps can end a link at them. */
const encode = (value: string) =>
  encodeURIComponent(value).replace(/[!'()*]/g, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase()}`);
