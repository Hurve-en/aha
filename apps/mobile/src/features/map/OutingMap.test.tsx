import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import type { MapViewProps } from 'react-native-maps';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

import {
  farFriendOutings,
  farFriendPlan,
  ferryBetweenStops,
  fiveOutings,
  fivePlaces,
  samplePlan,
  tenPeopleOutings,
  tenPeoplePlan,
} from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { matchPeople } from '../../outing';
import { animateToRegion, Polyline } from './__mocks__/react-native-maps';
import { toNorthing, type MapSize } from './camera';
import { OutingMap, type OutingMapProps } from './OutingMap';
import type { Leg, LegPart, RouteLines } from './routeLines';

const HIDDEN = { includeHiddenElements: true };
const SMALL = { width: 390, height: 284 };
const BIG = { width: 390, height: 844 };
const HOME_INDICATOR = 34;
const people = matchPeople(samplePlan.travellers, fiveOutings.origins);
const { outings } = fiveOutings;
const [first, second, , fourth] = outings;

const mapProps = () => screen.getByTestId('map', HIDDEN).props as MapViewProps;
const resize = (layout: typeof SMALL) => fireEvent(screen.getByTestId('outing-map-space'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...layout } } });
const NOTCH: EdgeInsets = { top: 59, right: 0, bottom: HOME_INDICATOR, left: 0 };
const NO_NOTCH: EdgeInsets = { top: 20, right: 0, bottom: 0, left: 0 };
let insets = NOTCH;
const mapWith = (props: Partial<OutingMapProps>) => (
  <TestProviders>
    <SafeAreaInsetsContext value={insets}>
      <OutingMap people={people} shown={outings} lines={null} isBig={false} onToggleSize={() => {}} {...props} />
    </SafeAreaInsetsContext>
  </TestProviders>
);

async function open(props: Partial<OutingMapProps> = {}, layout = SMALL) {
  const view = await render(mapWith(props));
  await resize(layout);
  await act(async () => mapProps().onMapReady?.());
  return { update: (next: Partial<OutingMapProps>) => view.rerender(mapWith({ ...props, ...next })) };
}

const zoomTo = (longitudeDelta: number) =>
  act(async () => mapProps().onRegionChangeComplete?.({ latitude: 10.3, longitude: 123.9, latitudeDelta: longitudeDelta, longitudeDelta }, {}));

const tap = (lat: number, lon: number) =>
  fireEvent(screen.getByTestId('map', HIDDEN), 'press', { nativeEvent: { coordinate: { latitude: lat, longitude: lon }, position: { x: 0, y: 0 } } });

const pins = () => screen.getAllByTestId('pin', HIDDEN);
/** What each pin says. */
const words = () =>
  pins().map((pin) =>
    within(pin)
      .getAllByText(/./, HIDDEN)
      .map((text) => text.props.children)
      .join(' '),
  );

const setTextSize = (fontScale: number) => {
  const phone = { width: 390, height: 844, scale: 3, fontScale };
  return act(async () => Dimensions.set({ window: phone, screen: phone }));
};

beforeEach(async () => {
  insets = NOTCH;
  await setTextSize(1);
  animateToRegion.mockClear();
  Polyline.mockClear();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});

test.each([
  [false, outings, 'Show a bigger map'],
  [true, outings, 'Back to the list'],
  [true, first!, 'Back to the outing'],
])('credits OpenStreetMap and offers the other size (big: %s)', async (isBig, shown, label) => {
  const onToggleSize = jest.fn();
  await render(mapWith({ shown, isBig, onToggleSize }));

  await resize(SMALL);
  await userEvent.press(screen.getByRole('button', { name: label }));

  expect(onToggleSize).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});

test('all results: everyone, and where each outing starts', async () => {
  await open({ isBig: true }, BIG);

  expect(words()).toEqual(['You', 'Ana', 'Ben', 'Carlo', '1', '2', '3', '4', '5']);
});

test("an opened outing: only its stops, and everyone's time in the bigger map alone", async () => {
  const { update } = await open({ shown: fourth! });
  expect(words().join()).not.toMatch(/\d (min|h)|\dh/);
  expect(screen.queryByText('Minutes without traffic')).toBeNull();

  await update({ isBig: true });
  await resize(BIG);
  expect(words().slice(0, 4)).toEqual(['You 48', 'Ana 1h 06m', 'Ben 41', 'Carlo 57']);
  expect(screen.getByText('Minutes without traffic')).toBeOnTheScreen();

  await update({ isBig: true, shown: outings });
  expect(words().slice(0, 4)).toEqual(['You', 'Ana', 'Ben', 'Carlo']);
  expect(screen.queryByText('Minutes without traffic')).toBeNull();
});

test('in an opened outing a drag scrolls the page and a tap opens the bigger map. Everywhere else, a drag moves the map', async () => {
  const onToggleSize = jest.fn();
  const { update } = await open({ shown: first!, onToggleSize });
  expect(mapProps()).toMatchObject({ scrollEnabled: false, zoomEnabled: false });
  await tap(0, 0);
  expect(onToggleSize).toHaveBeenCalledTimes(1);

  await update({ shown: first!, isBig: true });
  expect(mapProps().scrollEnabled).toBe(true);
  await update({ shown: outings });
  expect(mapProps().scrollEnabled).toBe(true);
});

type Case = [string, Partial<OutingMapProps>];
const farFriends = matchPeople(farFriendPlan.travellers, farFriendOutings.origins);
const ten = matchPeople(tenPeoplePlan.travellers, tenPeopleOutings.origins);
const cases: Case[] = [
  ['5 outings', {}],
  ['5 places', { shown: fivePlaces.outings }],
  ['a far friend', { people: farFriends, shown: farFriendOutings.outings }],
  ['10 people', { people: ten, shown: tenPeopleOutings.outings }],
  ['an opened outing', { shown: first! }],
  ['an opened outing with a ferry between stops', { shown: ferryBetweenStops.outings[0]! }],
  ['an opened place with a far friend', { people: farFriends, shown: farFriendOutings.outings[0]! }],
  ['an opened place with 10 people', { people: ten, shown: tenPeopleOutings.outings[0]! }],
];
const NORMAL_PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 360, height: 640 };
const maps = cases.flatMap(([name, props]) => {
  const small = Array.isArray(props.shown ?? outings)
    ? [{ phone: NORMAL_PHONE, layout: SMALL }, { phone: SMALL_PHONE, layout: { width: 360, height: 196 } }]
    : [{ phone: NORMAL_PHONE, layout: { width: 358, height: 190 } }, { phone: SMALL_PHONE, layout: { width: 328, height: 190 } }];
  return [
    ...small.map((size) => ({ name, props: { ...props, isBig: false }, ...size })),
    ...[NORMAL_PHONE, SMALL_PHONE].map((phone) => ({ name, props: { ...props, isBig: true }, phone, layout: phone })),
  ];
});

type Drawn = { left: number; right: number; top: number; bottom: number };
type Element = ReturnType<typeof pins>[number];

const around = (x: number, y: number, width: number, height: number): Drawn => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});
const styleOf = (element: Element) => StyleSheet.flatten(element.props.style);

/** The spot, the face or dot on it, and the name or number near it, in points. A letter is about 6.5 wide in the design. */
function drawn({ width, height }: MapSize, safeArea: { top: number; bottom: number }) {
  // As Apple Maps does it: the region is fitted between the status bar and the home indicator, not in the whole map.
  const { longitude, latitude, longitudeDelta, latitudeDelta } = mapProps().initialRegion!;
  const [north, south] = [toNorthing(latitude + latitudeDelta / 2), toNorthing(latitude - latitudeDelta / 2)];
  const fitHeight = height - safeArea.top - safeArea.bottom;
  const scale = Math.min(width / longitudeDelta, fitHeight / (north - south));
  const top = (north + south) / 2 + (safeArea.top + fitHeight / 2) / scale;
  const faceSize = height > 300 ? 30 : 22;
  return pins().map((pin, index) => {
    const x = (pin.props.coordinate.longitude - longitude) * scale + width / 2;
    const y = (top - toNorthing(pin.props.coordinate.latitude)) * scale;
    const text = words()[index]!;
    const number = within(pin).queryByTestId('number', HIDDEN);
    if (number) {
      const { width: wide, height: high, transform } = styleOf(number) as { width: number; height: number; transform: [{ translateX: number }, { translateY: number }] };
      // Without its white edge of 2.
      const label = around(x + transform[0].translateX, y + transform[1].translateY, wide - 4, high - 4);
      return { isNumber: true, text, x, y, spot: around(x, y, 9, 9), label };
    }
    const name = styleOf(within(pin).getByTestId('name', HIDDEN)) as Partial<Drawn>;
    const box = styleOf(pin.children[0] as Element) as { width: number; height: number };
    const wide = text.length * 6.5 + 10;
    const isBeside = name.left === undefined || name.right === undefined;
    const middle = isBeside
      ? { x: x + (name.left === undefined ? -1 : 1) * (faceSize / 2 + 1 + wide / 2), y }
      : { x, y: y + (name.top === undefined ? box.height / 2 - name.bottom! - 9 : name.top + 9 - box.height / 2) };
    return { isNumber: false, text, x, y, spot: around(x, y, faceSize, faceSize), label: around(middle.x, middle.y, wide, 18) };
  });
}
/** Up to 3 points only reach the empty space around the letters. */
const covers = (a: Drawn, b: Drawn) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;

/** As big as it is in a screenshot. */
const appleLogo = ({ height }: MapSize): Drawn => {
  const { left, bottom } = mapProps().appleLogoInsets!;
  return { left, right: left + 50, top: height - bottom - 16, bottom: height - bottom };
};

const setPhone = (phone: typeof SMALL) => {
  insets = phone === SMALL_PHONE ? NO_NOTCH : NOTCH;
  const screenSize = { ...phone, scale: 3, fontScale: 1 };
  return act(async () => Dimensions.set({ window: screenSize, screen: screenSize }));
};

/** The small map of an opened outing is far from the edges of the phone. */
const safeAreaOver = ({ isBig, shown = outings }: Partial<OutingMapProps>) => ({
  top: isBig || Array.isArray(shown) ? insets.top : 0,
  bottom: isBig ? insets.bottom : 0,
});

test.each(maps)(
  "$name: nothing covers the credit or Apple's logo at $layout.width x $layout.height (big: $props.isBig)",
  async ({ props, phone, layout }) => {
    await setPhone(phone);
    await open(props, layout);
    const { left, bottom } = StyleSheet.flatten(screen.getByTestId('credit').props.style) as { left: number; bottom: number };
    const lines = props.isBig && !Array.isArray(props.shown ?? outings) ? 3 : 2;
    const credit = { left, right: left + 207, top: layout.height - bottom - lines * 16 - 4, bottom: layout.height - bottom };

    const over = drawn(layout, safeAreaOver(props)).filter(({ spot, label }) =>
      [credit, appleLogo(layout)].some((box) => covers(spot, box) || covers(label, box)),
    );
    expect(over.map(({ text }) => text)).toEqual([]);
  },
);

// A person and a stop, where one of them is as far to the bottom left as the map allows.
const slopes = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1, 1.3, 1.6, 2, 2.5, 3, 4];
test.each([
  ['small', NORMAL_PHONE, { width: 358, height: 190 }, first!, false],
  ['small on a small phone', SMALL_PHONE, { width: 328, height: 190 }, first!, false],
  ['big', NORMAL_PHONE, NORMAL_PHONE, first!, true],
  ['big on a small phone', SMALL_PHONE, SMALL_PHONE, first!, true],
  ['results', NORMAL_PHONE, SMALL, [first!], false],
  ['results on a small phone', SMALL_PHONE, { width: 360, height: 196 }, [first!], false],
])("%s: nobody in the bottom left corner covers Apple's logo", async (_, phone, layout, shown, isBig) => {
  await setPhone(phone);
  const covering: number[] = [];
  for (const slope of slopes) {
    const stops = [{ ...first!.stops[0]!, lat: 10.3 + 0.1 * slope, lon: 124 }];
    const alone = [{ ...people[0]!, origin: { ...people[0]!.origin, lat: 10.3, lon: 123.9 } }];
    await open({ people: alone, shown: Array.isArray(shown) ? [{ ...first!, stops }] : { ...first!, stops }, isBig }, layout);
    const logo = appleLogo(layout);
    if (drawn(layout, safeAreaOver({ isBig, shown })).some(({ spot, label }) => covers(spot, logo) || covers(label, logo))) covering.push(slope);
    await screen.unmount();
  }
  expect(covering).toEqual([]);
});

test.each(maps)(
  '$name: everyone and every stop is in view at $layout.width x $layout.height (big: $props.isBig)',
  async ({ props, phone, layout }) => {
    await setPhone(phone);
    await open(props, layout);
    const sheet = !props.isBig && Array.isArray(props.shown ?? outings) ? 28 : 0;

    for (const { spot } of drawn(layout, safeAreaOver(props))) {
      expect(spot.left).toBeGreaterThanOrEqual(0);
      expect(spot.right).toBeLessThanOrEqual(layout.width);
      expect(spot.top).toBeGreaterThanOrEqual(0);
      expect(spot.bottom).toBeLessThanOrEqual(layout.height - sheet);
    }
  },
);

test.each(maps)(
  '$name: nothing covers a name or a number at $layout.width x $layout.height (big: $props.isBig)',
  async ({ props, phone, layout }) => {
    await setPhone(phone);
    await open(props, layout);
    const all = drawn(layout, safeAreaOver(props));

    const covered = all.filter((one) =>
      all.some((other) => covers(one.label, other.spot) || (other !== one && covers(one.label, other.label))),
    );
    expect(covered.map(({ text }) => text)).toEqual([]);
  },
);

test('merges and separates pins as the zoom changes, without moving the map itself', async () => {
  await open();
  await zoomTo(4);
  expect(words()).toEqual(['4 people', '1–5']);

  await zoomTo(0.01);
  expect(words()).toEqual(['You', 'Ana', 'Ben', 'Carlo', '1', '2', '3', '4', '5']);
  expect(animateToRegion).not.toHaveBeenCalled();
});

test('leaves the map where the user moved it, until what it shows or its size changes', async () => {
  const { update } = await open();
  await zoomTo(0.05);
  await update({ people: [...people], shown: [...outings] });
  expect(animateToRegion).not.toHaveBeenCalled();

  await update({ shown: second! });
  expect(animateToRegion).toHaveBeenCalledTimes(1);

  await resize(BIG);
  expect(animateToRegion).toHaveBeenCalledTimes(2);
});

test('jumps instead of gliding with Reduce Motion on', async () => {
  const { update } = await open();
  await update({ shown: second! });
  expect(animateToRegion.mock.lastCall?.[1]).toBeGreaterThan(0);

  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
  await update({ shown: outings });
  expect(animateToRegion.mock.lastCall?.[1]).toBe(0);
});

test('every pin has its own layer, so the order never changes by itself', async () => {
  await open({ isBig: true }, BIG);
  const layers = pins().map((pin) => pin.props.zIndex);

  expect(new Set(layers).size).toBe(layers.length);
});

test('each pin is one box of a fixed size, so Apple Maps keeps it on its spot', async () => {
  const boxSizes = () =>
    pins().map((pin) => {
      expect(pin.children).toHaveLength(1);
      const [box] = pin.children;
      if (!box || typeof box === 'string') throw new Error('A pin needs a box');
      const { width, height } = StyleSheet.flatten(box.props.style);
      return `${width} x ${height}`;
    });
  await open();
  const before = new Set(boxSizes());
  await zoomTo(4);

  expect(before.size).toBe(2);
  expect(new Set(boxSizes())).toEqual(before);
});

test('hides the pins from VoiceOver, and never asks where the user is', async () => {
  await open();

  expect(screen.queryByText('Ana')).toBeNull();
  expect(screen.getByRole('button', { name: 'Show a bigger map' })).toBeOnTheScreen();
  expect(mapProps().showsUserLocation).toBeFalsy();
  expect(mapProps().provider).toBeUndefined();
});

test("keeps the back swipe free, and Apple's logo and legal link clear of the sheet and the home indicator", async () => {
  await open();
  const edge = StyleSheet.flatten(screen.getByTestId('back-swipe-edge').props.style);
  const distances = () => [mapProps().appleLogoInsets?.bottom, mapProps().legalLabelInsets?.bottom];

  expect(edge).toMatchObject({ position: 'absolute', left: 0, top: 0, bottom: 0, width: 24 });
  for (const bottom of distances()) expect(bottom).toBeGreaterThanOrEqual(28);

  await screen.unmount();
  await open({ isBig: true }, BIG);
  for (const bottom of distances()) expect(bottom).toBeGreaterThanOrEqual(HOME_INDICATOR);
});

test.each([
  [1, true],
  [1.3, true],
  [1.4, false],
  [2, false],
])('at %s times text size, the credit is over the map: %s', async (fontScale, isOver) => {
  await setTextSize(fontScale);
  await open();

  expect(within(screen.getByTestId('outing-map-space')).queryByRole('link') !== null).toBe(isOver);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});

// The lines of an opened outing

const point = (lat: number, lon: number) => ({ latitude: lat, longitude: lon });
const legOf = (...parts: LegPart[]): Leg => {
  const all = parts.flatMap(({ points }) => points);
  const [lats, lons] = [all.map(({ latitude }) => latitude), all.map(({ longitude }) => longitude)];
  return { parts, corners: [{ lat: Math.min(...lats), lon: Math.min(...lons) }, { lat: Math.max(...lats), lon: Math.max(...lons) }] };
};
const road = (...points: LegPart['points']): LegPart => ({ kind: 'road', points });
/** From someone's area to the first stop of `fourth`, with a bend. */
const legFrom = (index: number, bend = point(10.31, 123.89)) => {
  const { lat, lon } = people[index]!.origin;
  return legOf(road(point(lat, lon), bend, point(fourth!.stops[0]!.lat, fourth!.stops[0]!.lon)));
};
const between = legOf(road(point(10.31, 123.91), point(10.33, 123.92)));
const lines: RouteLines = { toFirstStop: [0, 1, 2, 3].map((index) => legFrom(index)), betweenStops: [between, between] };

type Line = { coordinates: LegPart['points']; strokeWidth: number; strokeColor: string; lineDashPattern?: number[] };
const drawnLines = () => screen.queryAllByTestId('line', HIDDEN).map(({ props }) => props as Line);
/** Whose line this is: everyone starts somewhere else. */
const ownerOf = ({ coordinates: [start] }: Line) =>
  people.find(({ origin }) => origin.lat === start?.latitude && origin.lon === start.longitude)?.name ?? 'shared';
const ownersAt = (strokeWidth: number) => drawnLines().filter((line) => line.strokeWidth === strokeWidth).map(ownerOf);
const PICKED = 6;
const FRIEND = 2.5;
const SHARED = 5;

test('the small map has the line of the longest traveller and the shared ones, and the bigger map has everyone\'s', async () => {
  const { update } = await open({ shown: fourth!, lines });
  expect([ownersAt(PICKED), ownersAt(FRIEND), ownersAt(SHARED)]).toEqual([['Ana'], [], ['shared', 'shared']]);

  await update({ isBig: true });
  await resize(BIG);
  expect([ownersAt(PICKED), ownersAt(FRIEND), ownersAt(SHARED)]).toEqual([['Ana'], ['You', 'Ana', 'Ben', 'Carlo'], ['shared', 'shared']]);
});

test('a tap on a face or beside it picks that friend, and a tap on the map changes nothing', async () => {
  await open({ shown: fourth!, lines, isBig: true }, BIG);
  const { lat, lon } = people[2]!.origin;
  const degreesPerPoint = mapProps().initialRegion!.longitudeDelta / BIG.width;

  await tap(lat, lon + 40 * degreesPerPoint * 5);
  expect(ownersAt(PICKED)).toEqual(['Ana']);

  await tap(lat, lon + 20 * degreesPerPoint);
  expect(ownersAt(PICKED)).toEqual(['Ben']);
  expect(drawnLines().at(-1)).toMatchObject({ strokeWidth: PICKED });
  const filled = pins().filter((pin) => within(pin).queryByText(/^Ben/, HIDDEN));
  expect(StyleSheet.flatten(within(filled[0]!).getByText(/^Ben/, HIDDEN).props.style).color).toBe('#FFFFFF');
});

test('zooming draws no line again, and picking draws only the picked one', async () => {
  await open({ shown: fourth!, lines, isBig: true }, BIG);
  Polyline.mockClear();
  await zoomTo(1);
  expect(Polyline).not.toHaveBeenCalled();

  await tap(people[0]!.origin.lat, people[0]!.origin.lon);
  expect(ownersAt(PICKED)).toEqual(['You']);
  expect(Polyline.mock.calls.every(([{ strokeWidth }]) => strokeWidth! >= PICKED)).toBe(true);
});

test('dashes ferries and walks, with one ferry picture for a crossing that several friends take', async () => {
  const [pier, port, beach] = [point(10.4, 124), point(10.5, 124.1), point(10.51, 124.1)];
  const crossing = (index: number) => {
    const { lat, lon } = people[index]!.origin;
    return legOf(road(point(lat, lon), pier), { kind: 'ferry', points: [pier, port] }, { kind: 'walk', points: [port, beach] });
  };
  await open({ shown: fourth!, lines: { toFirstStop: [crossing(0), crossing(1), null, null], betweenStops: [] }, isBig: true }, BIG);

  const thick = drawnLines().filter(({ strokeWidth }) => strokeWidth === PICKED);
  expect(thick.map(({ lineDashPattern }) => lineDashPattern)).toEqual([undefined, [10, 8], [10, 8]]);
  expect(screen.getAllByTestId('ferry', HIDDEN)).toHaveLength(1);
});

test('without a line, that trip has only its pins', async () => {
  const missing = { toFirstStop: [legFrom(0), null, legFrom(2), legFrom(3)], betweenStops: [null, between] };
  const { update } = await open({ shown: fourth!, lines: missing, isBig: true }, BIG);
  expect([ownersAt(PICKED), ownersAt(FRIEND), ownersAt(SHARED)]).toEqual([[], ['You', 'Ben', 'Carlo'], ['shared']]);
  const before = words();

  await update({ lines: null });
  expect(drawnLines()).toEqual([]);
  expect(words()).toEqual(before);
});

test('ten people have one line for each area', async () => {
  const everyone = { toFirstStop: ten.map(({ origin }) => legOf(road(point(origin.lat, origin.lon), point(10.3, 123.9)))), betweenStops: [] };
  await open({ people: ten, shown: tenPeopleOutings.outings[0]!, lines: everyone, isBig: true }, BIG);

  expect(ownersAt(PICKED)).toHaveLength(1);
  expect(ownersAt(FRIEND)).toHaveLength(new Set(ten.map(({ origin }) => origin.area_id)).size);
});

test('the map moves to show the whole line when it arrives', async () => {
  const { update } = await open({ shown: fourth! });
  const farBend = point(10.9, 123.9);
  await update({ lines: { ...lines, toFirstStop: [0, 1, 2, 3].map((index) => legFrom(index, farBend)) } });

  const [region] = animateToRegion.mock.lastCall!;
  expect(region.latitude + region.latitudeDelta / 2).toBeGreaterThan(farBend.latitude);
});
