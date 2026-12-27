import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';

import ChooseRoute from '../../app/choose';
import { Text, type IconName } from '../../components';
import { categories, samplePlan } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { usePlan, type PlanState } from '../../plan';

const nothingChosen: PlanState = { ...samplePlan, category: null, budget: null };
const newPlan: PlanState = { ...nothingChosen, travellers: [{ id: 'you', name: 'You', area: null }] };
const areaIds = samplePlan.travellers.map(({ area }) => area?.id);

const FIND = { name: 'Find 3 fair places' };
const UNFINISHED_GROUP = 'Someone in your group still needs a name or an area';

let fetchMock: jest.SpiedFunction<typeof fetch>;

function answer(body: unknown, status = 200) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

function failToConnect(message: string) {
  fetchMock.mockRejectedValue(new Error(message));
}

/** Shows what the results screen would send. */
function ResultsStandIn() {
  return <Text testID="sent">{JSON.stringify(usePlan().suggestRequest)}</Text>;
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

async function openFromGroup(initialPlan = nothingChosen) {
  const app = await openAt('/group', initialPlan);
  await testRouter.push('/choose');
  return app;
}

const radio = (name: RegExp | string) => screen.getByRole('radio', { name });
const glyph = (icon: IconName) => String.fromCodePoint(Number(MaterialCommunityIcons.getRawGlyphMap()[icon]));
const tap = (role: 'radio' | 'button', name: RegExp | string) => userEvent.press(screen.getByRole(role, { name }));

beforeEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  fetchMock = jest.spyOn(globalThis, 'fetch');
  answer(categories);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('offers only the categories the backend returns, each with a description', async () => {
  await openFromGroup();

  expect(await screen.findByRole('radio', { name: /Restaurants.*From street food to steak/ })).not.toBeChecked();
  expect(radio(/Games and activities.*Bowling, karting, arcades, karaoke/)).not.toBeChecked();
  expect(radio(/Beaches.*Some need a ferry/)).not.toBeChecked();
  expect(radio(/Attractions.*Parks, views and sights/)).not.toBeChecked();
  expect(screen.queryByRole('radio', { name: /Cafes/ })).toBeNull();
});

test('lists Restaurants first, although the backend answers alphabetically', async () => {
  answer(['attraction', 'beach', 'cafe', 'games', 'restaurant'].map((category) => ({ category, place_count: 3 })));
  await openFromGroup();
  await screen.findByRole('radio', { name: /Restaurants/ });

  const labels = screen.getAllByRole('radio').map((choice) => String(choice.props.accessibilityLabel).split(',')[0]);
  expect(labels.slice(0, 5)).toEqual(['Restaurants', 'Cafes', 'Games and activities', 'Beaches', 'Attractions']);
});

test('cafes appear once the backend offers them', async () => {
  answer([{ category: 'cafe', place_count: 3 }]);
  await openFromGroup();

  expect(await screen.findByRole('radio', { name: /Cafes/ })).toBeOnTheScreen();
});

test('skips a category this version of the app does not know', async () => {
  answer([{ category: 'surprise', place_count: 9 }, ...categories]);
  await openFromGroup();

  expect(await screen.findByRole('radio', { name: /Restaurants/ })).toBeOnTheScreen();
  expect(screen.queryByText(/surprise/)).toBeNull();
});

test('says why the search is blocked until a category is chosen', async () => {
  const app = await openFromGroup();
  await screen.findByRole('radio', { name: /Restaurants/ });

  expect(screen.getByRole('button', FIND)).toBeDisabled();
  expect(screen.getByText('Choose what you want to do')).toBeOnTheScreen();
  await tap('button', FIND.name);
  expect(app.getPathname()).toBe('/choose');

  await tap('radio', /Beaches/);
  expect(screen.getByRole('button', FIND)).toBeEnabled();
  expect(screen.queryByText('Choose what you want to do')).toBeNull();
});

test('one category is enough to search, at any price', async () => {
  const app = await openFromGroup();
  await screen.findByRole('radio', { name: /Beaches/ });

  await tap('radio', /Beaches/);
  await tap('button', FIND.name);

  expect(app.getPathname()).toBe('/results');
  expect(sent()).toEqual({ p_area_ids: areaIds, p_category: 'beach', p_budget_pesos: null });
});

test('keeps one category and one price at a time, and sends the last ones tapped', async () => {
  await openFromGroup();
  await screen.findByRole('radio', { name: /Beaches/ });
  expect(radio('Any price')).toBeChecked();

  for (const category of [/Beaches/, /Games/, /Games/]) await tap('radio', category);
  for (const price of ['₱200', '₱1,000', '₱500', '₱500']) await tap('radio', price);

  expect(screen.getAllByRole('radio', { checked: true })).toEqual([radio(/Games/), radio('₱500')]);
  await tap('button', FIND.name);
  expect(sent()).toMatchObject({ p_category: 'games', p_budget_pesos: 500 });
});

test('says unknown prices are left out only when there is a price limit', async () => {
  await openFromGroup();
  await screen.findByRole('radio', { name: /Beaches/ });
  const note = 'Places with no known price are left out.';
  expect(screen.queryByText(note)).toBeNull();

  await tap('radio', '₱200');
  expect(screen.getByText(note)).toBeOnTheScreen();
  await tap('radio', 'Any price');
  expect(screen.queryByText(note)).toBeNull();
});

test('tapping the search twice opens the results once', async () => {
  const app = await openFromGroup(samplePlan);
  await screen.findByRole('radio', { name: /Restaurants/ });
  const find = screen.getByRole('button', FIND);

  // The same button twice, as when the second tap lands before the results cover it.
  await fireEvent.press(find);
  await fireEvent.press(find);
  expect(app.getPathname()).toBe('/results');
  await testRouter.back();

  expect(app.getPathname()).toBe('/choose');
});

test('going back and returning keeps the choices', async () => {
  const app = await openFromGroup();
  await screen.findByRole('radio', { name: /Games/ });
  await tap('radio', /Games/);
  await tap('radio', '₱200');

  await tap('button', 'Back');
  expect(app.getPathname()).toBe('/group');
  await testRouter.push('/choose');

  expect(await screen.findByRole('radio', { name: /Games/ })).toBeChecked();
  expect(radio('₱200')).toBeChecked();
});

test('says it is loading, and does not search yet', async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  await openFromGroup(samplePlan);

  expect(screen.getByText('Checking what you can do')).toBeOnTheScreen();
  expect(screen.getByRole('button', FIND)).toBeDisabled();
  expect(radio('₱1,000')).toBeChecked();
});

const failedLoads: [name: string, title: string, icon: IconName, fail: () => void][] = [
  ['offline', "You're offline", 'wifi-off', () => failToConnect('The Internet connection appears to be offline.')],
  ['unreachable', "Can't reach AHA", 'wifi-off', () => failToConnect('Could not connect to the server.')],
  ['a server error', "We couldn't load the choices", 'alert-circle-outline', () => answer({}, 500)],
];

test.each(failedLoads)('%s: says so, and trying again shows the choices already made', async (_name, title, icon, fail) => {
  fail();
  await openFromGroup(samplePlan);
  expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen();
  expect(screen.getByText(glyph(icon), { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.queryByRole('button', FIND)).toBeNull();

  answer(categories);
  await tap('button', 'Try again');

  expect(await screen.findByRole('radio', { name: /Restaurants/ })).toBeChecked();
  expect(radio('₱1,000')).toBeChecked();
  expect(screen.getByRole('button', FIND)).toBeEnabled();
});

test('explains an empty list, and can check again', async () => {
  answer([]);
  await openFromGroup();
  expect(await screen.findByRole('header', { name: 'Nothing to choose from yet' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', FIND)).toBeNull();

  answer(categories);
  await tap('button', 'Check again');

  expect(await screen.findByRole('radio', { name: /Restaurants/ })).toBeOnTheScreen();
});

test('does not send an earlier category that is no longer offered', async () => {
  answer(categories.filter(({ category }) => category !== 'restaurant'));
  await openFromGroup(samplePlan);
  await screen.findByRole('radio', { name: /Beaches/ });

  expect(screen.getByText("Restaurants aren't available anymore. Choose something else")).toBeOnTheScreen();
  expect(screen.getByRole('button', FIND)).toBeDisabled();

  await tap('radio', /Beaches/);
  await tap('button', FIND.name);
  expect(sent()).toMatchObject({ p_category: 'beach', p_budget_pesos: 1000 });
});

test('opened by a link with an unfinished group, it leads to the group and keeps the choices', async () => {
  const app = await openAt('/choose', newPlan);
  await screen.findByRole('radio', { name: /Beaches/ });
  await tap('radio', /Beaches/);

  expect(screen.getByText(UNFINISHED_GROUP)).toBeOnTheScreen();
  expect(screen.queryByRole('button', FIND)).toBeNull();
  await tap('button', 'Finish your group');
  expect(app.getPathname()).toBe('/group');

  await testRouter.push('/choose');
  expect(await screen.findByRole('radio', { name: /Beaches/ })).toBeChecked();
});

test('finishing the group returns to the open group screen instead of adding another', async () => {
  const app = await openFromGroup(newPlan);
  await screen.findByRole('radio', { name: /Beaches/ });

  await tap('button', 'Finish your group');

  expect(app.getPathname()).toBe('/group');
  expect(testRouter.canGoBack()).toBe(false);
});

test('Back works even when a link opened this screen first', async () => {
  const app = await openAt('/choose', nothingChosen);

  await tap('button', 'Back');

  expect(app.getPathname()).toBe('/group');
});
