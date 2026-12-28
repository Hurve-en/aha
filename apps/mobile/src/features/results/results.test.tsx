import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SuggestOutingsResponse } from '@aha/api';
import { fireEvent, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { act, renderRouter, screen, testRouter, waitFor, within } from 'expo-router/testing-library';
import { ActionSheetIOS, Alert, BackHandler, Dimensions, Linking, ScrollView, Share, StyleSheet } from 'react-native';

import { suggestOutings, type ApiResult, type ApiFailure } from '../../api';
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
import { size } from '../../theme';

jest.mock('../../api', () => ({
  ...jest.requireActual<typeof import('../../api')>('../../api'),
  suggestOutings: jest.fn(),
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
const rows = () => screen.queryAllByRole('button', { name: /^\d/ });
const row = (index: number) => {
  const found = rows()[index];
  if (!found) throw new Error(`No row ${index}`);
  return found;
};
const tapRow = async (index: number) => user().press(row(index));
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
  expect(screen.getByText('By car. Daytime in the city often takes twice as long.')).toBeOnTheScreen();
  expect(screen.getByText('Longest trip, without traffic')).toBeOnTheScreen();
  expect(rows()).toHaveLength(5);
  expect(within(row(0)).getByText('Sample Grill')).toBeOnTheScreen();
  expect(within(row(4)).getByText('Hill View')).toBeOnTheScreen();
  expect(screen.getAllByText('Fairest')).toHaveLength(1);
  expect(within(row(0)).getByText('Fairest')).toBeOnTheScreen();
  expect(screen.queryByText(/that fits\./)).toBeNull();
});

test('never sorts the answer again', async () => {
  answerWith({ ...fivePlaces, outings: [...fivePlaces.outings].reverse() });
  await openResults(placePlan);

  expect(within(row(0)).getByText('Hill View')).toBeOnTheScreen();
  expect(within(row(4)).getByText('Sample Grill')).toBeOnTheScreen();
});

test('a place shows its time, whose it is, the difference, the price and the area', async () => {
  answerWith(fivePlaces);
  await openResults(placePlan);

  const second = within(row(1));
  expect(second.getByText('41 min')).toBeOnTheScreen();
  expect(second.getByText("Ana's trip")).toBeOnTheScreen();
  expect(second.getByText('+6 min')).toBeOnTheScreen();
  expect(second.getByText('Up to ₱460')).toBeOnTheScreen();
  expect(second.getByText(/Sample City/)).toBeOnTheScreen();
  expect(within(row(3)).getByText('Much farther')).toBeOnTheScreen();
  expect(within(row(4)).getByText('Price unknown')).toBeOnTheScreen();
});

test('an outing shows every stop in order, and its price for all of them', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  expect(screen.getByText('3 stops · 4 people')).toBeOnTheScreen();
  expect(screen.getByText('Longest travel, without traffic')).toBeOnTheScreen();
  const first = within(row(0));
  expect(first.getAllByText(/^Sample/).map(({ props }) => props.children)).toEqual([
    'Sample Mall',
    'Sample Cafe',
    'Sample Bowl (Inside the Very Long Sample Mall Name)',
  ]);
  expect(first.getByText('49 min')).toBeOnTheScreen();
  expect(first.getByText("Ben's travel")).toBeOnTheScreen();
  expect(first.getByText('Up to ₱360 each in total')).toBeOnTheScreen();
  expect(within(row(1)).getByText('Up to ₱300 + 1 price unknown')).toBeOnTheScreen();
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

  expect(within(row(0)).getByText('Karting · Up to ₱950')).toBeOnTheScreen();
});

test('a long price is never cut to a number of lines', async () => {
  answerWith(ferryBetweenStops);
  await openResults({ ...samplePlan, stops: ['cafe', 'beach'] });

  expect(screen.getByText('Up to ₱1,350 each + ferry fare').props.numberOfLines).toBeUndefined();
});

test('a row that was moved down says why it is lower', async () => {
  answerWith(farFriendOutings);
  await openResults(farFriendPlan);

  expect(title('1 fair place, 2 much farther')).toBeOnTheScreen();
  expect(
    screen.getByText('Fairest means the longest trip is the shortest, unless the group travels far more in total.'),
  ).toBeOnTheScreen();
  const second = within(row(1));
  expect(second.getByText('More in total, ferry')).toBeOnTheScreen();
  expect(second.getByText('avg +2h 01m')).toBeOnTheScreen();
  expect(within(row(0)).getByText('Fairest')).toBeOnTheScreen();
  expect(within(row(0)).getByText('Needs a ferry')).toBeOnTheScreen();
});

test('when all are within 5 minutes, says so once, in the same order, and calls none fairest', async () => {
  answerWith(tiedOutings);
  await openResults({ ...samplePlan, stops: ['beach'] });

  expect(screen.getByText('All about equally fair. Pick the one you like.')).toBeOnTheScreen();
  expect(screen.queryByText(/^Fairest|About the same/)).toBeNull();
  expect(row(0).props.accessibilityLabel).toMatch(/^1\. Tie Beach\./);
  expect(within(row(1)).getByText('Tie Cove')).toBeOnTheScreen();
});

test('10 people fit in one answer', async () => {
  answerWith(tenPeopleOutings);
  await openResults(tenPeoplePlan);

  expect(screen.getByText('Restaurants · 10 people')).toBeOnTheScreen();
  expect(within(row(0)).getByText("Josh's trip")).toBeOnTheScreen();
});

// The evidence

test('a row opens its evidence, and only one is open at a time', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  expect(closeButtons()).toHaveLength(0);

  await tapRow(0);
  await tapRow(2);

  expect(row(2)).toBeExpanded();
  expect(row(0)).toBeCollapsed();
  expect(closeButtons()).toHaveLength(1);
  expect(rows()).toHaveLength(5);
});

test('tapping the row again closes it, and so does the close button', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  await tapRow(1);
  await tapRow(1);
  expect(closeButtons()).toHaveLength(0);

  await tapRow(1);
  await press('Close');
  expect(closeButtons()).toHaveLength(0);
  expect(row(1)).toBeCollapsed();
});

test('many quick taps end on the right row, and search only once', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  for (const index of [0, 1, 1, 2, 0, 4]) await tapRow(index);

  expect(row(4)).toBeExpanded();
  expect(closeButtons()).toHaveLength(1);
  expect(search).toHaveBeenCalledTimes(1);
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

  await tapRow(0);
  expect(screen.getAllByRole('button', { name: /^Directions/ })).toHaveLength(3);
  await press('Directions to Sample Cafe');

  expect(openURL.mock.calls).toEqual([['https://waze.com/ul?ll=10.32%2C123.91&navigate=yes']]);
});

test('cancelling the choice of map app opens nothing', async () => {
  chooseMapApp('Cancel');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  answerWith(fivePlaces);
  await openResults(placePlan);
  await tapRow(0);
  await press('Directions to Sample Grill');

  expect(openURL).not.toHaveBeenCalled();
});

test('a map link that fails says so, and suggests another app', async () => {
  chooseMapApp('Google Maps');
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  answerWith(fivePlaces);
  await openResults(placePlan);
  await tapRow(0);
  await press('Directions to Sample Grill');

  expect(alert.mock.calls).toEqual([["Couldn't open Google Maps", 'Try another map app.']]);
});

test("sends the opened outing to a chat, without anyone's name, area or time", async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue(SHARED);
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await tapRow(1);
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
  await tapRow(0);
  await press('Send to chat');

  expect(alert).not.toHaveBeenCalled();
  expect(row(0)).toBeExpanded();
});

test('a share that fails says so', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(new Error('No sheet'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  answerWith(fivePlaces);
  await openResults(placePlan);
  await tapRow(0);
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
  await tapRow(0);

  expect(screen.getAllByText(note)).toHaveLength(1);
  expect(screen.getByText(note).props.numberOfLines).toBeUndefined();
});

test('the list scrolls just enough to show the evidence that opened', async () => {
  const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
  const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 390, height } } });
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await fireEvent(screen.getByTestId('results-list'), 'layout', layout(0, 400));

  await tapRow(3);
  await fireEvent(screen.getByTestId('open-row'), 'layout', layout(324, 308));
  await fireEvent(screen.getByTestId('evidence'), 'layout', layout(108, 200));

  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ y: 232, animated: true });

  // Another row must not scroll to where the last one was.
  await tapRow(0);
  await fireEvent(screen.getByTestId('evidence'), 'layout', layout(108, 200));
  expect(scrollTo).toHaveBeenCalledTimes(1);
});

test('row 3 opens the evidence and the map of outing 3, with the right people', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await tapRow(2);

  const evidence = within(screen.getByTestId('evidence'));
  expect(evidence.getByText('About 14 min longer than outing 1')).toBeOnTheScreen();
  expect(evidence.getAllByText(/^(North Mall|Tea Room|Test Karts)$/).map(({ props }) => props.children)).toEqual([
    'North Mall',
    'Tea Room',
    'Test Karts',
  ]);
  expect(evidence.getByLabelText(/^Carlo.*46 minutes/)).toBeOnTheScreen();

  await fireEvent(screen.getByTestId('outing-map-space'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 248 } } });
  const hidden = { includeHiddenElements: true };
  const spots = screen.getAllByTestId('pin', hidden).map(({ props }) => props.coordinate);
  for (const { lat, lon } of fiveOutings.outings[2]?.stops ?? []) {
    expect(spots).toContainEqual({ latitude: lat, longitude: lon });
  }
  const longest = screen.getAllByTestId('pin', hidden).find((pin) => within(pin).queryByText('1h 03m', hidden));
  if (!longest) throw new Error('No pin has the longest time');
  expect(within(longest).getByText('Ana', hidden)).toBeTruthy();
});

// The map

test('the map stays under the list, at least as tall as the design says', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  const mapHeight = () => StyleSheet.flatten(screen.getByTestId('map-space').props.style).minHeight;

  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
  expect(mapHeight()).toBe(size.resultsMap);

  await resize({ width: 360, height: 640 });
  expect(mapHeight()).toBe(size.resultsMapCompact);
});

test('the bigger map covers the list, and the same button brings the list back', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  await press('Show a bigger map');
  expect(rows()).toHaveLength(0);

  await press('Back to the list');
  expect(rows()).toHaveLength(5);
  expect(search).toHaveBeenCalledTimes(1);
});

test('the bigger map keeps the chosen row on top, and tapping it shows its times again', async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await tapRow(1);
  await press('Show a bigger map');

  expect(rows()).toHaveLength(1);
  expect(within(row(0)).getByText('Test Mall')).toBeOnTheScreen();
  expect(row(0)).toBeCollapsed();
  expect(closeButtons()).toHaveLength(0);

  await tapRow(0);
  expect(rows()).toHaveLength(5);
  expect(row(1)).toBeExpanded();
});

test("the header's Back closes the bigger map first, and keeps the chosen row", async () => {
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await tapRow(3);
  await press('Show a bigger map');

  await press('Back');
  expect(rows()).toHaveLength(5);
  expect(row(3)).toBeExpanded();

  await press('Back');
  expect(screen.getByText(/^Choose:/)).toBeOnTheScreen();
});

test("Android's back button closes the bigger map, and is left alone otherwise", async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  answerWith(fiveOutings);
  await openResults(threeStopPlan);
  await tapRow(3);
  listen.mockClear();
  await press('Show a bigger map');
  expect(listen).toHaveBeenCalledTimes(1);

  let isHandled: boolean | undefined;
  await act(async () => {
    isHandled = listen.mock.calls[0]?.[1]({ type: 'hardwareBackPress', timeStamp: 0 });
  });

  expect(isHandled).toBe(true);
  expect(row(3)).toBeExpanded();
  expect(listen).toHaveBeenCalledTimes(1);
});

test('the back swipe is off only while the bigger map is open', async () => {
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
});

test('with large text a button opens the map, names are never cut, and the credit still shows', async () => {
  await resize({ fontScale: 1.6 });
  answerWith(fiveOutings);
  await openResults(threeStopPlan);

  expect(screen.queryByRole('button', { name: 'Show a bigger map' })).toBeNull();
  expect(screen.getAllByRole('link', { name: /© OpenStreetMap contributors/ })).toHaveLength(1);
  expect(screen.getByText('Sample Bowl (Inside the Very Long Sample Mall Name)').props.numberOfLines).toBeUndefined();

  await press('Show the map');
  expect(rows()).toHaveLength(0);
  expect(screen.getAllByRole('link', { name: /© OpenStreetMap contributors/ })).toHaveLength(1);

  await press('Back to the list');
  expect(rows()).toHaveLength(5);
});

// Fewer than 5

test('with 2 outings shows exactly 2, why there are no more, and how many places were left out', async () => {
  answerWith(twoOutings);
  await openResults(twoStopPlan);

  expect(title('2 fair outings')).toBeOnTheScreen();
  expect(screen.getByText('Malls, then Cafes, up to ₱500 each · 4 people')).toBeOnTheScreen();
  expect(rows()).toHaveLength(2);
  expect(screen.getByText("That's every starting place that fits, each with its quickest outing.")).toBeOnTheScreen();
  expect(screen.getByText('6 places left out, price unknown')).toBeOnTheScreen();

  const link = screen.getAllByRole('button', { name: 'Change filters' }).at(-1);
  expect(StyleSheet.flatten(link?.props.style).minHeight).toBeGreaterThanOrEqual(size.minTouch);
  await press('Change filters', 1);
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

  expect(title('No outing fits')).toBeOnTheScreen();
  expect(title('No outing for ₱119 or less each')).toBeOnTheScreen();
  expect(screen.getByText(/^The cheapest one we know with these stops is up to ₱120 each in total\./)).toBeOnTheScreen();
  expect(rows()).toHaveLength(0);

  answerWith(fiveOutings);
  await press('Allow up to ₱120 each');

  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls[1]?.[0]).toMatchObject({ p_categories: ['mall', 'cafe', 'games'], p_budget_pesos: 120 });
  expect(rows()).toHaveLength(5);
});

test('price too low: the price can be removed', async () => {
  answerWith(priceTooLow);
  await openResults(lowPricePlan);

  answerWith(fiveOutings);
  await press('Remove the price');

  expect(search.mock.calls[1]?.[0]).toMatchObject({ p_budget_pesos: null });
  expect(rows()).toHaveLength(5);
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
  expect(rows()).toHaveLength(5);
});

test('no places for a stop: only the stops can change, and the stop is not dropped', async () => {
  answerWith(noMatch);
  await openResults({ ...samplePlan, stops: ['cafe', 'beach'], priceText: '300' });

  expect(title('No places for Beaches')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Remove the price' })).toBeNull();
  await press('Change stops');
  expect(screen.getByText(/^Choose:.*cafe > beach; 300$/)).toBeOnTheScreen();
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
  expect(rows()).toHaveLength(0);
  expect(screen.queryByText(/^\d$/, { includeHiddenElements: true })).toBeNull();

  await act(async () => finish({ ok: true, data: answer }));
  await waitFor(() => expect(rows()).toHaveLength(5));
});

test.each(failures)('after a failure ($kind $code), trying again finds outings with the same plan', async (error) => {
  failWith(error);
  await openResults(twoStopPlan);
  expect(rows()).toHaveLength(0);

  answerWith(twoOutings);
  await press('Try again');

  expect(rows()).toHaveLength(2);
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
  ['invalid_budget', 'Change filters', /^Choose:/],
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
