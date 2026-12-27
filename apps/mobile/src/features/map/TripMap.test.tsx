import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactNode, Ref } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { MapViewProps, Region } from 'react-native-maps';

import { people, tenPeople, threePlaces } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { TripMap, type TripMapProps } from './TripMap';

const mockMoveTo = jest.fn<(region: Region, duration: number) => void>();
type MockMapProps = MapViewProps & { ref: Ref<unknown>; children: ReactNode };
let mockMap: MapViewProps;

jest.mock('react-native-maps', () => {
  const { useImperativeHandle } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: function MockMap({ ref, children, ...props }: MockMapProps) {
      mockMap = props;
      useImperativeHandle(ref, () => ({ animateToRegion: mockMoveTo }));
      return (
        <View testID="map" accessibilityElementsHidden={props.accessibilityElementsHidden}>
          {children}
        </View>
      );
    },
    Marker: ({ children, ...props }: { children: ReactNode }) => (
      <View testID="pin" {...props}>
        {children}
      </View>
    ),
  };
});

const HIDDEN = { includeHiddenElements: true };
const group = people(threePlaces);
const [grill, , noodles] = threePlaces.places;

const mapWith = (props: Partial<TripMapProps> = {}) => (
  <TestProviders>
    <TripMap people={group} places={threePlaces.places} chosenPlaceId={null} coveredBottom={0} {...props} />
  </TestProviders>
);

async function open(props: Partial<TripMapProps> = {}) {
  const view = await render(mapWith(props));
  await fireEvent(screen.getByTestId('map-space'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 425 } } });
  await act(async () => mockMap.onMapReady?.());
  return { update: (next: Partial<TripMapProps>) => view.rerender(mapWith({ ...props, ...next })) };
}

const zoomTo = (longitudeDelta: number) =>
  act(async () => mockMap.onRegionChangeComplete?.({ latitude: 10.3, longitude: 123.9, latitudeDelta: longitudeDelta, longitudeDelta }, {}));

/** What each pin says, and the spot it is on. */
const pins = () =>
  screen.getAllByTestId('pin', HIDDEN).map((pin) => ({
    says: within(pin)
      .getAllByText(/./, HIDDEN)
      .map((text) => text.props.children)
      .join(' '),
    lat: pin.props.coordinate.latitude,
    lon: pin.props.coordinate.longitude,
  }));

beforeEach(() => {
  mockMoveTo.mockClear();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});

test('credits OpenStreetMap, even before the map is ready', async () => {
  await render(mapWith());

  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});

test('shows a pin for each area and each place, without times', async () => {
  await open();

  expect(pins().map(({ says }) => says)).toEqual(['You', 'Ana', 'Ben', 'Carlo', '1', '2', '3']);
});

test("shows each person's own trip time, at their own area, when a place is chosen", async () => {
  const { update } = await open();
  await update({ chosenPlaceId: noodles!.id });

  expect(pins().slice(0, 4)).toEqual([
    { says: 'You 25 min', lat: 10.32, lon: 123.9 },
    { says: 'Ana 47 min', lat: 10.25, lon: 123.84 },
    { says: 'Ben 14 min', lat: 10.38, lon: 123.97 },
    { says: 'Carlo 31 min', lat: 10.3, lon: 123.88 },
  ]);

  await update({ chosenPlaceId: grill!.id });
  expect(pins().slice(0, 4).map(({ says }) => says)).toEqual(['You 15 min', 'Ana 32 min', 'Ben 35 min', 'Carlo 18 min']);

  await update({ chosenPlaceId: null });
  expect(pins().slice(0, 4).map(({ says }) => says)).toEqual(['You', 'Ana', 'Ben', 'Carlo']);
});

test('friends in one area share a pin', async () => {
  await open({ people: people(tenPeople), places: tenPeople.places });

  expect(pins().map(({ says }) => says)).toEqual(['You + Gia + Migs', 'Ana + Dea', '3 people', 'Carlo + Fritz', '1', '2']);
});

test('merges and separates pins as the zoom changes, without moving the map itself', async () => {
  await open();
  await zoomTo(4);
  expect(pins()[0]?.says).toBe('4 people');

  await zoomTo(0.2);
  expect(pins()[0]?.says).toBe('You');
  expect(mockMoveTo).not.toHaveBeenCalled();
});

test('starts with everything in view, then moves for a choice and for the evidence', async () => {
  const { update } = await open();
  expect(mockMap.initialRegion).toBeDefined();
  expect(mockMoveTo).not.toHaveBeenCalled();

  await update({ chosenPlaceId: grill!.id });
  await update({ chosenPlaceId: grill!.id, coveredBottom: 158 });

  expect(mockMoveTo).toHaveBeenCalledTimes(2);
  const [chosen, aboveEvidence] = mockMoveTo.mock.calls.map(([region]) => region);
  expect(aboveEvidence!.latitude).toBeLessThan(chosen!.latitude);
  expect(aboveEvidence!.longitudeDelta).toBeGreaterThan(chosen!.longitudeDelta);
});

test('leaves the map where the user moved it, until another place is chosen', async () => {
  const { update } = await open({ chosenPlaceId: grill!.id });
  await zoomTo(0.05);
  await update({ people: [...group], places: [...threePlaces.places] });
  expect(mockMoveTo).not.toHaveBeenCalled();

  await update({ chosenPlaceId: noodles!.id });
  expect(mockMoveTo).toHaveBeenCalledTimes(1);
});

test('jumps instead of gliding with Reduce Motion on', async () => {
  const { update } = await open();
  await update({ chosenPlaceId: noodles!.id });
  expect(mockMoveTo.mock.lastCall?.[1]).toBeGreaterThan(0);

  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
  await update({ chosenPlaceId: grill!.id });
  expect(mockMoveTo.mock.lastCall?.[1]).toBe(0);
});

test("keeps Apple's logo and legal link above the evidence", async () => {
  await open({ chosenPlaceId: grill!.id, coveredBottom: 158 });

  expect(mockMap.appleLogoInsets?.bottom).toBeGreaterThanOrEqual(158);
  expect(mockMap.legalLabelInsets?.bottom).toBeGreaterThanOrEqual(158);
});

test('hides the pins from VoiceOver, and never asks where the user is', async () => {
  await open();

  expect(screen.queryByText('Ana')).toBeNull();
  expect(mockMap.showsUserLocation).toBeFalsy();
  expect(mockMap.provider).toBeUndefined();
});

test('works for one person', async () => {
  await open({ people: group.slice(0, 1), places: [grill!], chosenPlaceId: grill!.id });

  expect(pins().map(({ says }) => says)).toEqual(['You 15 min', '1']);
});
