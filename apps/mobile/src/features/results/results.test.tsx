import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SuggestOutingsResponse } from '@aha/api';
import { fireEvent, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { act, renderRouter, screen, testRouter, waitFor, within } from 'expo-router/testing-library';
import { AccessibilityInfo, ActionSheetIOS, Alert, Animated, BackHandler, Dimensions, Linking, Settings, Share, StyleSheet } from 'react-native';

import { loadRouteLines, suggestOutings, type ApiResult, type ApiFailure } from '../../api';
import ResultsRoute from '../../app/results';
import { Text } from '../../components';
import {
  farFriendOutings,
  farFriendPlan,
  ferryBetweenStops,
  fiveOutings,
  fivePlaces,
  noKnownPrice,
  noMatch,
  oneOuting,
  failures,
  priceTooLow,
  samplePlan,
  tenPeopleOutings,
  tenPeoplePlan,
  tiedOutings,
  twoOutings,
} from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { ORGANIZER_ID, usePlan, type PlanState } from '../../plan';
import { color, motion, size } from '../../theme';
import { MAP_APP } from '../evidence/directions';

jest.mock('../../api', () => ({
  ...jest.requireActual<typeof import('../../api')>('../../api'),
  suggestOutings: jest.fn(),
  loadRouteLines: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
}));

const search = jest.mocked(suggestOutings);
const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };

const placePlan: PlanState = { ...samplePlan, stops: ['restaurant'] };
const twoStopPlan: PlanState = { ...samplePlan, stops: ['mall', 'cafe'], priceText: '500' };
const threeStopPlan: PlanState = { ...samplePlan, stops: ['mall', 'cafe', 'games'] };
const lowPricePlan: PlanState = { ...threeStopPlan, priceText: '119' };

/** Like the real call, only accepts an answer for the areas and stops that were asked for. */
const answerWith = (data: SuggestOutingsResponse) =>
  search.mockImplementation(async ({ p_area_ids, p_categories }) => {
    expect(data.origins.map(({ area_id }) => area_id)).toEqual(p_area_ids);
    for (const { stops } of data.outings) expect(stops.map(({ category }) => category)).toEqual(p_categories);
    return { ok: true, data };
  });
const failWith = (error: ApiFailure) => search.mockResolvedValueOnce({ ok: false, error });
const resize = (change: Partial<typeof IPHONE>) =>
  act(async () => Dimensions.set({ window: { ...IPHONE, ...change }, screen: { ...IPHONE, ...change } }));

beforeEach(async () => {
  jest.clearAllMocks(); // the preset's own mocks, such as Linking, keep their calls between tests
  search.mockReset();
  Settings.set({ [MAP_APP]: undefined });
  await resize({});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Stands in for the screens of other tasks, and shows what the plan still holds. */
function PlanSummary({ title }: { title: string }) {
  const { travellers, stops, priceText } = usePlan();
  return (
    <Text>
      {title}: {travellers.map(({ name, area }) => `${name} ${area?.id}`).join(', ')}; {stops.join(' > ')}; {priceText || 'any price'}
    </Text>
  );
}

const summaries = {
  group: () => <PlanSummary title="Group" />,
  choose: () => <PlanSummary title="Choose" />,
  results: ResultsRoute,
  save: () => <PlanSummary title="Save" />,
};

async function openResults(plan: PlanState) {
  await renderRouter(summaries, {
    initialUrl: '/results',
    wrapper: ({ children }) => <TestProviders initialPlan={plan}>{children}</TestProviders>,
  });
}

const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const press = async (name: string | RegExp, index = 0) => {
  const button = screen.getAllByRole('button', { name })[index];
  if (!button) throw new Error(`No button ${name}`);
  await user().press(button);
};
const cards = () => screen.queryAllByRole('button', { name: /^\d/ });
const card = (index: number) => {
  const found = cards()[index];
  if (!found) throw new Error(`No card ${index}`);
  return found;
};
const openCard = async (index: number) => user().press(card(index));
const growingCard = () => screen.queryByTestId('growing-card', { includeHiddenElements: true });
const closeButtons = () => screen.queryAllByRole('button', { name: 'Close' });
const title = (name: string) => screen.getByRole('header', { name });

// The list

test('searches with area ids, the stops in order and the price, never a name', async () => {
  answerWith(twoOutings);
  await openResults(twoStopPlan);

  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith({
    p_area_ids: ['sample-city-mango', 'coconut', 'guava', 'sample-city-papaya'],
    p_categories: ['mall', 'cafe'],
    p_budget_pesos: 500,
  });
});

test('lists 5 places in the order of the answer, honest about traffic without a tap', async () => {
  answerWith(fivePlaces);
  await openResults(placePlan);

  expect(title('3 fair places, 2 much farther')).toBeOnTheScreen();
  expect(screen.getByText('Restaurants · 4 people')).toBeOnTheScreen();
  expect(screen.getByText('Fairest means the longest trip is the shortest.')).toBeOnTheScreen();
  expect(screen.getByText('By car, without traffic. Daytime in the city often takes twice as long.')).toBeOnTheScreen();
  expect(cards()).toHaveLength(5);
  expect(within(card(0)).getByText('Sample Grill')).toBeOnTheScreen();
  expect(within(card(4)).getByText('Hill View')).toBeOnTheScreen();
  expect(screen.getAllByText('Fairest')).toHaveLength(1);
  expect(within(card(0)).getByText('Fairest')).toBeOnTheScreen();
  expect(screen.queryByText(/that fits\./)).toBeNull();
});

test('never sorts the answer again', async () => {
  answerWith({ ...fivePlaces, outings: [...fivePlaces.outings].reverse() });
  await openResults(placePlan);

  expect(within(card(0)).getByText('Hill View')).toBeOnTheScreen();
  expect(within(card(4)).getByText('Sample Grill')).toBeOnTheScreen();
});

test('a place shows its time, the difference, the price and the area, and VoiceOver hears whose time it is', async () => {
  answerWith(fivePlaces);
  await openResults(placePlan);

  const second = { ...within(card(1)), props: card(1).props };
  expect(second.getByText('41 min')).toBeOnTheScreen();
  expect(second.getByText('+6 min')).toBeOnTheScreen();
  expect(second.getByText('Up to ₱460 · Sample City')).toBeOnTheScreen();
  expect(second.props.accessibilityLabel).toMatch(/41 minutes, Ana\. 6 minutes longer than place 1\./);
  expect(within(card(3)).getByText('Much farther')).toBeOnTheScreen();
  expect(within(card(4)).getByText('Price unknown · Guava')).toBeOnTheScreen();
});

test('an outing shows every stop in order, and its price for all of them', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  expect(screen.getByText('3 stops · 4 people')).toBeOnTheScreen();
  expect(screen.getByText(/without traffic/)).toBeOnTheScreen();
  const first = within(card(0));
  expect(first.getAllByText(/^Sample/).map(({ props }) => props.children)).toEqual([
    'Sample Mall',
    'Sample Cafe',
    'Sample Bowl (Inside the Very Long Sample Mall Name)',
  ]);
  expect(first.getByText('49 min')).toBeOnTheScreen();
  expect(first.getByText("Ben's travel")).toBeOnTheScreen();
  expect(first.getByText('Up to ₱360 each in total')).toBeOnTheScreen();
  expect(within(card(1)).getByText('Up to ₱300 + 1 price unknown')).toBeOnTheScreen();
});

test('says what the price and the times leave out', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  expect(screen.getByText("Fares and ferries aren't in the price. The trip home isn't counted.")).toBeOnTheScreen();
});

test('with one stop there is no trip home to mention', async () => {
  answerWith(fivePlaces);
  await openResults(placePlan);

  expect(screen.getByText("Fares and ferries aren't in the price.")).toBeOnTheScreen();
});

test('Games and activities say which kind each place is', async () => {
  const karting = fiveOutings.outings[2]?.stops[2];
  const [place] = fivePlaces.outings;
  if (!karting || !place) throw new Error('The sample outings are missing');
  answerWith({ ...fivePlaces, outings: [{ ...place, stops: [{ ...karting, from_previous_stop: null }] }] });
  await openResults({ ...samplePlan, stops: ['games'] });

  expect(within(card(0)).getByText(/^Karting · Up to ₱950 · /)).toBeOnTheScreen();
});

test('a long price is never cut to a number of lines', async () => {
  answerWith(ferryBetweenStops);
  await openResults({ ...samplePlan, stops: ['cafe', 'beach'] });

  expect(screen.getByText('Up to ₱1,350 each + ferry fare').props.numberOfLines).toBeUndefined();
});

test('a card that was moved down says why it is lower', async () => {
  answerWith(farFriendOutings);
  await openResults(farFriendPlan);

  expect(title('1 fair place, 2 much farther')).toBeOnTheScreen();
  expect(
    screen.getByText('Fairest means the longest trip is the shortest, unless the group travels far more in total.'),
  ).toBeOnTheScreen();
  const second = within(card(1));
  expect(second.getByText('More in total, ferry')).toBeOnTheScreen();
  expect(second.getByText('avg +2h 01m')).toBeOnTheScreen();
  expect(within(card(0)).getByText('Fairest')).toBeOnTheScreen();
  expect(within(card(0)).getByText('Needs a ferry')).toBeOnTheScreen();
});

test('when all are within 5 minutes, says so once, in the same order, and calls none fairest', async () => {
  answerWith(tiedOutings);
  await openResults({ ...samplePlan, stops: ['beach'] });

  expect(screen.getByText('All about equally fair. Pick the one you like.')).toBeOnTheScreen();
  expect(screen.queryByText(/^Fairest|About the same/)).toBeNull();
  expect(card(0).props.accessibilityLabel).toMatch(/^1\. Tie Beach\./);
  expect(within(card(1)).getByText('Tie Cove')).toBeOnTheScreen();
});

test('10 people fit in one answer', async () => {
  answerWith(tenPeopleOutings);
  await openResults(tenPeoplePlan);

  expect(screen.getByText('Restaurants · 10 people')).toBeOnTheScreen();
  expect(within(card(0)).getByText("Josh's trip")).toBeOnTheScreen();
  expect(within(card(0)).queryByText(/^Josh \d/)).toBeNull();
});

test("the fairest card shows everyone's time, shortest first", async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  const times = within(card(0)).getAllByText(/^(You|Ana|Ben|Carlo) \d/);
  expect(times.map(({ props }) => props.children.join(''))).toEqual(['You 28', 'Carlo 33', 'Ana 45', 'Ben 49']);
  expect(within(card(1)).queryByText(/^Ana \d/)).toBeNull();
});

// The opened outing

test('a card opens its own outing over the list, and Close brings VoiceOver back to that card', async () => {
  const focus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  expect(closeButtons()).toHaveLength(0);
  expect(focus).not.toHaveBeenCalled();

  await openCard(2);
  expect(cards()).toHaveLength(0);
  expect(screen.getByText('Outing 3')).toBeOnTheScreen();
  expect(screen.getByText('About 14 min longer than outing 1')).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Carlo.*46 minutes/)).toBeOnTheScreen();
  expect(focus).toHaveBeenCalledTimes(1);

  await press('Close');
  expect(closeButtons()).toHaveLength(0);
  expect(cards()).toHaveLength(5);
  expect(focus).toHaveBeenCalledTimes(2);
  expect(search).toHaveBeenCalledTimes(1);
});

test('a card grows into its outing in its own colour, and the list can be used while it shrinks back', async () => {
  const { default: view } = jest.requireActual<{ default: { measureInWindow: unknown } }>('@react-native/jest-preset/jest/MockNativeMethods');
  const measure = jest.mocked(view.measureInWindow as (found: (...place: number[]) => void) => void);
  measure.mockImplementation((found) => found(12, 300, 366, 160));
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  await openCard(1);
  expect(StyleSheet.flatten(growingCard()?.props.style)).toMatchObject({ backgroundColor: color.mall });
  expect(closeButtons()).toHaveLength(1);

  await press('Close');
  expect(closeButtons()).toHaveLength(0);
  await openCard(2);
  expect(closeButtons()).toHaveLength(1);

  await press('Close');
  await waitFor(() => expect(growingCard()).toBeNull());
  measure.mockReset();
});

test('with Reduce Motion a card opens without growing', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  await openCard(0);

  expect(closeButtons()).toHaveLength(1);
  expect(growingCard()).toBeNull();
});

test('the bars of an outing slide out only the first time it is opened', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  const timing = jest.spyOn(Animated, 'timing');
  /** Everything else that opens is a fade. */
  const slidesOnOpening = async (index: number) => {
    timing.mockClear();
    await openCard(index);
    const slides = timing.mock.calls.filter(([, { duration = 0 }]) => duration > motion.fade).length;
    await press('Close');
    return slides;
  };

  expect(await slidesOnOpening(0)).toBe(samplePlan.travellers.length);
  expect(await slidesOnOpening(0)).toBe(0);
  expect(await slidesOnOpening(1)).toBe(samplePlan.travellers.length);
});

test.each([
  ['the fairest', fiveOutings, threeStopPlan, 0, '1 Fairest'],
  ['a place', fivePlaces, placePlan, 3, 'Place 4'],
  ['one of several equally fair', twoOutings, twoStopPlan, 0, 'Outing 1'],
])('the opened outing says which one it is: %s', async (_case, answer, plan, index, tag) => {
  answerWith(answer);
  await openResults(plan);
  await openCard(index);

  expect(screen.getByText(tag)).toBeOnTheScreen();
});

/** Moves one finger across the opened outing, as the phone reports it. */
async function swipe(from: number, to: number) {
  const overlay = screen.container.queryAll(({ props }) => 'onMoveShouldSetResponderCapture' in props && props.accessibilityViewIsModal).at(-1);
  if (!overlay) throw new Error('Nothing to swipe');
  const at = (previous: number, x: number, time: number) => ({
    nativeEvent: { touches: [{}] },
    touchHistory: {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: time,
      touchBank: [
        {
          touchActive: true,
          startPageX: from, startPageY: 300, startTimeStamp: 1,
          previousPageX: previous, previousPageY: 300, previousTimeStamp: time - 10,
          currentPageX: x, currentPageY: 300, currentTimeStamp: time,
        },
      ],
    },
  });
  const { onStartShouldSetResponderCapture, onMoveShouldSetResponderCapture, onResponderGrant, onResponderMove, onResponderRelease } = overlay.props;
  await act(async () => {
    onStartShouldSetResponderCapture(at(from, from, 1));
    const started = at(from, from + 15, 20);
    if (!onMoveShouldSetResponderCapture(started)) return;
    onResponderGrant(started);
    onResponderMove(at(from + 15, to, 40));
    onResponderRelease(at(to, to, 60));
  });
}

test('a swipe from the left edge closes the opened outing, and any other swipe does not', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await openCard(1);

  await swipe(120, 300);
  await swipe(8, 40);
  expect(closeButtons()).toHaveLength(1);

  await swipe(8, 200);
  expect(closeButtons()).toHaveLength(0);
  expect(cards()).toHaveLength(5);
});

// Leaving the app with a plan

/** Answers the question about the map app, like a tap in the native sheet. */
const chooseMapApp = (answer: string) =>
  jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(({ options }, onChoose) => {
    expect(options).toContain(answer);
    onChoose(options.indexOf(answer));
  });
const SHARED = { action: Share.sharedAction, activityType: undefined };

test('each stop of the opened outing has directions to that stop, in the map app that was chosen', async () => {
  chooseMapApp('Waze');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  expect(screen.queryByRole('button', { name: /^Directions/ })).toBeNull();

  await openCard(0);
  expect(screen.getAllByRole('button', { name: /^Directions/ })).toHaveLength(3);
  await press('Directions to Sample Cafe');

  expect(openURL.mock.calls).toEqual([['https://waze.com/ul?ll=10.32%2C123.91&navigate=yes']]);
});

test('cancelling the choice of map app opens nothing', async () => {
  chooseMapApp('Cancel');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  answerWith(fivePlaces);
  await openResults(placePlan);
  await openCard(0);
  await press('Directions to Sample Grill');

  expect(openURL).not.toHaveBeenCalled();
});

test("sends the opened outing to a chat, without anyone's name, area or time", async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue(SHARED);
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await openCard(1);
  await press('Send to chat');

  expect(share).toHaveBeenCalledTimes(1);
  const [content] = share.mock.calls[0] ?? [];
  expect(Object.keys(content ?? {})).toEqual(['message']);
  const text = decodeURIComponent(content?.message ?? '');
  expect(text).toContain('1. Test Mall');
  for (const { name, area } of samplePlan.travellers) {
    expect(text).not.toMatch(new RegExp(`\\b${name}\\b`, 'i'));
    expect(text).not.toContain(area?.name);
  }
  expect(text).not.toMatch(/\d ?(min|h|m)\b/);
});

test('a cancelled share changes nothing and shows no error', async () => {
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  answerWith(fivePlaces);
  await openResults(placePlan);
  await openCard(0);
  await press('Send to chat');

  expect(alert).not.toHaveBeenCalled();
  expect(closeButtons()).toHaveLength(1);
});

test('a share that fails says so', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(new Error('No sheet'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  answerWith(fivePlaces);
  await openResults(placePlan);
  await openCard(0);
  await press('Send to chat');

  expect(alert.mock.calls).toEqual([["Couldn't open the share sheet", 'Try again.']]);
});

test('the opened outing shows what we know about the price of a stop, uncut, and nothing for the others', async () => {
  const note = 'Ramen bowls ₱360-₱440, plus 10% service charge on food. Menu is from April 2025.';
  answerWith({
    ...twoOutings,
    outings: twoOutings.outings.map((outing) => ({
      ...outing,
      stops: outing.stops.map((stop) => (stop.category === 'cafe' ? { ...stop, price_note: note } : stop)),
    })),
  });
  await openResults(twoStopPlan);
  expect(screen.queryByText(note)).toBeNull();
  await openCard(0);

  expect(screen.getAllByText(note)).toHaveLength(1);
  expect(screen.getByText(note).props.numberOfLines).toBeUndefined();
});

// The map

const layOut = (width: number, height: number) =>
  fireEvent(screen.getByTestId('outing-map-space'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } });
const HIDDEN = { includeHiddenElements: true };

test('the map keeps its height, and is lower on a small phone', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  const mapHeight = () => StyleSheet.flatten(screen.getByTestId('map-space').props.style).height;

  await layOut(390, size.resultsMap);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
  expect(mapHeight()).toBe(size.resultsMap);

  await resize({ width: 360, height: 640 });
  expect(mapHeight()).toBe(size.resultsMapCompact);
});

test.each(['Back to the list', 'Back'])('the bigger map covers the list, and "%s" only closes the map', async (back) => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  await press('Show a bigger map');
  expect(cards()).toHaveLength(0);

  await press(back);
  expect(cards()).toHaveLength(5);
  expect(search).toHaveBeenCalledTimes(1);
});

test("an opened outing's bigger map shows its stops and everyone's time, then leads back to that outing", async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await openCard(2);
  await press('Show a bigger map');
  expect(closeButtons()).toHaveLength(0);
  await layOut(390, 844);

  expect(screen.getByText('Minutes without traffic')).toBeOnTheScreen();
  const pins = screen.getAllByTestId('pin', HIDDEN);
  const spots = pins.map(({ props }) => props.coordinate);
  for (const { lat, lon } of fiveOutings.outings[2]?.stops ?? []) {
    expect(spots).toContainEqual({ latitude: lat, longitude: lon });
  }
  expect(pins.some((pin) => within(pin).queryByText('Ana 1h 03m', HIDDEN))).toBe(true);

  await press('Back to the outing');
  expect(closeButtons()).toHaveLength(1);
  expect(screen.getByText('Outing 3')).toBeOnTheScreen();
});

test("Android's back button closes the bigger map, then the outing, and is left alone after that", async () => {
  const listeners = new Set<Parameters<typeof BackHandler.addEventListener>[1]>();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  });
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  const others = listeners.size;
  const goBack = () => act(async () => void [...listeners].at(-1)?.({ type: 'hardwareBackPress', timeStamp: 0 }));

  await openCard(3);
  await press('Show a bigger map');
  await goBack();
  expect(closeButtons()).toHaveLength(1);

  await goBack();
  expect(cards()).toHaveLength(5);
  expect(listeners.size).toBe(others);
});

test("the phone's back swipe is off while something covers the list", async () => {
  answerWith(fiveOutings);
  await renderRouter(
    { _layout: () => <Stack />, ...summaries },
    {
      initialUrl: '/choose',
      wrapper: ({ children }) => <TestProviders initialPlan={threeStopPlan}>{children}</TestProviders>,
    },
  );
  await testRouter.push('/results');
  const canSwipe = () => screen.container.queryAll(({ props }) => 'gestureEnabled' in props).at(-1)?.props.gestureEnabled;
  expect(canSwipe()).toBe(true);

  await press('Show a bigger map');
  expect(canSwipe()).toBe(false);
  await press('Back to the list');
  expect(canSwipe()).toBe(true);

  await openCard(0);
  expect(canSwipe()).toBe(false);
  await press('Close');
  expect(canSwipe()).toBe(true);
});

test('with very large text a button opens the map, names are never cut, and the credit still shows', async () => {
  const credits = () => screen.getAllByRole('link', { name: /© OpenStreetMap contributors/ });
  await resize({ fontScale: 1.6 });
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  expect(screen.queryByRole('button', { name: 'Show a bigger map' })).toBeNull();
  expect(credits()).toHaveLength(1);
  expect(screen.getByText(/Sample Bowl \(Inside the Very Long Sample Mall Name\)/).props.numberOfLines).toBeUndefined();

  await press('Show the map');
  expect(cards()).toHaveLength(0);
  expect(credits()).toHaveLength(1);
  await press('Back to the list');

  await openCard(0);
  expect(credits()).toHaveLength(1);
  await press('Show the map');
  await press('Back to the outing');
  expect(closeButtons()).toHaveLength(1);
});

// Fewer than 5

test('with 2 outings shows exactly 2, why there are no more, and how many places were left out', async () => {
  answerWith(twoOutings);
  await openResults(twoStopPlan);

  expect(title('2 fair outings')).toBeOnTheScreen();
  expect(screen.getByText('Malls, then Cafes, up to ₱500 each · 4 people')).toBeOnTheScreen();
  expect(cards()).toHaveLength(2);
  expect(screen.getByText("That's every starting place that fits, each with its quickest outing.")).toBeOnTheScreen();
  expect(screen.getByText('6 places left out, price unknown')).toBeOnTheScreen();

  const link = screen.getByRole('button', { name: 'Change what to do' });
  expect(StyleSheet.flatten(link.props.style).minHeight).toBeGreaterThanOrEqual(size.minTouch);
  await press('Change what to do');
  expect(screen.getByText(/^Choose:.*mall > cafe; 500$/)).toBeOnTheScreen();
});

test('with 1 outing, says there is nothing to compare and calls nothing fairest', async () => {
  answerWith(oneOuting);
  await openResults(twoStopPlan);

  expect(title('1 outing found')).toBeOnTheScreen();
  expect(screen.getByText('Only 1 starting place fits, so we show its quickest outing.')).toBeOnTheScreen();
  expect(screen.getByText("That's every starting place that fits.")).toBeOnTheScreen();
  expect(screen.queryByText('Fairest')).toBeNull();
  expect(screen.queryByText(/left out/)).toBeNull();
});

test('with a few places, says that is every place', async () => {
  answerWith({ ...fivePlaces, outings: fivePlaces.outings.slice(0, 3), left_out_unknown_price: 1 });
  await openResults(placePlan);

  expect(screen.getByText("That's every place that fits.")).toBeOnTheScreen();
  expect(screen.getByText('1 place left out, price unknown')).toBeOnTheScreen();
});

// None

test('price too low: names the cheapest, and one tap allows it', async () => {
  answerWith(priceTooLow);
  await openResults(lowPricePlan);

  expect(title('No outing for ₱119 or less each')).toBeOnTheScreen();
  expect(screen.getByText(/^The cheapest one we know with these stops is up to ₱120 each in total\./)).toBeOnTheScreen();
  expect(cards()).toHaveLength(0);

  answerWith(fiveOutings);
  await press('Allow up to ₱120 each');

  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls[1]?.[0]).toMatchObject({ p_categories: ['mall', 'cafe', 'games'], p_budget_pesos: 120 });
  expect(cards()).toHaveLength(5);
});

test('price too low: the price can be removed', async () => {
  answerWith(priceTooLow);
  await openResults(lowPricePlan);

  answerWith(fiveOutings);
  await press('Remove the price');

  expect(search.mock.calls[1]?.[0]).toMatchObject({ p_budget_pesos: null });
  expect(cards()).toHaveLength(5);
});

test('price too low: changing the stops keeps them and the price', async () => {
  answerWith(priceTooLow);
  await openResults(lowPricePlan);
  await press('Change stops');

  expect(screen.getByText(/^Choose:.*mall > cafe > games; 119$/)).toBeOnTheScreen();
});

test('free only, with one stop, has its own words', async () => {
  answerWith(priceTooLow);
  await openResults({ ...placePlan, priceText: '0' });

  expect(title('No free place')).toBeOnTheScreen();
  expect(screen.getByText(/^The cheapest one we know is up to ₱120\./)).toBeOnTheScreen();
});

test('no known price: names the stop, and removing the price searches again', async () => {
  answerWith(noKnownPrice);
  await openResults(lowPricePlan);

  expect(title('No known prices for Games and activities')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Allow/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Change stops' })).toBeOnTheScreen();

  answerWith(fiveOutings);
  await press('Remove the price');
  expect(cards()).toHaveLength(5);
});

test('no places for a stop: only the stops can change, and the stop is not dropped', async () => {
  answerWith(noMatch);
  await openResults({ ...samplePlan, stops: ['cafe', 'beach'], priceText: '300' });

  expect(title('No places for Beaches')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Remove the price' })).toBeNull();
  await press('Change stops');
  expect(screen.getByText(/^Choose:.*cafe > beach; 300$/)).toBeOnTheScreen();
});

test('anything: names the kind of each place, and never says these are all the places', async () => {
  const kinds = [
    { category: 'cafe', kind: 'cafe' },
    { category: 'games', kind: 'karaoke' },
  ] as const;
  const outings = fivePlaces.outings.slice(0, 2).map((outing, index) => ({
    ...outing,
    stops: outing.stops.map((stop) => ({ ...stop, ...kinds[index] })),
  }));
  search.mockResolvedValue({ ok: true, data: { ...fivePlaces, outings } });
  await openResults({ ...samplePlan, stops: ['anything'], priceText: '700' });

  expect(screen.getByText('Anything, up to ₱700 · 4 people')).toBeOnTheScreen();
  expect(cards().map(({ props }) => props.accessibilityLabel)).toEqual([
    expect.stringContaining('Cafe.'),
    expect.stringContaining('Karaoke.'),
  ]);
  expect(screen.getByText("That's the fairest place of each kind that fits.")).toBeOnTheScreen();
  expect(screen.queryByText(/undefined/)).toBeNull();
});

test('anything: one result is not called the only place', async () => {
  search.mockResolvedValue({ ok: true, data: { ...fivePlaces, outings: fivePlaces.outings.slice(0, 1) } });
  await openResults({ ...samplePlan, stops: ['anything'] });

  expect(title('1 place found')).toBeOnTheScreen();
  expect(screen.getByText("Only 1 kind of place fits, so there's nothing to compare.")).toBeOnTheScreen();
});

test('anything: an empty answer reads as English', async () => {
  search.mockResolvedValue({ ok: true, data: { ...noKnownPrice, blocked_stops: [{ category: 'anything', reason: 'no_known_price' }] } });
  await openResults({ ...samplePlan, stops: ['anything'], priceText: '300' });

  expect(title('No known prices')).toBeOnTheScreen();
  expect(screen.getByText(/Remove it to see places\.$/)).toBeOnTheScreen();
});

test('when one stop has no places and another no prices, only the stop without places is named', async () => {
  answerWith({
    ...noMatch,
    blocked_stops: [{ category: 'games', reason: 'no_known_price' }, ...noMatch.blocked_stops],
  });
  await openResults({ ...samplePlan, stops: ['games', 'beach'], priceText: '300' });

  expect(title('No places for Beaches')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Remove the price' })).toBeNull();
});

// Waiting and failing

test.each([
  ['places', placePlan, fivePlaces],
  ['outings', threeStopPlan, fiveOutings],
])('while loading %s, says what it is doing, with no number or count', async (what, plan, answer) => {
  let finish: (result: ApiResult<SuggestOutingsResponse>) => void = () => {};
  search.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await openResults(plan);

  expect(title(`Finding fair ${what}`)).toBeOnTheScreen();
  expect(screen.getByText('Checking how far everyone travels')).toBeOnTheScreen();
  expect(cards()).toHaveLength(0);
  expect(screen.queryByText(/^\d$/, { includeHiddenElements: true })).toBeNull();

  await act(async () => finish({ ok: true, data: answer }));
  await waitFor(() => expect(cards()).toHaveLength(5));
});

test.each(failures)('after a failure ($kind $code), trying again finds outings with the same plan', async (error) => {
  failWith(error);
  await openResults(twoStopPlan);
  expect(cards()).toHaveLength(0);

  answerWith(twoOutings);
  await press('Try again');

  expect(cards()).toHaveLength(2);
  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls[1]).toEqual(search.mock.calls[0]);
});

test.each([
  ['offline', "You're offline"],
  ['unreachable', "Can't reach AHA"],
  ['timeout', "We couldn't check the places"],
  ['server', "We couldn't check the places"],
] as const)('says what went wrong: %s', async (kind, words) => {
  failWith({ kind });
  await openResults(twoStopPlan);

  expect(title(words)).toBeOnTheScreen();
  expect(screen.getByText(/Everything you entered is kept/)).toBeOnTheScreen();
});

test.each([
  ['unknown_area', "Change who's coming", /^Group:/],
  ['invalid_group_size', "Change who's coming", /^Group:/],
  ['unknown_category', 'Change stops', /^Choose:/],
  ['invalid_stops', 'Change stops', /^Choose:/],
  ['invalid_budget', 'Change what to do', /^Choose:/],
] as const)('a problem with the plan (%s) leads to the screen that fixes it', async (code, button, place) => {
  failWith({ kind: 'invalid_input', code });
  await openResults(twoStopPlan);
  await press(button);

  expect(screen.getByText(place)).toBeOnTheScreen();
});

// Getting here and leaving

test('back leads to the filters with everything kept, even when nothing is behind this screen', async () => {
  answerWith(twoOutings);
  await openResults(twoStopPlan);
  await press('Back');

  expect(
    screen.getByText('Choose: You sample-city-mango, Ana coconut, Ben guava, Carlo sample-city-papaya; mall > cafe; 500'),
  ).toBeOnTheScreen();
});

test('back returns to the filters already open, and a second quick tap goes no further', async () => {
  answerWith(twoOutings);
  await renderRouter(
    { _layout: () => <Stack />, ...summaries },
    {
      initialUrl: '/group',
      wrapper: ({ children }) => <TestProviders initialPlan={twoStopPlan}>{children}</TestProviders>,
    },
  );
  await testRouter.push('/choose');
  await testRouter.push('/results');
  const back = screen.getByRole('button', { name: 'Back' });

  await act(async () => {
    back.props.onClick?.({ stopPropagation() {} });
    back.props.onClick?.({ stopPropagation() {} });
  });

  expect(screen).toHavePathname('/choose');
  await testRouter.back('/group');
});

test.each([
  ['a missing area', { ...placePlan, travellers: [{ id: ORGANIZER_ID, name: 'You', area: null }] }, 'You still need an area.', "Add who's coming", /^Group:/],
  [
    'a blank name',
    { ...placePlan, travellers: samplePlan.travellers.map((person) => (person.id === ORGANIZER_ID ? person : { ...person, name: ' ' })) },
    'Every friend needs a name.',
    "Add who's coming",
    /^Group:/,
  ],
  ['no stops', { ...samplePlan, stops: [] }, 'Pick what you want to do first.', 'Choose what to do', /^Choose:/],
])('%s: says so without searching, and leads to the right screen', async (_what, plan, body, button, place) => {
  await openResults(plan);

  expect(screen.getByText(body)).toBeOnTheScreen();
  expect(search).not.toHaveBeenCalled();
  await press(button);
  expect(screen.getByText(place)).toBeOnTheScreen();
});

// Saving

test('both Save buttons open the save form', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await press('Save');
  expect(screen).toHavePathname('/save');
  await act(async () => router.back());
  await press('Save this plan');
  expect(screen).toHavePathname('/save');
});

// The lines on the map

test('asks for the lines when an outing opens, not while searching, and shows them on both maps', async () => {
  jest.mocked(loadRouteLines).mockImplementation(async ({ p_area_ids, p_place_ids }) => ({
    ok: true,
    data: { to_first_stop: p_area_ids.map(() => [{ kind: 'road', line: '{whEg{rjACAh@wA' }]), between_stops: p_place_ids.slice(1).map(() => null) },
  }));
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await screen.findAllByRole('button', { name: /^1/ });
  expect(loadRouteLines).not.toHaveBeenCalled();

  await openCard(0);
  await layOut(358, size.openedMap);
  expect(screen.queryAllByTestId('line', HIDDEN)).not.toEqual([]);

  await press('Show a bigger map');
  await layOut(390, 844);
  expect(screen.queryAllByTestId('line', HIDDEN)).not.toEqual([]);
  expect(loadRouteLines).toHaveBeenCalledTimes(1);
});
