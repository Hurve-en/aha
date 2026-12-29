import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Animated, Dimensions, Keyboard } from 'react-native';

import ChooseRoute from '../../app/choose';
import { Text } from '../../components';
import { samplePlan, categories } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { usePlan, type PlanState } from '../../plan';

const mallThenCafe: PlanState = { ...samplePlan, stops: ['mall', 'cafe'], priceText: '1,500' };
const newPlan: PlanState = { ...samplePlan, travellers: [{ id: 'you', name: 'You', area: null }] };
const areaIds = samplePlan.travellers.map(({ area }) => area?.id);

const FIND_PLACES = 'Find fair places';
const FIND_OUTINGS = 'Find fair outings';
const ANY_PRICE_HINT = 'Fares, ferries and shopping not included.';
const PRICE_HINT = 'Fares, ferries and shopping not included. Unknown prices are left out.';
const UNFINISHED_GROUP = 'Someone needs a name or area';

let fetchMock: jest.SpiedFunction<typeof fetch>;

function answer(body: unknown, status = 200) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

function failToConnect(message: string) {
  fetchMock.mockRejectedValue(new Error(message));
}

/** Shows what the results screen would send. */
function ResultsStandIn() {
  return <Text testID="sent">{JSON.stringify(usePlan().outingsRequest)}</Text>;
}

const sent = () => JSON.parse(String(screen.getByTestId('sent').props.children));

const openAt = (initialUrl: string, initialPlan: PlanState) =>
  renderRouter(
    {
      _layout: () => (
        <TestProviders initialPlan={initialPlan}>
          <Stack />
        </TestProviders>
      ),
      group: () => <Text>Group screen</Text>,
      choose: ChooseRoute,
      results: ResultsStandIn,
    },
    { initialUrl },
  );

async function openFromGroup(initialPlan = samplePlan) {
  const app = await openAt('/group', initialPlan);
  await testRouter.push('/choose');
  return app;
}

const stop = (name: RegExp) => screen.getByRole('checkbox', { name });
const button = (name: string) => screen.getByRole('button', { name });
const pick = (name: RegExp) => userEvent.press(stop(name));
/** The list under the tiles shows exactly these stops, in this order. */
const expectOrder = (labels: string[]) =>
  expect(screen.getAllByText(/^\d\. /).map(({ props }) => props.children)).toEqual(labels.map((label, index) => `${index + 1}. ${label}`));
const press = (name: string) => userEvent.press(button(name));
const priceField = () => screen.getByLabelText('Most per person for the whole outing, in pesos, optional');
const choicesLoaded = () => screen.findAllByRole('checkbox');

const setPhone = ({ fontScale }: { fontScale: number }) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });

beforeEach(() => {
  setPhone({ fontScale: 1 });
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  fetchMock = jest.spyOn(globalThis, 'fetch');
  answer(categories);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('offers anything, then the categories the backend returns, malls first, each with a hint', async () => {
  answer([...categories].reverse());
  await openFromGroup();

  const tiles = (await choicesLoaded()).map(({ props }) => [props.accessibilityLabel, props.accessibilityHint]);
  expect(tiles).toEqual([
    ['Anything', 'The fairest place of each kind'],
    ['Malls', 'Shops and food in one building'],
    ['Restaurants', 'From street food to steak'],
    ['Cafes', 'Coffee and something sweet'],
    ['Games and activities', 'Bowling, karting, arcades, karaoke'],
    ['Beaches', 'Some need a ferry'],
    ['Attractions', 'Parks, views and sights'],
  ]);
});

test('leaves out a category the backend does not offer, and one this version does not know', async () => {
  answer([{ category: 'surprise', place_count: 9 }, ...categories.filter(({ category }) => category !== 'cafe')]);
  await openFromGroup();

  expect(await choicesLoaded()).toHaveLength(6);
  expect(screen.queryByRole('checkbox', { name: /Cafes|surprise/ })).toBeNull();
});

test('says why the search is blocked until something is picked', async () => {
  const app = await openFromGroup();
  await choicesLoaded();

  expect(button(FIND_PLACES)).toBeDisabled();
  expect(screen.getByText('Choose what you want to do')).toBeOnTheScreen();
  await press(FIND_PLACES);
  expect(app.getPathname()).toBe('/choose');
});

test('one stop is enough to search, at any price', async () => {
  const app = await openFromGroup();
  await choicesLoaded();

  await pick(/Beaches/);
  await press(FIND_PLACES);

  expect(app.getPathname()).toBe('/results');
  expect(sent()).toEqual({ p_area_ids: areaIds, p_categories: ['beach'], p_budget_pesos: null });
});

test('numbers the stops in the order they are picked, and sends that order', async () => {
  await openFromGroup();
  await choicesLoaded();
  expect(screen.getByText("Pick up to 3, in the order you'll go.")).toBeOnTheScreen();

  await pick(/Cafes/);
  await pick(/Malls/);

  expect(stop(/^Cafes, stop 1 of 2$/)).toBeChecked();
  expect(stop(/^Malls, stop 2 of 2$/)).toBeChecked();
  expect(stop(/Beaches/)).not.toBeChecked();
  expectOrder(['Cafes', 'Malls']);
  await press(FIND_OUTINGS);
  expect(sent()).toMatchObject({ p_categories: ['cafe', 'mall'] });
});

test('anything takes the place of what was picked, and leaves every other tile on', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await openFromGroup({ ...samplePlan, stops: ['mall', 'cafe', 'games'] });
  await choicesLoaded();

  await pick(/Anything/);

  expect(stop(/^Anything$/)).toBeChecked();
  expect(announce).toHaveBeenLastCalledWith('Anything');
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(1);
  expect(stop(/Beaches/)).toBeEnabled();
  expect(screen.getByText("Or pick up to 3, in the order you'll go.")).toBeOnTheScreen();
  await press(FIND_PLACES);
  expect(sent()).toMatchObject({ p_categories: ['anything'] });
});

test('a stop takes the place of anything', async () => {
  await openFromGroup({ ...samplePlan, stops: ['anything'] });
  await choicesLoaded();

  await pick(/Beaches/);

  expect(stop(/^Anything$/)).not.toBeChecked();
  expect(stop(/^Beaches, stop 1 of 1$/)).toBeChecked();
});

test('removing a stop renumbers the rest', async () => {
  await openFromGroup({ ...samplePlan, stops: ['mall', 'cafe', 'games'] });
  await choicesLoaded();

  await pick(/Malls/);

  expect(stop(/Malls/)).not.toBeChecked();
  expect(stop(/^Cafes, stop 1 of 2$/)).toBeChecked();
  expect(stop(/^Games and activities, stop 2 of 2$/)).toBeChecked();
});

test('at 3 stops the others are off and it says 3 is the most, until one is removed', async () => {
  await openFromGroup({ ...samplePlan, stops: ['mall', 'cafe', 'games'] });
  await choicesLoaded();
  expect(screen.getByText("That's 3, the most. Tap one to remove it.")).toBeOnTheScreen();
  expect(stop(/^Beaches$/)).toBeDisabled();
  expect(stop(/Beaches/)).toHaveProp('accessibilityHint', '3 is the most');

  await pick(/Beaches/);
  expect(stop(/Beaches/)).not.toBeChecked();

  await pick(/Cafes/);
  expect(stop(/Beaches/)).toBeEnabled();
});

test('a later stop can be made earlier, and VoiceOver hears the new order', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await openFromGroup({ ...samplePlan, stops: ['mall', 'cafe', 'games'] });
  await choicesLoaded();
  expect(screen.queryByRole('button', { name: /Make .*, Malls/ })).toBeNull();

  await press('Make 2nd, Games and activities');
  expectOrder(['Malls', 'Games and activities', 'Cafes']);
  expect(announce).toHaveBeenLastCalledWith('Malls, then Games and activities, then Cafes');

  await press('Make 1st, Games and activities');
  expectOrder(['Games and activities', 'Malls', 'Cafes']);
});

test('the order is listed only when there is one', async () => {
  await openFromGroup({ ...samplePlan, stops: ['mall'] });
  await choicesLoaded();
  expect(screen.queryByText('1. Malls')).toBeNull();

  await pick(/Cafes/);

  expect(screen.getByText('1. Malls')).toBeOnTheScreen();
  expect(screen.getByText('2. Cafes')).toBeOnTheScreen();
});

test('VoiceOver can make a later stop earlier from its tile, but not the first', async () => {
  await openFromGroup(mallThenCafe);
  await choicesLoaded();
  expect(stop(/Malls/)).not.toHaveProp('accessibilityActions');
  expect(stop(/Cafes/)).toHaveProp('accessibilityActions', [{ name: 'makeEarlier', label: 'Make it 1st' }]);

  await fireEvent(stop(/Cafes/), 'accessibilityAction', { nativeEvent: { actionName: 'makeEarlier' } });

  expectOrder(['Cafes', 'Malls']);
});

test('VoiceOver hears the order after a change, and not when the screen opens', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear();
  await openFromGroup(mallThenCafe);
  await choicesLoaded();
  expect(announce).not.toHaveBeenCalled();

  await pick(/Malls/);
  expect(announce).toHaveBeenLastCalledWith('Cafes');
  await pick(/Cafes/);
  expect(announce).toHaveBeenLastCalledWith('Nothing picked');
});

test('a tap that just misses "Make 1st" still counts for it', async () => {
  await openFromGroup(mallThenCafe);
  await choicesLoaded();
  expect(button('Make 1st, Cafes')).toHaveProp('hitSlop', 8);
});

test('with large text, a stop can still be made earlier', async () => {
  setPhone({ fontScale: 3.1 });
  await openFromGroup(mallThenCafe);
  await choicesLoaded();

  await press('Make 1st, Cafes');

  expectOrder(['Cafes', 'Malls']);
});

test('an empty price means any price', async () => {
  await openFromGroup(mallThenCafe);
  await choicesLoaded();
  expect(priceField()).toHaveDisplayValue('1,500');
  expect(screen.getByText(PRICE_HINT)).toBeOnTheScreen();

  await press('Clear price');

  expect(priceField()).toHaveDisplayValue('');
  expect(screen.getByPlaceholderText('Any price')).toBeOnTheScreen();
  expect(screen.getByText(ANY_PRICE_HINT)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Clear price' })).toBeNull();
  await press(FIND_OUTINGS);
  expect(sent()).toMatchObject({ p_budget_pesos: null });
});

test.each([
  ['1500', '1,500', 1500, PRICE_HINT],
  ['₱1,500', '1,500', 1500, PRICE_HINT],
  ['100', '100', 100, PRICE_HINT],
  ['99', '99', 99, '₱99 is low, so few or none may fit.'],
  ['0', '0', 0, '₱0 shows only free outings.'],
  ['99,999', '99,999', 99_999, PRICE_HINT],
  ['abc', '', null, ANY_PRICE_HINT],
])('pasting "%s" shows "%s" and sends it', async (text, shown, pesos, hint) => {
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();

  await fireEvent.changeText(priceField(), text);

  expect(priceField()).toHaveDisplayValue(shown);
  expect(screen.getByText(hint)).toBeOnTheScreen();
  await press(FIND_PLACES);
  expect(sent()).toMatchObject({ p_budget_pesos: pesos });
});

test('keeps the last price when a higher one than the most is typed, and says so', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();

  await fireEvent.changeText(priceField(), '99999');
  await fireEvent.changeText(priceField(), '99,9999');

  expect(priceField()).toHaveDisplayValue('99,999');
  expect(screen.getByText('₱99,999 is the most you can type.')).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith('₱99,999 is the most you can type.');

  await press('Clear price');
  expect(screen.getByText(ANY_PRICE_HINT)).toBeOnTheScreen();
});

test('says a price is low only after typing stops, so the start of 500 is not called low', async () => {
  const low = (price: string) => `₱${price} is low, so few or none may fit.`;
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();

  await fireEvent(priceField(), 'focus');
  await fireEvent.changeText(priceField(), '50');
  expect(screen.queryByText(low('50'))).toBeNull();
  expect(screen.getByText(PRICE_HINT)).toBeOnTheScreen();

  await fireEvent(priceField(), 'blur');
  expect(screen.getByText(low('50'))).toBeOnTheScreen();
});

test('stops saying what the most is when typing ends', async () => {
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();
  await fireEvent(priceField(), 'focus');
  await fireEvent.changeText(priceField(), '99999');
  await fireEvent.changeText(priceField(), '99,9999');
  expect(screen.getByText('₱99,999 is the most you can type.')).toBeOnTheScreen();

  await fireEvent(priceField(), 'blur');

  expect(screen.queryByText('₱99,999 is the most you can type.')).toBeNull();
  expect(screen.getByText(PRICE_HINT)).toBeOnTheScreen();
  expect(priceField()).toHaveDisplayValue('99,999');
});

test('"Done" shows only while typing, closes the keyboard and drops centavos', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();
  expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();

  await fireEvent(priceField(), 'focus');
  await fireEvent.changeText(priceField(), '350.50');
  expect(priceField()).toHaveDisplayValue('350.50');
  await press('Done');

  expect(dismiss).toHaveBeenCalled();
  expect(priceField()).toHaveDisplayValue('350');
  await fireEvent(priceField(), 'blur');
  expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
});

test('leaving the field drops centavos too, and never sends 35050', async () => {
  await openFromGroup({ ...samplePlan, stops: ['cafe'] });
  await choicesLoaded();

  await fireEvent(priceField(), 'focus');
  await fireEvent.changeText(priceField(), '350.50');
  await fireEvent(priceField(), 'blur');

  expect(priceField()).toHaveDisplayValue('350');
  await press(FIND_PLACES);
  expect(sent()).toMatchObject({ p_budget_pesos: 350 });
});

test('searching closes the number keyboard', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await openFromGroup(mallThenCafe);
  await choicesLoaded();

  await press(FIND_OUTINGS);

  expect(dismiss).toHaveBeenCalled();
});

test('tapping the search twice opens the results once', async () => {
  const app = await openFromGroup(mallThenCafe);
  await choicesLoaded();
  const find = button(FIND_OUTINGS);

  // The same button twice, as when the second tap lands before the results cover it.
  await fireEvent.press(find);
  await fireEvent.press(find);
  expect(app.getPathname()).toBe('/results');
  await testRouter.back();

  expect(app.getPathname()).toBe('/choose');
});

test('going back and returning keeps the stops, their order and the price', async () => {
  const app = await openFromGroup();
  await choicesLoaded();
  await pick(/Games/);
  await pick(/Cafes/);
  await fireEvent.changeText(priceField(), '700');

  await press('Back');
  expect(app.getPathname()).toBe('/group');
  await testRouter.push('/choose');
  await choicesLoaded();

  expectOrder(['Games and activities', 'Cafes']);
  expect(priceField()).toHaveDisplayValue('700');
});

test('says it is loading, and does not search yet', async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  await openFromGroup(mallThenCafe);

  expect(screen.getByText('Checking what you can do')).toBeOnTheScreen();
  expect(button(FIND_OUTINGS)).toBeDisabled();
  expect(priceField()).toHaveDisplayValue('1,500');
});

const failedLoads: [name: string, title: string, fail: () => void][] = [
  ['offline', "You're offline", () => failToConnect('The Internet connection appears to be offline.')],
  ['unreachable', "Can't reach AHA", () => failToConnect('Could not connect to the server.')],
  ['a server error', "We couldn't load the choices", () => answer({}, 500)],
];

test.each(failedLoads)('%s: says so, and trying again shows the choices already made', async (_name, title, fail) => {
  fail();
  await openFromGroup(mallThenCafe);
  expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: FIND_OUTINGS })).toBeNull();

  answer(categories);
  await press('Try again');
  await choicesLoaded();

  expectOrder(['Malls', 'Cafes']);
  expect(priceField()).toHaveDisplayValue('1,500');
  expect(button(FIND_OUTINGS)).toBeEnabled();
});

test('explains an empty list, and can check again', async () => {
  answer([]);
  await openFromGroup();
  expect(await screen.findByRole('header', { name: 'Nothing to choose from yet' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: FIND_PLACES })).toBeNull();

  answer(categories);
  await press('Check again');

  expect(await choicesLoaded()).toHaveLength(7);
});

test('a picked stop that is no longer offered stays, blocks the search, and is removed only by a tap', async () => {
  answer(categories.filter(({ category }) => category !== 'mall'));
  await openFromGroup(mallThenCafe);
  await choicesLoaded();

  expect(stop(/^Malls, stop 1 of 2, not available anymore$/)).toBeChecked();
  expect(screen.getByText("Malls aren't available anymore. Tap Malls to remove it")).toBeOnTheScreen();
  expect(button(FIND_OUTINGS)).toBeDisabled();

  await pick(/Malls/);
  expect(screen.queryByRole('checkbox', { name: /Malls/ })).toBeNull();
  await press(FIND_PLACES);
  expect(sent()).toMatchObject({ p_categories: ['cafe'], p_budget_pesos: 1500 });
});

test('opened by a link with an unfinished group, it leads to the group and keeps the choices', async () => {
  const app = await openAt('/choose', newPlan);
  await choicesLoaded();
  await pick(/Beaches/);

  expect(screen.getByText(UNFINISHED_GROUP)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: FIND_PLACES })).toBeNull();
  await press('Finish your group');
  expect(app.getPathname()).toBe('/group');

  await testRouter.push('/choose');
  await choicesLoaded();
  expect(stop(/Beaches/)).toBeChecked();
});

test('finishing the group returns to the open group screen instead of adding another', async () => {
  const app = await openFromGroup(newPlan);
  await choicesLoaded();

  await press('Finish your group');

  expect(app.getPathname()).toBe('/group');
  expect(testRouter.canGoBack()).toBe(false);
});

test('Back works even when a link opened this screen first', async () => {
  const app = await openAt('/choose', samplePlan);

  await press('Back');

  expect(app.getPathname()).toBe('/group');
});

test.each([
  [false, /^Malls/, 1],
  [false, /^Anything$/, 1],
  [true, /^Malls/, 0],
  [true, /^Anything$/, 0],
])('with Reduce Motion %s, picking %s makes its picture hop %s times, and putting it back never does', async (isReduced, name, hops) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);
  answer(categories);
  const app = await openAt('/choose', { ...samplePlan, stops: [] });
  await choicesLoaded();
  const halfWayUp = (value: Animated.Value) => ({ start: () => value.setValue(0.5) }) as Animated.CompositeAnimation;
  const spring = jest.spyOn(Animated, 'spring').mockImplementation((value) => halfWayUp(value as Animated.Value));

  await userEvent.press(stop(name));
  expect(stop(name)).toBeChecked();
  expect(spring).toHaveBeenCalledTimes(hops);
  expect(JSON.stringify(app.toJSON()).split('"translateY":-4').length - 1).toBe(hops);

  await userEvent.press(stop(name));
  expect(spring).toHaveBeenCalledTimes(hops);
});
