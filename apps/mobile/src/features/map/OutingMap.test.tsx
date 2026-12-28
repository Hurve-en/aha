import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import type { MapViewProps } from 'react-native-maps';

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
import { animateToRegion } from './__mocks__/react-native-maps';
import { toNorthing } from './camera';
import { OutingMap, type OutingMapProps } from './OutingMap';

const HIDDEN = { includeHiddenElements: true };
const SMALL = { width: 390, height: 248 };
const BIG = { width: 390, height: 669 };
const HOME_INDICATOR = 34;
const people = matchPeople(samplePlan.travellers, fiveOutings.origins);
const { outings } = fiveOutings;
const idOf = (index: number) => outings[index]!.stops[0]!.id;

const mapProps = () => screen.getByTestId('map', HIDDEN).props as MapViewProps;
const resize = (layout: typeof SMALL) => fireEvent(screen.getByTestId('outing-map-space'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...layout } } });
const mapWith = (props: Partial<OutingMapProps>) => (
  <TestProviders>
    <OutingMap people={people} outings={outings} chosenId={null} isBig={false} onToggleSize={() => {}} {...props} />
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
  await setTextSize(1);
  animateToRegion.mockClear();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});

test.each([
  [false, 'Show a bigger map'],
  [true, 'Back to the list'],
])('credits OpenStreetMap and offers the other size (big: %s)', async (isBig, label) => {
  const onToggleSize = jest.fn();
  await render(<OutingMap people={people} outings={outings} chosenId={null} isBig={isBig} onToggleSize={onToggleSize} />);

  await userEvent.press(screen.getByRole('button', { name: label }));

  expect(onToggleSize).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});

test('nothing chosen: everyone, and where each outing starts', async () => {
  await open({}, BIG);

  expect(words()).toEqual(['You', 'Ana', 'Ben', 'Carlo', '1', '2', '3', '4', '5']);
});

test("an outing chosen: only its stops, and the longest travel. The bigger map has everyone's", async () => {
  const { update } = await open({ chosenId: idOf(3) });
  expect(words()).toEqual(['2 people', 'Ana 1h 06m', 'Ben', '1', '2, 3']);

  await update({ chosenId: idOf(3), isBig: true });
  await resize(BIG);
  expect(words().slice(0, 4)).toEqual(['You 48 min', 'Ana 1h 06m', 'Ben 41 min', 'Carlo 57 min']);

  await update({ chosenId: null });
  expect(words().slice(0, 4)).toEqual(['You', 'Ana', 'Ben', 'Carlo']);
});

test('one place chosen: only its own number stays', async () => {
  await open({ outings: fivePlaces.outings, chosenId: 'test-noodles' });

  expect(words()).toEqual(['2 people', 'Ana 47 min', 'Ben', '3']);
});

type Case = [string, Partial<OutingMapProps>];
const farFriends = matchPeople(farFriendPlan.travellers, farFriendOutings.origins);
const ten = matchPeople(tenPeoplePlan.travellers, tenPeopleOutings.origins);
const cases: Case[] = [
  ['5 outings', {}],
  ['5 outings, 1 chosen', { chosenId: idOf(0) }],
  ['5 places', { outings: fivePlaces.outings }],
  ['a ferry between stops', { outings: ferryBetweenStops.outings, chosenId: 'port-coffee' }],
  ['a far friend', { people: farFriends, outings: farFriendOutings.outings }],
  ['a far friend, 1 chosen', { people: farFriends, outings: farFriendOutings.outings, chosenId: 'city-beach' }],
  ['10 people', { people: ten, outings: tenPeopleOutings.outings }],
  ['10 people, 1 chosen', { people: ten, outings: tenPeopleOutings.outings, chosenId: 'sample-grill' }],
];
const sizes = [SMALL, { width: 360, height: 200 }, BIG];

test.each(cases.flatMap(([name, props]) => sizes.map((layout) => ({ name, props, layout }))))(
  '$name: every pin is in view, clear of the credit and the button, at $layout.width x $layout.height',
  async ({ props, layout }) => {
    await open(props, layout);
    const { longitude, latitude, longitudeDelta, latitudeDelta } = mapProps().initialRegion!;
    const scale = layout.width / longitudeDelta;
    const top = toNorthing(latitude + latitudeDelta / 2);

    for (const pin of pins()) {
      const x = (pin.props.coordinate.longitude - longitude) * scale + layout.width / 2;
      const y = (top - toNorthing(pin.props.coordinate.latitude)) * scale;
      expect(x).toBeGreaterThanOrEqual(75);
      expect(x).toBeLessThanOrEqual(layout.width - 75);
      expect(y).toBeGreaterThanOrEqual(59);
      expect(y).toBeLessThanOrEqual(layout.height - HOME_INDICATOR);
    }
  },
);

type Drawn = { left: number; right: number; top: number; bottom: number };

/** Where each label and each number is drawn, in points. Letters are 7 wide in the design. */
function drawn(width: number) {
  const { longitude, longitudeDelta } = mapProps().initialRegion!;
  const scale = width / longitudeDelta;
  return pins().map((pin, index) => {
    const x = (pin.props.coordinate.longitude - longitude) * scale;
    const y = -toNorthing(pin.props.coordinate.latitude) * scale;
    const [box] = pin.children;
    const label = box && typeof box !== 'string' ? box.children[1] : null;
    const { transform } = label && typeof label !== 'string' ? StyleSheet.flatten(label.props.style) : {};
    const text = words()[index]!;
    if (!Array.isArray(transform)) {
      const half = text.length > 1 ? 22 : 16;
      return { isNumber: true, text, box: { left: x - half, right: x + half, top: y - 37, bottom: y - 5 } };
    }
    const [{ translateX }, { translateY }] = transform as [{ translateX: number }, { translateY: number }];
    const half = (text.length * 6.9 + 16) / 2;
    return { isNumber: false, text, box: { left: x + translateX - half, right: x + translateX + half, top: y + translateY - 12, bottom: y + translateY + 12 } };
  });
}
const covers = (a: Drawn, b: Drawn) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.1;

test.each(cases.flatMap(([name, props]) => sizes.map((layout) => ({ name, props, layout }))))(
  '$name: nothing covers a label at $layout.width x $layout.height',
  async ({ props, layout }) => {
    await open({ ...props, isBig: layout === BIG }, layout);
    const all = drawn(layout.width);
    const labels = all.filter(({ isNumber }) => !isNumber);

    expect(labels.length).toBeGreaterThan(0);
    expect(labels.filter((label) => all.some((other) => other !== label && covers(label.box, other.box))).map(({ text }) => text)).toEqual([]);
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

test('leaves the map where the user moved it, until the choice or the size changes', async () => {
  const { update } = await open();
  await zoomTo(0.05);
  await update({ people: [...people], outings: [...outings] });
  expect(animateToRegion).not.toHaveBeenCalled();

  await update({ chosenId: idOf(1) });
  expect(animateToRegion).toHaveBeenCalledTimes(1);

  await resize(BIG);
  expect(animateToRegion).toHaveBeenCalledTimes(2);
});

test('jumps instead of gliding with Reduce Motion on', async () => {
  const { update } = await open();
  await update({ chosenId: idOf(1) });
  expect(animateToRegion.mock.lastCall?.[1]).toBeGreaterThan(0);

  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
  await update({ chosenId: idOf(2) });
  expect(animateToRegion.mock.lastCall?.[1]).toBe(0);
});

test('every pin has its own layer, so the order never changes by itself', async () => {
  await open({}, BIG);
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

test("keeps the back swipe free, and Apple's logo and legal link above the home indicator", async () => {
  await open();
  const edge = StyleSheet.flatten(screen.getByTestId('back-swipe-edge').props.style);

  expect(edge).toMatchObject({ position: 'absolute', left: 0, top: 0, bottom: 0, width: 24 });
  expect(mapProps().appleLogoInsets?.bottom).toBeGreaterThanOrEqual(HOME_INDICATOR);
  expect(mapProps().legalLabelInsets?.bottom).toBeGreaterThanOrEqual(HOME_INDICATOR);
});

test.each([
  [1, true],
  [1.3, false],
  [2, false],
])('at %s times text size, the credit is over the map: %s', async (fontScale, isOver) => {
  await setTextSize(fontScale);
  await open();

  expect(within(screen.getByTestId('outing-map-space')).queryByRole('link') !== null).toBe(isOver);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});
