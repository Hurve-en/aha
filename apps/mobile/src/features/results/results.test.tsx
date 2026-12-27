import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SuggestResponse } from '@aha/api';
import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { act, renderRouter, screen, testRouter, waitFor, within } from 'expo-router/testing-library';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';

import { suggestPlaces, type ApiFailure, type ApiResult } from '../../api';
import ResultsRoute from '../../app/results';
import { Text } from '../../components';
import {
  areas,
  failures,
  ferryPlaces,
  ferryPlan,
  noPlaces,
  noPlacesWithUnknownPrices,
  onePlace,
  samplePlan,
  tenPeople,
  threePlaces,
  tiedPlaces,
  twoPlaces,
  unknownPrice,
} from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { ORGANIZER_ID, usePlan, type PlanState } from '../../plan';
import { motion, size } from '../../theme';

jest.mock('../../api', () => ({
  ...jest.requireActual<typeof import('../../api')>('../../api'),
  suggestPlaces: jest.fn(),
}));

const search = jest.mocked(suggestPlaces);
const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const REMOVE_LIMIT = 'Remove the price limit';

/** Like the real call, only accepts an answer for the areas that were asked for. */
const answerWith = (data: SuggestResponse) =>
  search.mockImplementation(async ({ p_area_ids }) => {
    expect(data.origins.map(({ area_id }) => area_id)).toEqual(p_area_ids);
    return { ok: true, data };
  });
const failWith = (error: ApiFailure) => search.mockResolvedValueOnce({ ok: false, error });
const resize = (change: Partial<typeof IPHONE>) =>
  act(async () => Dimensions.set({ window: { ...IPHONE, ...change }, screen: { ...IPHONE, ...change } }));

beforeEach(async () => {
  search.mockReset();
  await resize({});
});

afterEach(() => {
  jest.useRealTimers();
});

/** Stands in for the screens of other tasks, and shows what the plan still holds. */
function PlanSummary({ title }: { title: string }) {
  const { travellers, budget } = usePlan();
  return (
    <Text>
      {title}: {travellers.map(({ name, area }) => `${name} ${area?.id}`).join(', ')}, {budget ?? 'any price'}
    </Text>
  );
}

async function openResults(plan: PlanState | undefined = samplePlan) {
  await renderRouter(
    {
      group: () => <PlanSummary title="Group" />,
      choose: () => <PlanSummary title="Choose" />,
      results: ResultsRoute,
    },
    { initialUrl: '/results', wrapper: ({ children }) => <TestProviders initialPlan={plan}>{children}</TestProviders> },
  );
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
const tripLabels = () => screen.queryAllByLabelText(/minutes?|hours?/).flatMap(({ props }) =>
  props.accessibilityRole === 'button' ? [] : [String(props.accessibilityLabel)],
);

// The list

test('searches with area ids only, never a name', async () => {
  answerWith(threePlaces);
  await openResults();

  expect(search).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledWith({
    p_area_ids: ['sample-city-mango', 'coconut', 'guava', 'sample-city-papaya'],
    p_category: 'restaurant',
    p_budget_pesos: 1000,
  });
});

test('lists 3 places in the order of the answer, and says the times are without traffic', async () => {
  answerWith(threePlaces);
  await openResults();

  expect(screen.getByRole('header', { name: '3 fair places' })).toBeOnTheScreen();
  expect(screen.getByText('Restaurants, up to ₱1,000 · 4 people')).toBeOnTheScreen();
  expect(screen.getByText('Longest trip, without traffic')).toBeOnTheScreen();
  expect(rows()).toHaveLength(3);
  expect(within(row(0)).getByText('Sample Grill')).toBeOnTheScreen();
  expect(within(row(1)).getByText(/Very Long Sample Name/)).toBeOnTheScreen();
  expect(within(row(2)).getByText('Test Noodles')).toBeOnTheScreen();
  expect(screen.getAllByText('Fairest')).toHaveLength(1);
  expect(within(row(0)).getByText('Fairest')).toBeOnTheScreen();
});

test('never sorts the answer again', async () => {
  answerWith({ ...threePlaces, places: [...threePlaces.places].reverse() });
  await openResults();

  expect(within(row(0)).getByText('Test Noodles')).toBeOnTheScreen();
  expect(within(row(2)).getByText('Sample Grill')).toBeOnTheScreen();
});

test('a row shows the longest trip, whose it is, the price and the area', async () => {
  answerWith(threePlaces);
  await openResults();

  const first = within(row(0));
  expect(first.getByText('35 min')).toBeOnTheScreen();
  expect(first.getByText("Ben's trip")).toBeOnTheScreen();
  expect(first.getByText('Under ₱200')).toBeOnTheScreen();
  expect(first.getByText(/Sample City/)).toBeOnTheScreen();
});

test('VoiceOver reads a row as one sentence', async () => {
  answerWith(threePlaces);
  await openResults();

  expect(row(0).props.accessibilityLabel).toBe(
    '1, fairest. Sample Grill. Longest trip, without traffic, about 35 minutes, Ben. Under 200 pesos each. Sample City.',
  );
});

test('VoiceOver hears the ferry, the hours and the organizer', async () => {
  answerWith(ferryPlaces);
  await openResults(ferryPlan);

  expect(row(2).props.accessibilityLabel).toBe(
    '3. Island Lookout. Longest trip, without traffic, about 4 hours 50 minutes, Ana. Needs a ferry. 200 to 499 pesos each. Starfruit.',
  );
});

test('Games and activities say which kind each place is', async () => {
  answerWith(twoPlaces);
  await openResults({ ...samplePlan, category: 'games' });

  expect(within(row(0)).getByText('Games · ₱200–₱499')).toBeOnTheScreen();
  expect(within(row(1)).getByText('Karting · ₱500–₱999')).toBeOnTheScreen();
  expect(row(1).props.accessibilityLabel).toContain('Karting. 500 to 999 pesos each.');
});

test('marks an unknown price', async () => {
  answerWith(unknownPrice);
  await openResults({ ...samplePlan, budget: null });

  expect(screen.getByText('Restaurants · 4 people')).toBeOnTheScreen();
  expect(within(row(1)).getByText('Price unknown')).toBeOnTheScreen();
  expect(row(1).props.accessibilityLabel).toContain('Price unknown.');
  expect(screen.getAllByText('Price unknown')).toHaveLength(1);
});

test('credits OpenStreetMap beside the list', async () => {
  answerWith(threePlaces);
  await openResults();

  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});

// The evidence

test("choosing a place shows everyone's own trip time", async () => {
  answerWith(threePlaces);
  await openResults();
  expect(tripLabels()).toEqual([]);

  await tapRow(1);

  expect(row(1)).toBeExpanded();
  expect(row(0)).toBeCollapsed();
  expect(screen.getByText('About 6 min longer than the fairest place')).toBeOnTheScreen();
  expect(tripLabels()).toEqual([
    'Ana, from Coconut, 41 minutes, longest trip',
    'Ben, from Guava, 30 minutes',
    'Carlo, from Papaya, Sample City, 22 minutes',
    'You, from Mango, Sample City, 12 minutes',
  ]);
});

test('tapping the row again closes it, and so does the close button', async () => {
  answerWith(threePlaces);
  await openResults();

  await tapRow(0);
  await tapRow(0);
  expect(tripLabels()).toEqual([]);
  expect(row(0)).toBeCollapsed();

  await tapRow(0);
  await press('Close trip times');
  expect(tripLabels()).toEqual([]);
});

test('many quick taps end on the right place, and search only once', async () => {
  answerWith(threePlaces);
  await openResults();

  for (const index of [0, 1, 1, 2, 0, 2]) await tapRow(index);

  expect(row(2)).toBeExpanded();
  expect(tripLabels()[0]).toBe('Ana, from Coconut, 47 minutes, longest trip');
  expect(tripLabels()).toHaveLength(4);
  expect(search).toHaveBeenCalledTimes(1);
});

test('two people from the same area, and two with the same name, keep their own times', async () => {
  const [coconut, guava] = areas;
  if (!coconut || !guava) throw new Error('The sample areas are missing');
  const [place] = threePlaces.places;
  if (!place) throw new Error('The sample place is missing');
  const travellers = [
    { id: ORGANIZER_ID, name: 'You', area: guava },
    { id: 'first', name: 'Ana', area: coconut },
    { id: 'second', name: 'Ana', area: guava },
    { id: 'third', name: 'Ben', area: coconut },
  ];
  const minutes = [18, 33, 18, 33];
  answerWith({
    left_out_unknown_price: 0,
    origins: travellers.map(({ area }) => ({ area_id: area.id, name: area.name, lat: area.lat, lon: area.lon })),
    places: [
      {
        ...place,
        trips: minutes.map((value) => ({ minutes: value, needs_ferry: false })),
        longest_trip_minutes: 33,
        total_trip_minutes: 102,
      },
    ],
  });
  await openResults({ ...samplePlan, travellers });

  await tapRow(0);

  expect(tripLabels()).toEqual([
    'Ana, from Coconut, 33 minutes, longest trip',
    'Ben, from Coconut, 33 minutes, longest trip',
    'You, from Guava, 18 minutes',
    'Ana, from Guava, 18 minutes',
  ]);
  // Both Anas also show their area on screen.
  expect(within(screen.getByLabelText(/^Ana, from Coconut/)).getByText('Coconut')).toBeOnTheScreen();
  expect(within(screen.getByLabelText(/^Ana, from Guava/)).getByText('Guava')).toBeOnTheScreen();
  expect(within(screen.getByLabelText(/^Ben/)).queryByText('Coconut')).toBeNull();
});

test('only the line of tiles with a shared name gets taller, which leaves more map', async () => {
  answerWith(tenPeople);
  const names = ['Ana', 'Ben', 'Carlo', 'Dea', 'Cristina', 'Josh', 'Ben', 'Migs', 'Fritz'];
  const areaOf = (index: number) => areas.find(({ id }) => id === tenPeople.origins[index]?.area_id) ?? null;
  await openResults({
    ...samplePlan,
    travellers: ['You', ...names].map((name, index) => ({ id: index ? `f${index}` : ORGANIZER_ID, name, area: areaOf(index) })),
  });
  await tapRow(1); // Ben and Ben have 40 and 33 minutes there, so both are in the second line

  const linesIn = (tile: RegExp) => screen.getByLabelText(tile).children.length;
  expect(linesIn(/^Ben, from Guava/)).toBe(linesIn(/^Migs/));
  expect(linesIn(/^Migs/)).toBe(linesIn(/^Josh/) + 1);
});

test('ferry trips are marked, and the evidence says waiting makes the time less exact', async () => {
  answerWith(ferryPlaces);
  await openResults(ferryPlan);
  expect(screen.getAllByText('Needs a ferry')).toHaveLength(3);

  await tapRow(0);

  expect(screen.getByText("Ferry waiting makes Ben's time less exact.")).toBeOnTheScreen();
  expect(tripLabels()).toEqual([
    'Ben, from Starfruit, 3 hours 20 minutes, longest trip, needs a ferry, waiting not included',
    'Ana, from Coconut, 1 hour 45 minutes',
    'You, from Mango, Sample City, 1 hour 20 minutes',
  ]);
});

test('a trip without a ferry has no mark', async () => {
  answerWith(threePlaces);
  await openResults();
  await tapRow(0);

  expect(screen.queryByText(/ferry/i)).toBeNull();
});

test('a tie on the longest trip says why one place is first', async () => {
  answerWith(tiedPlaces);
  await openResults();
  await tapRow(1);

  expect(screen.getByText('Same longest trip as place 1, more travel in total')).toBeOnTheScreen();
});

test('one person sees only their own trip', async () => {
  const [origin] = threePlaces.origins;
  const [place] = threePlaces.places;
  if (!origin || !place) throw new Error('The sample answer is missing');
  answerWith({
    ...threePlaces,
    origins: [origin],
    places: [{ ...place, trips: [{ minutes: 15, needs_ferry: false }], longest_trip_minutes: 15, total_trip_minutes: 15 }],
  });
  await openResults({ ...samplePlan, travellers: samplePlan.travellers.slice(0, 1) });
  await tapRow(0);

  expect(screen.getByText('Restaurants, up to ₱1,000 · 1 person')).toBeOnTheScreen();
  expect(screen.getByText('Without traffic, your trip is about 15 min')).toBeOnTheScreen();
  expect(tripLabels()).toHaveLength(1);
});

test.each([
  ['a normal phone', {}],
  ['a small phone', { width: 360, height: 640 }],
  ['large text', { fontScale: 2 }],
])('10 people all show on %s', async (_phone, change) => {
  await resize(change);
  answerWith(tenPeople);
  const names = ['Ana', 'Ben', 'Carlo', 'Dea', 'Cristina', 'Josh', 'Gia', 'Migs', 'Fritz'];
  const areaOf = (index: number) => areas.find(({ id }) => id === tenPeople.origins[index]?.area_id) ?? null;
  await openResults({
    ...samplePlan,
    travellers: ['You', ...names].map((name, index) => ({ id: index ? `f${index}` : ORGANIZER_ID, name, area: areaOf(index) })),
  });
  await tapRow(0);

  expect(tripLabels()).toHaveLength(10);
  expect(tripLabels()[0]).toBe('Josh, from Guava, 1 hour 2 minutes, longest trip');
  expect(tripLabels()[9]).toBe('Fritz, from Papaya, Sample City, 18 minutes');
});

test('on a small phone only one sentence shows, and the ferry comes first', async () => {
  await resize({ width: 360, height: 640 });
  answerWith(ferryPlaces);
  await openResults(ferryPlan);
  await tapRow(0);

  expect(screen.getByText("Ferry waiting makes Ben's time less exact.")).toBeOnTheScreen();
  expect(screen.queryByText(/^Without traffic/)).toBeNull();
});

test('opening the evidence moves VoiceOver to its first line, and closing takes it off the screen', async () => {
  const focus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent); // jest-expo already replaces it
  focus.mockClear();
  answerWith(threePlaces);
  await openResults();

  await tapRow(0);
  await act(async () => jest.advanceTimersByTime(motion.evidenceIn + 100));
  expect(focus).toHaveBeenCalledTimes(1);
  expect(focus.mock.calls[0]?.[1]).toBe('focus');

  await tapRow(0);
  await act(async () => jest.advanceTimersByTime(motion.evidenceOut + 100));
  expect(screen.queryByText(/^Without traffic/, { includeHiddenElements: true })).toBeNull();
});

// Fewer matches

test('with 2 matches shows exactly 2, how many were left out, and a way to the filters', async () => {
  answerWith(twoPlaces);
  await openResults({ ...samplePlan, category: 'games' });

  expect(screen.getByRole('header', { name: 'Only 2 places fit' })).toBeOnTheScreen();
  expect(rows()).toHaveLength(2);
  expect(screen.getByText("2 more were left out because we don't know their price.")).toBeOnTheScreen();

  const link = screen.getAllByRole('button', { name: 'Change filters' }).at(-1);
  expect(StyleSheet.flatten(link?.props.style).minHeight).toBeGreaterThanOrEqual(size.minTouch);
  await press('Change filters', 1);
  expect(screen.getByText(/^Choose: You sample-city-mango, Ana coconut/)).toBeOnTheScreen();
});

test('with 1 match and nothing left out, says so without a strip', async () => {
  answerWith(onePlace);
  await openResults({ ...samplePlan, category: 'games' });

  expect(screen.getByRole('header', { name: 'Only 1 place fits' })).toBeOnTheScreen();
  expect(rows()).toHaveLength(1);
  expect(screen.queryByText(/left out/)).toBeNull();
});

test('with 3 matches, still says that one was left out', async () => {
  answerWith({ ...threePlaces, left_out_unknown_price: 1 });
  await openResults();

  expect(screen.getByText('1 more left out, price unknown')).toBeOnTheScreen();
});

test('no match under a price limit: removing the limit searches again', async () => {
  answerWith(noPlacesWithUnknownPrices);
  await openResults({ ...samplePlan, budget: 200 });

  expect(screen.getByRole('header', { name: 'Nothing for ₱200 or less' })).toBeOnTheScreen();
  expect(
    screen.getByText("2 places were left out because we don't know their price. Your friends and areas are kept."),
  ).toBeOnTheScreen();
  expect(rows()).toHaveLength(0);

  answerWith(threePlaces);
  await press(REMOVE_LIMIT);

  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls[1]?.[0]).toMatchObject({ p_budget_pesos: null });
  expect(rows()).toHaveLength(3);
});

test('no match without a price limit offers only another category', async () => {
  answerWith(noPlaces);
  await openResults({ ...samplePlan, category: 'beach', budget: null });

  expect(screen.getByRole('header', { name: 'Nothing in Beaches' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: REMOVE_LIMIT })).toBeNull();
  await press('Pick something else to do');
  expect(screen.getByText(/^Choose:/)).toBeOnTheScreen();
});

// Waiting and failing

test('while loading, says what it is doing and shows no place', async () => {
  let finish: (result: ApiResult<SuggestResponse>) => void = () => {};
  search.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await openResults();

  expect(screen.getByRole('header', { name: 'Finding fair places' })).toBeOnTheScreen();
  expect(screen.getByText('Checking how far everyone travels')).toBeOnTheScreen();
  expect(rows()).toHaveLength(0);

  await act(async () => finish({ ok: true, data: threePlaces }));
  await waitFor(() => expect(rows()).toHaveLength(3));
});

test.each(failures)('after a failure ($kind $code), trying again finds places with the same plan', async (error) => {
  failWith(error);
  await openResults();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  expect(rows()).toHaveLength(0);

  answerWith(threePlaces);
  await press('Try again');

  expect(rows()).toHaveLength(3);
  expect(search).toHaveBeenCalledTimes(2);
  expect(search.mock.calls[1]).toEqual(search.mock.calls[0]);
});

test.each([
  ['offline', "You're offline"],
  ['unreachable', "Can't reach AHA"],
  ['timeout', "We couldn't check the places"],
  ['server', "We couldn't check the places"],
] as const)('says what went wrong: %s', async (kind, title) => {
  failWith({ kind });
  await openResults();

  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  expect(screen.getByText(/Everything you entered is kept/)).toBeOnTheScreen();
});

test.each([
  ['unknown_area', "Change who's coming", /^Group:/],
  ['invalid_group_size', "Change who's coming", /^Group:/],
  ['unknown_category', 'Pick something else to do', /^Choose:/],
  ['invalid_budget', 'Change filters', /^Choose:/],
] as const)('a problem with the plan (%s) leads to the screen that fixes it', async (code, button, place) => {
  failWith({ kind: 'invalid_input', code });
  await openResults();

  await user().press(screen.getAllByRole('button', { name: button }).at(-1) ?? row(0));

  expect(screen.getByText(place)).toBeOnTheScreen();
});

// Getting here and leaving

test('back leads to the filters with everything kept, even when nothing is behind this screen', async () => {
  answerWith(threePlaces);
  await openResults();
  await press('Back');

  expect(screen.getByText('Choose: You sample-city-mango, Ana coconut, Ben guava, Carlo sample-city-papaya, 1000')).toBeOnTheScreen();
});

test('back returns to the filters already open, and a second quick tap goes no further', async () => {
  answerWith(threePlaces);
  await renderRouter(
    {
      _layout: () => <Stack />,
      group: () => <PlanSummary title="Group" />,
      choose: () => <PlanSummary title="Choose" />,
      results: ResultsRoute,
    },
    { initialUrl: '/group', wrapper: ({ children }) => <TestProviders initialPlan={samplePlan}>{children}</TestProviders> },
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
  ['a missing area', { ...samplePlan, travellers: [{ id: ORGANIZER_ID, name: 'You', area: null }] }, 'You still need an area.', "Add who's coming", /^Group:/],
  [
    "a friend's missing area",
    { ...samplePlan, travellers: [...samplePlan.travellers, { id: 'dea', name: 'Dea', area: null }] },
    'Dea still needs an area.',
    "Add who's coming",
    /^Group:/,
  ],
  [
    'a blank name',
    { ...samplePlan, travellers: samplePlan.travellers.map((person) => (person.id === ORGANIZER_ID ? person : { ...person, name: ' ' })) },
    'Every friend needs a name.',
    "Add who's coming",
    /^Group:/,
  ],
  ['no category', { ...samplePlan, category: null }, 'Pick what you want to do first.', 'Choose what to do', /^Choose:/],
])('%s: says so without searching, and leads to the right screen', async (_what, plan, body, button, place) => {
  await openResults(plan);

  expect(screen.getByText(body)).toBeOnTheScreen();
  expect(search).not.toHaveBeenCalled();
  await press(button);
  expect(screen.getByText(place)).toBeOnTheScreen();
});
