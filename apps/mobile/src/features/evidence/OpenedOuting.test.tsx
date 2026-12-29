import type { Outing, SuggestOutingsResponse } from '@aha/api';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';

import {
  farFriendOutings,
  farFriendPlan,
  ferryBetweenStops,
  fiveOutings,
  fivePlaces,
  samplePlan,
  tenPeopleOutings,
  tenPeoplePlan,
  tiedOutings,
} from '../../fixtures';
import { matchPeople } from '../../outing';
import type { PlanState } from '../../plan';
import { TestProviders } from '../../fixtures/TestProviders';
import { Text } from '../../components';
import { CloseBar, OpenedOuting } from './OpenedOuting';

const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const TRAFFIC = 'Without traffic. Daytime often takes about twice as long.';
const FERRY = 'ferry boarding and waiting, which can add a lot.';

const resize = (change: Partial<typeof IPHONE>) =>
  act(async () => Dimensions.set({ window: { ...IPHONE, ...change }, screen: { ...IPHONE, ...change } }));

const opened = ({ outings, origins }: SuggestOutingsResponse, index: number, plan: PlanState, onClose = () => {}, isFirstTime = false) => (
  <TestProviders>
    <OpenedOuting
      outings={outings}
      index={index}
      people={matchPeople(plan.travellers, origins)}
      lines={null}
      isFirstTime={isFirstTime}
      top={<CloseBar tag="Outing 1" onClose={onClose} />}
      buttons={<Text>The buttons</Text>}
      onShowMap={() => {}}
    />
  </TestProviders>
);

const open = (answer: SuggestOutingsResponse, index = 0, plan: PlanState = samplePlan) => render(opened(answer, index, plan));

const bars = () => screen.getAllByLabelText(/^(?!Stop )[^.]*, \d+ (hour|minute)/);
const spokenBars = () => bars().map(({ props }) => String(props.accessibilityLabel));

/** The first outing of an answer, changed. */
const changed = (answer: SuggestOutingsResponse, change: (outing: Outing) => Partial<Outing>): Outing => {
  const [first] = answer.outings;
  if (!first) throw new Error('The sample answer is empty');
  return { ...first, ...change(first) };
};

const justYou = (answer: SuggestOutingsResponse): [SuggestOutingsResponse, PlanState] => [
  {
    ...answer,
    origins: answer.origins.slice(0, 1),
    outings: answer.outings.map((outing) => {
      const trips = outing.trips.slice(0, 1);
      const total = trips[0]?.total_minutes ?? 0;
      return { ...outing, trips, longest_total_minutes: total, group_total_minutes: total };
    }),
  },
  { ...samplePlan, travellers: samplePlan.travellers.slice(0, 1) },
];

afterEach(() => {
  jest.restoreAllMocks();
});

beforeEach(() => resize({}));

test('can be closed, and keeps its own buttons at the bottom', async () => {
  const onClose = jest.fn();
  await render(opened(fiveOutings, 0, samplePlan, onClose));

  await userEvent.press(screen.getByRole('button', { name: 'Close' }));

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.getByText('The buttons')).toBeOnTheScreen();
});

// The words

test.each([
  ['place 1', fivePlaces, 0, samplePlan, ["minutes is the longest trip. It's Ben's."]],
  ['a farther place', fivePlaces, 1, samplePlan, ["minutes is the longest trip. It's Ana's.", 'About 6 min longer than place 1']],
  ['a tie decided by the total', tiedOutings, 1, samplePlan, ["minutes is the longest trip. It's Ana's.", 'Same longest trip as place 1, more travel in total']],
  ['outing 1', fiveOutings, 0, samplePlan, ["minutes is the longest travel. It's Ben's."]],
  ['a farther outing, in hours', fiveOutings, 4, samplePlan, ["is the longest travel. It's Ben's.", 'About 51 min longer than outing 1']],
  [
    'a place moved down',
    farFriendOutings,
    1,
    farFriendPlan,
    ["is the longest trip. It's Cai's.", 'Shorter for Ben, but much longer for everyone else', 'About 2h 01m more per person, on average.'],
  ],
])('%s: says how fair it is', async (_name, answer, index, plan, lines) => {
  await open(answer, index, plan);

  for (const line of lines) expect(screen.getByText(line)).toBeOnTheScreen();
  if (lines.length === 1) expect(screen.queryByText(/than (place|outing) 1/)).toBeNull();
});

test('one person reads only about their own trip', async () => {
  await open(...withIndex(justYou(fivePlaces)));
  expect(screen.getByText('minutes is your trip.')).toBeOnTheScreen();
  expect(spokenBars()).toEqual(['You, 15 minutes.']);

  await screen.unmount();
  await open(...withIndex(justYou(fiveOutings)));
  expect(screen.getByText('minutes is your travel.')).toBeOnTheScreen();
});

test('two people who share the longest trip are both named', async () => {
  const shared = changed(fivePlaces, ({ trips }) => ({
    trips: trips.map((trip, index) => (index === 1 ? { to_first_stop: { ...trip.to_first_stop, minutes: 35 }, total_minutes: 35 } : trip)),
  }));
  await open({ ...fivePlaces, outings: [shared] });

  expect(screen.getByText('minutes is the longest trip. Ana and Ben share it.')).toBeOnTheScreen();
});

function withIndex([answer, plan]: [SuggestOutingsResponse, PlanState]) {
  return [answer, 0, plan] as const;
}

test("doesn't claim more travel when the total is also the same", async () => {
  const twin = changed(tiedOutings, () => ({}));
  await open({ ...tiedOutings, outings: [twin, twin] }, 1);

  expect(screen.getByText('Same longest trip and same total as place 1')).toBeOnTheScreen();
});

/** Moved down: everyone's trip to the first beach changes by these minutes. */
const movedBy = (changes: number[]): SuggestOutingsResponse => {
  const second = changed(farFriendOutings, ({ trips }) => {
    const moved = trips.map((trip, index) => {
      const minutes = trip.to_first_stop.minutes + (changes[index] ?? 0);
      return { to_first_stop: { ...trip.to_first_stop, minutes }, total_minutes: minutes };
    });
    const totals = moved.map(({ total_minutes }) => total_minutes);
    return {
      trips: moved,
      longest_total_minutes: Math.max(...totals),
      group_total_minutes: totals.reduce((sum, value) => sum + value, 0),
      moved_down: true,
    };
  });
  return { ...farFriendOutings, outings: [changed(farFriendOutings, () => ({})), second] };
};

test.each([
  ['someone else hardly changes', [200, 10, 200, -30], 'Shorter for Ben, but much more travel for the group'],
  ['two gain, one of them the organizer', [-5, 200, 200, -30], 'Shorter for Ben and you, but much longer for everyone else'],
  ['three gain', [-5, -5, 400, -30], 'Shorter for 3 people, but much longer for everyone else'],
  ['nobody gains', [150, 150, 150, 10], 'Much more travel for the group than place 1'],
])('a place moved down when %s', async (_name, changes, title) => {
  await open(movedBy(changes), 1, farFriendPlan);

  expect(screen.getByText(title)).toBeOnTheScreen();
});

test('always says how far off the times can be, and never promises one', async () => {
  for (const [answer, plan] of [[fivePlaces, samplePlan], [fiveOutings, samplePlan], [farFriendOutings, farFriendPlan]] as const) {
    for (const index of answer.outings.keys()) {
      await open(answer, index, plan);
      expect(screen.getByText(TRAFFIC)).toBeOnTheScreen();
      expect(screen.queryByText(/or less|at most|₱0|free/i)).toBeNull();
      await screen.unmount();
    }
  }
});

// The stops

test('numbers the stops with full names, and keeps the travel between them apart from the own trips', async () => {
  await open(fiveOutings);

  const bowl = screen.getByLabelText('Stop 3, Sample Bowl (Inside the Very Long Sample Mall Name). 9 minutes from stop 2.');
  expect(within(bowl).getByText(/^3\. /)).toBeOnTheScreen();
  expect(within(bowl).getByText('+ 9 min from stop 2')).toBeOnTheScreen();
  expect(within(bowl).getByText(/Very Long Sample Mall Name/).props.numberOfLines).toBeUndefined();
  expect(screen.getByLabelText("Stop 1, Sample Mall. Each person's own trip.")).toBeOnTheScreen();
  expect(within(screen.getByLabelText('Stop 2, Sample Cafe. 5 minutes from stop 1.')).getByText('+ 5 min from stop 1')).toBeOnTheScreen();
});

test('one stop has no numbered stops or sums', async () => {
  await open(fivePlaces);

  expect(screen.queryByLabelText(/^Stop/)).toBeNull();
  expect(screen.queryByText(/\+/)).toBeNull();
});

// Ferries

test('a ferry between stops is marked on that part, and on nobody', async () => {
  await open(ferryBetweenStops);

  const leg = screen.getByLabelText('Stop 2, Island Bay. 2 hours 45 minutes from stop 1, by ferry, without boarding or waiting.');
  expect(within(leg).getByText('Ferry + 2h 45m from stop 1')).toBeOnTheScreen();
  expect(screen.getByText(`These times leave out ${FERRY}`)).toBeOnTheScreen();
  for (const label of spokenBars()) expect(label).not.toMatch(/ferry/);
});

test('names the one person whose own trip needs a ferry', async () => {
  await open(farFriendOutings, 0, farFriendPlan);

  expect(screen.getByText(`Ben's time leaves out ${FERRY}`)).toBeOnTheScreen();
  expect(spokenBars()).toEqual([
    'Ben, 3 hours 49 minutes, longest. By ferry, without boarding or waiting.',
    'Cai, 34 minutes.',
    'You, 29 minutes.',
    'Ana, 24 minutes.',
  ]);
});

test('counts everyone whose own trip needs a ferry, and marks each of their bars', async () => {
  await open(farFriendOutings, 1, farFriendPlan);

  expect(screen.getByText(`4 people's times leave out ${FERRY}`)).toBeOnTheScreen();
  expect(spokenBars().filter((label) => label.includes('By ferry'))).toHaveLength(4);
  expect(screen.getAllByText(/ · ferry$/)).toHaveLength(4);
});

test('a ferry for one person and another between stops are both told apart', async () => {
  const both = changed(ferryBetweenStops, ({ trips }) => ({
    trips: trips.map((trip, index) => (index === 1 ? { ...trip, to_first_stop: { ...trip.to_first_stop, needs_ferry: true } } : trip)),
  }));
  await open({ ...ferryBetweenStops, outings: [both] });

  expect(screen.getByText(`These times leave out ${FERRY}`)).toBeOnTheScreen();
  expect(screen.getByText('Ana · ferry')).toBeOnTheScreen();
  expect(spokenBars()[0]).toBe(
    'Ana, 3 hours 37 minutes in total, longest. 52 minutes to stop 1, by ferry, without boarding or waiting, then 2 hours 45 minutes between stops.',
  );
});

test('no ferry, no ferry words', async () => {
  await open(fiveOutings);

  expect(screen.queryByText(/ferry/i)).toBeNull();
});

// Everyone's time

test("lists everyone's own trip, the shared travel and the total, longest first", async () => {
  await open(fiveOutings);

  expect(spokenBars()).toEqual([
    'Ben, 49 minutes in total, longest. 35 minutes to stop 1, then 14 minutes between stops.',
    'Ana, 45 minutes in total. 31 minutes to stop 1, then 14 minutes between stops.',
    'Carlo, 33 minutes in total. 19 minutes to stop 1, then 14 minutes between stops.',
    'You, 28 minutes in total. 14 minutes to stop 1, then 14 minutes between stops.',
  ]);
  expect(within(screen.getByLabelText(/^Ben/)).getByText('35 +\u00a014')).toBeOnTheScreen();
});

test('writes hours in a sum', async () => {
  await open(ferryBetweenStops);

  expect(within(screen.getByLabelText(/^Ana/)).getByText('52 +\u00a02h\u00a045m')).toBeOnTheScreen();
});

test('two friends with the same name also show their area', async () => {
  const travellers = tenPeoplePlan.travellers.map((person) => (person.name === 'Gia' ? { ...person, name: 'Ben' } : person));
  await open(tenPeopleOutings, 1, { ...tenPeoplePlan, travellers });

  expect(within(screen.getByLabelText(/^Ben from Guava/)).getByText('Guava')).toBeOnTheScreen();
  expect(within(screen.getByLabelText(/^Ben from Mango, Sample City/)).getByText('Mango, Sample City')).toBeOnTheScreen();
});

test("a bar is as long as that person's share of the longest, and its solid part is their own trip", async () => {
  await open(fiveOutings);
  const growOf = (name: RegExp, part: string) => StyleSheet.flatten(within(screen.getByLabelText(name)).getByTestId(part).props.style).flexGrow;

  expect(growOf(/^Ben/, 'bar')).toBe(1);
  expect(growOf(/^You/, 'bar')).toBeCloseTo(28 / 49);
  expect(growOf(/^You/, 'own-trip')).toBeCloseTo(14 / 28);
});

const areBarsOut = () =>
  screen.getAllByTestId('bar-slide').map((bar) => StyleSheet.flatten(bar.props.style).transform[0].translateX === 0);

test.each([true, false])('opened for the first time: %s, only then the bars still have to slide out', async (isFirstTime) => {
  await render(opened(fiveOutings, 0, samplePlan, undefined, isFirstTime));

  expect(new Set(areBarsOut())).toEqual(new Set([!isFirstTime]));
});

test('with Reduce Motion the bars are out at once', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  await render(opened(fiveOutings, 0, samplePlan, undefined, true));
  await act(async () => {});
  // The phone moves the bars itself, so a test only sees where they are when they are drawn again.
  await screen.rerender(opened(fiveOutings, 0, samplePlan, undefined, true));

  expect(new Set(areBarsOut())).toEqual(new Set([true]));
});

test.each([
  ['normal text', {}, 'Josh'],
  ['very large text', { fontScale: 2 }, 'Josh, 1h 02m'],
])('10 people each have a bar with %s', async (_name, phone, josh) => {
  await resize(phone);
  await open(tenPeopleOutings, 0, tenPeoplePlan);

  expect(bars()).toHaveLength(10);
  expect(screen.getByText(josh)).toBeOnTheScreen();
});

// VoiceOver

test('VoiceOver starts at the words, with times in full', async () => {
  const focus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
  focus.mockClear();
  await open(farFriendOutings, 1, farFriendPlan);

  expect(focus).toHaveBeenCalledTimes(1);
  expect(focus.mock.calls[0]?.[1]).toBe('focus');
  expect(
    screen.getByLabelText(
      "3 hours 27 minutes is the longest trip. It's Cai's. Shorter for Ben, but much longer for everyone else. About 2 hours 1 minute more per person, on average.",
    ),
  ).toBeOnTheScreen();
});
