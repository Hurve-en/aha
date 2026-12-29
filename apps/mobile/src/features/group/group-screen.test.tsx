import type { Area } from '@aha/api';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Dimensions, Keyboard, StyleSheet } from 'react-native';

import { listAreas, type ApiResult } from '../../api';
import GroupScreen from '../../app/group';
import { Text } from '../../components';
import { areas, samplePlan } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { MAX_PEOPLE, type PlanState } from '../../plan';

jest.mock('../../api', () => ({
  ...jest.requireActual<typeof import('../../api')>('../../api'),
  listAreas: jest.fn(),
}));

jest.mock('./landmarks', () => ({ LANDMARKS: [{ name: 'Sample Mall', areaIds: ['Durian'] }] }));

const emptyPlan: PlanState = { travellers: [{ id: 'you', name: 'You', area: null }] };
const fullPlan: PlanState = {
  ...emptyPlan,
  travellers: Array.from({ length: MAX_PEOPLE }, (_, index) => ({
    id: index ? `friend-${index}` : 'you',
    name: index ? `Friend ${index}` : 'You',
    area: areas[index % areas.length] ?? null,
  })),
};

const openGroup = (initialPlan = emptyPlan) =>
  renderRouter(
    {
      _layout: () => (
        <TestProviders initialPlan={initialPlan}>
          <Stack />
        </TestProviders>
      ),
      index: () => <Text>Home screen</Text>,
      group: GroupScreen,
      choose: () => <Text>Choose screen</Text>,
    },
    { initialUrl: '/group' },
  );

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => userEvent.press(button(name));
const continueButton = () => button('Choose what to do');
const search = (text: string) => userEvent.type(screen.getByLabelText('Search areas'), text);

const setPhone = ({ fontScale }: { fontScale: number }) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });

beforeEach(() => {
  setPhone({ fontScale: 1 });
  jest.mocked(listAreas).mockReset().mockResolvedValue({ ok: true, data: areas });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('starts with the organizer, counted as a traveller, who still needs an area', async () => {
  await openGroup();

  expect(screen.getByRole('header', { name: "Who's coming?" })).toBeOnTheScreen();
  expect(screen.getByText('You')).toBeOnTheScreen();
  expect(screen.getByText('1 of 10')).toBeOnTheScreen();
  expect(screen.getByText('Pick an area, not an address. Friends never see it.')).toBeOnTheScreen();
  expect(continueButton()).toBeDisabled();
  expect(screen.getByText('You still need an area')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
});

test('says when this is a copy of a saved plan', async () => {
  await openGroup({ ...samplePlan, copyOf: { title: 'Friday', organizerName: 'Sam', stops: ['mall'] } });

  expect(await screen.findByText("Changing a copy, not the saved plan.")).toBeOnTheScreen();
});

test('Back returns to the screen that opened the form, such as the plan being copied', async () => {
  await openGroup();
  await act(() => router.replace('/choose'));
  await act(() => router.push('/group'));
  await press('Back');

  expect(screen).toHavePathname('/choose');
});

test('Back goes Home when a link opened the form', async () => {
  await openGroup();
  await press('Back');

  expect(screen).toHavePathname('/');
});

test('one person with an area can continue, and a double tap opens the next screen once', async () => {
  await openGroup();
  await press('Choose an area for you');
  expect(screen.getByRole('header', { name: 'Where are you coming from?' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  await search('coconut');
  await press('Coconut, Cebu province, mainland');

  expect(button('Area for you: Coconut')).toBeOnTheScreen();
  const next = continueButton();
  await userEvent.press(next);
  await userEvent.press(next);

  expect(screen).toHavePathname('/choose');
  expect(screen.getAllByText('Choose screen', { includeHiddenElements: true })).toHaveLength(1);
});

test('choosing an area takes the keyboard away from the name field, so it does not come back after', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await openGroup();
  expect(dismiss).not.toHaveBeenCalled();
  await press('Choose an area for you');

  expect(dismiss).toHaveBeenCalledTimes(1);
});

test('three people in the same area can continue', async () => {
  const [you, ana, ben] = samplePlan.travellers.map((traveller) => ({ ...traveller, area: areas[0] ?? null }));
  await openGroup({ ...emptyPlan, travellers: [you!, ana!, ben!] });

  expect(continueButton()).toBeEnabled();
});

test('adds a friend, who needs a name and then an area', async () => {
  await openGroup({ ...samplePlan, travellers: samplePlan.travellers.slice(0, 1) });

  await press('Add a friend');
  expect(screen.getByText('2 of 10')).toBeOnTheScreen();
  expect(screen.getByText("Add your friend's name and area")).toBeOnTheScreen();
  expect(continueButton()).toBeDisabled();

  await userEvent.type(screen.getByLabelText("Friend's name"), '  Dea ');
  expect(screen.getByText('Dea still needs an area')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Dea')).toBeOnTheScreen();

  await press('Choose an area for Dea');
  await search('guava');
  await press('Guava, Cebu province, mainland');
  expect(continueButton()).toBeEnabled();
});

test('the dashed shape adds a friend too, and VoiceOver hears only "Add a friend"', async () => {
  await openGroup();

  await userEvent.press(screen.getByTestId('add-shape', { includeHiddenElements: true }));

  expect(screen.getByLabelText("Friend's name")).toBeOnTheScreen();
  expect(screen.queryByTestId('add-shape')).toBeNull();
});

test.each([
  [false, 'transform'],
  [true, 'opacity'],
])('with Reduce Motion %s, only the face of a new friend moves, by its %s', async (isReduced, changed) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);
  await openGroup(samplePlan);
  expect(screen.queryAllByTestId('new-face', { includeHiddenElements: true })).toHaveLength(0);

  await press('Add a friend');

  const faces = screen.getAllByTestId('new-face', { includeHiddenElements: true });
  // One in the line-up and one in the row.
  expect(faces).toHaveLength(2);
  for (const face of faces) expect(Object.keys(StyleSheet.flatten(face.props.style))).toEqual([changed]);
});

test('with the largest text, a friend can still be added, named, given an area and removed', async () => {
  setPhone({ fontScale: 3.1 });
  await openGroup();
  expect(screen.queryByTestId('add-shape', { includeHiddenElements: true })).toBeNull();

  await press('Add a friend');
  await userEvent.type(screen.getByLabelText("Friend's name"), 'Dea');
  await press('Choose an area for Dea');
  await search('guava');
  await press('Guava, Cebu province, mainland');
  expect(button('Area for Dea: Guava')).toBeOnTheScreen();

  await press('Remove Dea');
  expect(screen.queryByDisplayValue('Dea')).toBeNull();
});

test('tapping "Add a friend" again before typing a name adds only one', async () => {
  await openGroup();

  await press('Add a friend');
  await press('Add a friend');

  expect(screen.getAllByLabelText("Friend's name")).toHaveLength(1);
});

test('a name of only spaces is blank', async () => {
  await openGroup(samplePlan);
  await userEvent.clear(screen.getByDisplayValue('Ana'));
  await userEvent.type(screen.getByDisplayValue(''), '   ');

  expect(screen.getByText('Every friend needs a name')).toBeOnTheScreen();
  expect(continueButton()).toBeDisabled();
});

test('renames a friend', async () => {
  await openGroup(samplePlan);
  await userEvent.clear(screen.getByDisplayValue('Ana'));
  await userEvent.type(screen.getByDisplayValue(''), 'Gia');

  expect(button('Area for Gia: Coconut')).toBeOnTheScreen();
  expect(continueButton()).toBeEnabled();
});

test("the end of typing keeps the field's own text, also when the screen is behind", async () => {
  await openGroup(samplePlan);
  const field = screen.getByDisplayValue('Ana');

  await fireEvent(field, 'endEditing', { nativeEvent: { text: ' Gia\nLee ' } });
  await fireEvent(field, 'blur');

  expect(screen.getByDisplayValue('Gia Lee')).toBeOnTheScreen();
});

test('removes a friend from the row', async () => {
  await openGroup(samplePlan);

  await press('Remove Ben');

  expect(screen.queryByDisplayValue('Ben')).toBeNull();
  expect(screen.getByDisplayValue('Ana')).toBeOnTheScreen();
  expect(screen.getByText('3 of 10')).toBeOnTheScreen();
});

test('removes a friend from the area sheet', async () => {
  await openGroup(samplePlan);
  await press('Area for Ben: Guava');

  const [, inSheet] = screen.getAllByRole('button', { name: 'Remove Ben' });
  await userEvent.press(inSheet!);

  expect(screen.queryByDisplayValue('Ben')).toBeNull();
  expect(screen.queryByLabelText('Search areas')).toBeNull();
});

test('stops at 10 people', async () => {
  await openGroup(fullPlan);

  expect(screen.getByText('A plan can have 10 people')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Add a friend' })).toBeNull();
  expect(screen.queryByTestId('add-shape', { includeHiddenElements: true })).toBeNull();
  expect(continueButton()).toBeEnabled();

  await press('Remove Friend 9');
  expect(button('Add a friend')).toBeOnTheScreen();
});

/** Seven areas in one city, more than the sheet suggests at once. */
const cityAreas = ['Atis', 'Balimbing', 'Caimito', 'Durian', 'Guyabano', 'Langka', 'Tambis'].map((name): Area => ({
  id: name,
  name: `${name}, Fruit City`,
  municipality: 'Fruit City',
  island: null,
  lat: 10.3,
  lon: 123.9,
}));
const suggestions = () => screen.queryAllByRole('button', { name: /, Fruit City$/ });
const pressSearchKey = () => fireEvent(screen.getByLabelText('Search areas'), 'submitEditing');

async function searchCity(text: string) {
  jest.mocked(listAreas).mockResolvedValue({ ok: true, data: cityAreas });
  await openGroup();
  await press('Choose an area for you');
  await search(text);
}

test('before anything is typed, the sheet offers only the areas already in the plan', async () => {
  await openGroup(samplePlan);
  await press('Area for Ana: Coconut');

  expect(screen.getByText('Already in this plan')).toBeOnTheScreen();
  expect(button('Guava, Cebu province, mainland')).toBeOnTheScreen();
  expect(button('Mango, Sample City')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Starfruit/ })).toBeNull();
});

test('typing replaces the areas in the plan with suggestions, and marks the chosen one', async () => {
  await openGroup(samplePlan);
  await press('Area for Ana: Coconut');

  await search('c');

  expect(button('Coconut, Cebu province, mainland')).toBeSelected();
  expect(screen.queryByText('Already in this plan')).toBeNull();
});

test('suggests 5 areas at most, and shows the rest only when asked, until the text changes', async () => {
  await searchCity('fruit');
  expect(suggestions()).toHaveLength(5);

  await press('Show all 7');
  expect(suggestions()).toHaveLength(7);
  expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();

  await search(' city');
  expect(suggestions()).toHaveLength(5);
});

test('the search key chooses the only suggestion', async () => {
  await searchCity('durian');

  await pressSearchKey();

  expect(button('Area for you: Durian, Fruit City')).toBeOnTheScreen();
});

test('a landmark leads to its area, and the plan keeps only the area', async () => {
  await searchCity('sample mall');

  await press('Sample Mall, Durian, Fruit City');

  expect(button('Area for you: Durian, Fruit City')).toBeOnTheScreen();
  expect(screen.queryByText(/Sample Mall/)).toBeNull();
});

test('the search key never chooses between several suggestions', async () => {
  await searchCity('fruit');

  await pressSearchKey();

  expect(suggestions()).toHaveLength(5);
  expect(screen.getByLabelText('Search areas')).toHaveProp('submitBehavior', 'submit');
});

test('says when no area matches, and still offers the ones in the plan', async () => {
  await openGroup(samplePlan);
  await press('Area for Ana: Coconut');

  await search('zzz');

  expect(screen.getByText('No area called “zzz”. Try the town name.')).toBeOnTheScreen();
  await press('Guava, Cebu province, mainland');
  expect(button('Area for Ana: Guava')).toBeOnTheScreen();
});

test('closing the sheet changes nothing', async () => {
  await openGroup(samplePlan);
  await press('Area for Ana: Coconut');
  await search('guava');

  await press('Close');

  expect(screen.queryByLabelText('Search areas')).toBeNull();
  expect(button('Area for Ana: Coconut')).toBeOnTheScreen();
});

test('shows that the areas are loading, then lists them', async () => {
  let answer: (result: ApiResult<Area[]>) => void = () => {};
  jest.mocked(listAreas).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await openGroup();
  await press('Choose an area for you');

  expect(screen.getByText('Loading areas')).toBeOnTheScreen();

  answer({ ok: true, data: areas });
  expect(await screen.findByLabelText('Search areas')).toBeOnTheScreen();
  expect(screen.queryByText('Loading areas')).toBeNull();
});

test('offline, then a retry, keeps the names typed', async () => {
  jest.mocked(listAreas).mockResolvedValueOnce({ ok: false, error: { kind: 'offline' } });
  await openGroup();
  await press('Add a friend');
  await userEvent.type(screen.getByLabelText("Friend's name"), 'Dea');
  await press('Choose an area for Dea');

  expect(screen.getByRole('header', { name: "You're offline" })).toBeOnTheScreen();
  await press('Try again');
  await search('guava');
  await press('Guava, Cebu province, mainland');

  expect(listAreas).toHaveBeenCalledTimes(2);
  expect(screen.getByDisplayValue('Dea')).toBeOnTheScreen();
  expect(button('Area for Dea: Guava')).toBeOnTheScreen();
});

test.each([
  ['unreachable', "Can't reach AHA"],
  ['timeout', "We couldn't load the areas"],
  ['server', "We couldn't load the areas"],
] as const)('explains a failure: %s', async (kind, title) => {
  jest.mocked(listAreas).mockResolvedValue({ ok: false, error: { kind } });
  await openGroup();
  await press('Choose an area for you');

  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  expect(button('Try again')).toBeEnabled();
});

test('goes back to home', async () => {
  await openGroup(samplePlan);

  await press('Back');

  expect(screen).toHavePathname('/');
});
