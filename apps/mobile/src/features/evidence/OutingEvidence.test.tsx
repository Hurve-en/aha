import type { Outing, SuggestOutingsResponse } from '@aha/api';
import { beforeEach, expect, jest, test } from '@jest/globals';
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
import { OutingEvidence } from './OutingEvidence';

const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const TRAFFIC = 'Empty-road times. In Metro Cebu, daytime trips often take about twice as long, and rush hour longer.';
const FERRY = "ferry boarding and waiting, which can add a lot. Ferry fares aren't in the price.";

const resize = (change: Partial<typeof IPHONE>) =>
  act(async () => Dimensions.set({ window: { ...IPHONE, ...change }, screen: { ...IPHONE, ...change } }));

const evidence = ({ outings, origins }: SuggestOutingsResponse, index: number, plan: PlanState, onClose = () => {}) => (
  <OutingEvidence outings={outings} index={index} people={matchPeople(plan.travellers, origins)} onClose={onClose} />
);

const open = (answer: SuggestOutingsResponse, index = 0, plan: PlanState = samplePlan) => render(evidence(answer, index, plan));

const tiles = () => screen.getAllByLabelText(/^(?!Stop )[^.]*, \d+ (hour|minute)/);
const spokenTiles = () => tiles().map(({ props }) => String(props.accessibilityLabel));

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

beforeEach(() => resize({}));

test('can be closed', async () => {
  const onClose = jest.fn();
  await render(evidence(fiveOutings, 0, samplePlan, onClose));

  await userEvent.press(screen.getByRole('button', { name: 'Close' }));

  expect(onClose).toHaveBeenCalledTimes(1);
});

// The words

test.each([
  ['place 1', fivePlaces, 0, samplePlan, ['Longest trip: about 35 min on empty roads', 'Longest at the others: 41 min to 1h 22m.']],
  ['a farther place', fivePlaces, 1, samplePlan, ['About 6 min longer than place 1', "Ana's trip is the longest, 41 min."]],
  ['a tie decided by the total', tiedOutings, 1, samplePlan, ['Same longest trip as place 1, more travel in total', "Ana's trip is the longest, 40 min."]],
  ['one other place', tiedOutings, 0, samplePlan, ['Longest trip: about 40 min on empty roads', 'Longest at the other place: 40 min.']],
  ['outing 1', fiveOutings, 0, samplePlan, ['Longest travel: about 49 min, empty roads', "The trip home isn't counted."]],
  ['a farther outing', fiveOutings, 4, samplePlan, ['About 51 min longer than outing 1', "The trip home isn't counted."]],
  [
    'place 1 above places with a shorter longest trip',
    farFriendOutings,
    0,
    farFriendPlan,
    ['Longest trip: about 3h 49m on empty roads', 'Some lower places have a shorter longest trip, but add much more travel for the group.'],
  ],
  [
    'a place moved down',
    farFriendOutings,
    1,
    farFriendPlan,
    ['Shorter for Ben, but much longer for everyone else', 'About 2h 01m more per person, on average.'],
  ],
])('%s: says how fair it is', async (_name, answer, index, plan, lines) => {
  await open(answer, index, plan);

  for (const line of lines) expect(screen.getByText(line)).toBeOnTheScreen();
  expect(screen.getByText(lines[0] ?? '').parent?.children).toHaveLength(lines.length);
});

test('one person reads only about their own trip', async () => {
  await open(...withIndex(justYou(fivePlaces)));
  expect(screen.getByText('Your trip: about 15 min on empty roads')).toBeOnTheScreen();
  expect(spokenTiles()).toEqual(['You, 15 minutes.']);

  await screen.unmount();
  await open(...withIndex(justYou(fiveOutings)));
  expect(screen.getByText('Your travel: about 28 min, empty roads')).toBeOnTheScreen();
});

function withIndex([answer, plan]: [SuggestOutingsResponse, PlanState]) {
  return [answer, 0, plan] as const;
}

test('the only place says whose trip is longest, because there is nothing to compare', async () => {
  await open({ ...fivePlaces, outings: fivePlaces.outings.slice(0, 1) });

  expect(screen.getByText("Ben's trip is the longest, 35 min.")).toBeOnTheScreen();
  expect(screen.queryByText(/Longest at/)).toBeNull();
});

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

test('an outing moved down says both the average and that the trip home is left out', async () => {
  const stops = fiveOutings.outings[0]?.stops ?? [];
  const answer = movedBy([200, 200, 200, -30]);
  await open({ ...answer, outings: answer.outings.map((outing) => ({ ...outing, stops })) }, 1, farFriendPlan);

  expect(screen.getByText("The trip home isn't counted.")).toBeOnTheScreen();
  expect(screen.getByText('About 2h 23m more per person, on average.')).toBeOnTheScreen();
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
  expect(within(bowl).getByText('3')).toBeOnTheScreen();
  expect(within(bowl).getByText('+ 9 min')).toBeOnTheScreen();
  expect(within(bowl).getByText(/Very Long Sample Mall Name/).props.numberOfLines).toBeUndefined();
  expect(within(screen.getByLabelText("Stop 1, Sample Mall. Each person's own trip.")).getByText("each person's own trip")).toBeOnTheScreen();
  expect(within(screen.getByLabelText('Stop 2, Sample Cafe. 5 minutes from stop 1.')).getByText('+ 5 min')).toBeOnTheScreen();
});

test('one stop has no list of stops, sums or line about the trip home', async () => {
  await open(fivePlaces);

  expect(screen.queryByLabelText(/^Stop/)).toBeNull();
  expect(screen.queryByText(/\+/)).toBeNull();
  expect(screen.queryByText(/trip home/)).toBeNull();
});

// Ferries

test('a ferry between stops is marked on that part, and on nobody', async () => {
  await open(ferryBetweenStops);

  const leg = screen.getByLabelText('Stop 2, Island Bay. 2 hours 45 minutes from stop 1, by ferry, without boarding or waiting.');
  expect(within(leg).getByText('Ferry + 2h 45m')).toBeOnTheScreen();
  expect(screen.getByText(`These times leave out ${FERRY}`)).toBeOnTheScreen();
  for (const label of spokenTiles()) expect(label).not.toMatch(/ferry/);
});

test('names the one person whose own trip needs a ferry', async () => {
  await open(farFriendOutings, 0, farFriendPlan);

  expect(screen.getByText(`Ben's time leaves out ${FERRY}`)).toBeOnTheScreen();
  expect(spokenTiles()).toEqual([
    'Ben, 3 hours 49 minutes, longest. By ferry, without boarding or waiting.',
    'Cai, 34 minutes.',
    'You, 29 minutes.',
    'Ana, 24 minutes.',
  ]);
});

test('names everyone whose own trip needs a ferry, not only a few', async () => {
  await open(farFriendOutings, 1, farFriendPlan);

  expect(screen.getByText(`Need a ferry: Cai, you, Ana and Ben. These times leave out ${FERRY}`)).toBeOnTheScreen();
  expect(spokenTiles().filter((label) => label.includes('By ferry'))).toHaveLength(4);
});

test('a ferry for one person and another between stops are both told apart', async () => {
  const both = changed(ferryBetweenStops, ({ trips }) => ({
    trips: trips.map((trip, index) => (index === 1 ? { ...trip, to_first_stop: { ...trip.to_first_stop, needs_ferry: true } } : trip)),
  }));
  await open({ ...ferryBetweenStops, outings: [both] });

  expect(screen.getByText(`Needs a ferry to stop 1: Ana. These times leave out ${FERRY}`)).toBeOnTheScreen();
  expect(spokenTiles()[0]).toBe(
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

  expect(spokenTiles()).toEqual([
    'Ben, 49 minutes in total, longest. 35 minutes to stop 1, then 14 minutes between stops.',
    'Ana, 45 minutes in total. 31 minutes to stop 1, then 14 minutes between stops.',
    'Carlo, 33 minutes in total. 19 minutes to stop 1, then 14 minutes between stops.',
    'You, 28 minutes in total. 14 minutes to stop 1, then 14 minutes between stops.',
  ]);
  expect(within(screen.getByLabelText(/^Ben/)).getByText('35 + 14')).toBeOnTheScreen();
});

test('writes hours in a sum', async () => {
  await open(ferryBetweenStops);

  expect(within(screen.getByLabelText(/^Ana/)).getByText('52 + 2h 45')).toBeOnTheScreen();
});

test('two friends with the same name also show their area, and only their line of tiles gets taller', async () => {
  const travellers = tenPeoplePlan.travellers.map((person) => (person.name === 'Gia' ? { ...person, name: 'Ben' } : person));
  await open(tenPeopleOutings, 1, { ...tenPeoplePlan, travellers });

  expect(within(screen.getByLabelText(/^Ben from Guava/)).getByText('Guava')).toBeOnTheScreen();
  expect(within(screen.getByLabelText(/^Ben from Mango, Sample City/)).getByText('Mango, Sample City')).toBeOnTheScreen();
  const linesIn = (name: RegExp) => screen.getByLabelText(name).children.length;
  expect(linesIn(/^Ben from Guava/)).toBe(linesIn(/^Migs/));
  expect(linesIn(/^Migs/)).toBe(linesIn(/^Josh/) + 1);
});

function isInSidewaysScroll(element: ReturnType<typeof tiles>[number] | null | undefined): boolean {
  return element ? Boolean(element.props.horizontal) || isInSidewaysScroll(element.parent) : false;
}
const widthOf = (index: number) => Number(StyleSheet.flatten(tiles()[index]?.props.style).width);

test.each([
  ['one stop on a normal phone: 2 lines of 5', {}, 1, false, 70],
  ['one stop on a small phone: 1 line that scrolls', { width: 360, height: 640 }, 1, true, 59],
  ['several stops: 1 line that scrolls', {}, 3, true, 64],
  ['large text: 1 person per line, nothing scrolls sideways', { fontScale: 2 }, 3, false, 366],
])('10 people, %s', async (_name, phone, stopCount, scrolls, width) => {
  await resize(phone);
  const stops = fiveOutings.outings[0]?.stops ?? [];
  await open({ ...tenPeopleOutings, outings: [changed(tenPeopleOutings, (outing) => ({ stops: stopCount > 1 ? stops : outing.stops }))] }, 0, tenPeoplePlan);

  expect(tiles()).toHaveLength(10);
  expect(isInSidewaysScroll(tiles()[0])).toBe(scrolls);
  expect(widthOf(0)).toBe(width);
});

// VoiceOver

test('VoiceOver starts at the title, with times in full words, and moves there again for another outing', async () => {
  const focus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
  focus.mockClear();
  await open(farFriendOutings, 1, farFriendPlan);

  expect(focus).toHaveBeenCalledTimes(1);
  expect(focus.mock.calls[0]?.[1]).toBe('focus');
  expect(
    screen.getByLabelText('Shorter for Ben, but much longer for everyone else. About 2 hours 1 minute more per person, on average.'),
  ).toBeOnTheScreen();

  await screen.rerender(evidence(farFriendOutings, 1, farFriendPlan));
  expect(focus).toHaveBeenCalledTimes(1);
  await screen.rerender(evidence(farFriendOutings, 0, farFriendPlan));
  expect(focus).toHaveBeenCalledTimes(2);
});
