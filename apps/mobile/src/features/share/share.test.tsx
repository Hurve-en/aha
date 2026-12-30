import type { PlanView } from '@aha/api';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openPlan, shareLink, sharedPlan } from '../../fixtures';
import { refuse, startBackend, storeLogin, type Reply } from '../../fixtures/backend';
import { SharePlan } from './SharePlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const NOW = Date.parse('2026-12-30T16:30:00+08:00');
const MESSAGE = `Which of these works for you?\nhttps://aha.test/r#${shareLink.token}`;
const onGone = jest.fn();
const onCopy = jest.fn();

let backend: Awaited<ReturnType<typeof startBackend>>;
let share: jest.SpiedFunction<typeof Share.share>;
let now = NOW;

function PlanStandIn({ opened }: { opened: PlanView }) {
  const [plan, setPlan] = useState(opened);
  return (
    <SharePlan
      plan={plan}
      onShared={(dates) => setPlan((current) => ({ ...current, ...dates }))}
      onSeeAnswers={() => {}}
      onCopy={onCopy}
      onGone={onGone}
    />
  );
}
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const open = (plan: PlanView) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <PlanStandIn opened={plan} />
    </SafeAreaProvider>,
  );
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => userEvent.press(button(name));
async function pick(row: RegExp, at: string) {
  await press(row);
  await fireEvent(screen.getByTestId('picker'), 'change', { nativeEvent: { timestamp: Date.parse(at), utcOffset: 480 } });
  await press('Done');
}
const sent = () => backend.sentTo('create_share_link');

beforeEach(async () => {
  now = NOW;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  process.env.EXPO_PUBLIC_WEB_URL = 'https://aha.test';
  mockItems.clear();
  backend = await startBackend({ create_share_link: () => ({ body: shareLink }) });
  await storeLogin('ana@example.com');
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction', activityType: undefined });
});

afterEach(() => {
  backend.expectNoLogsWith(/example\.com|made-up|Carlo|aaaa/);
  jest.restoreAllMocks();
  jest.clearAllMocks();
  delete process.env.EXPO_PUBLIC_WEB_URL;
});

test('starts empty, and sends nothing without both a date and a time', async () => {
  await open(openPlan);
  await press('Share');
  expect(screen.getByText('Pick a date and a time')).toBeOnTheScreen();
  expect(button('Send link')).toBeDisabled();

  await pick(/^Date/, '2027-01-09T12:00:00+08:00');

  expect(button('Date, Sat, Jan 9')).toBeOnTheScreen();
  expect(button('Send link')).toBeDisabled();
  expect(sent()).toEqual([]);
});

test.each([
  ['a time that has passed', '2026-12-30T12:00:00+08:00', '2026-12-30T15:00:00+08:00', 'This time has passed. Pick a later one.'],
  ['more than 90 days ahead', '2027-03-30T12:00:00+08:00', '2027-03-30T17:00:00+08:00', 'Pick a time in the next 90 days.'],
])('%s is said, and nothing is sent', async (_case, day, time, problem) => {
  await open(openPlan);
  await press('Share');
  await pick(/^Date/, day);
  await pick(/^Time/, time);

  expect(screen.getByText(problem)).toBeOnTheScreen();
  expect(button('Send link')).toBeDisabled();
});

test('sends the time in the Philippines once, then only the sentence and the link', async () => {
  let give: (reply: Reply) => void = () => {};
  backend.answers.create_share_link = () => new Promise<Reply>((resolve) => (give = resolve));
  await open(openPlan);
  await press('Share');
  await pick(/^Date/, '2027-01-09T00:30:00+08:00');
  await pick(/^Time/, '2026-12-30T15:00:00+08:00');
  const send = button('Send link');
  await act(async () => {
    void fireEvent.press(send);
    void fireEvent.press(send);
  });
  await waitFor(() => expect(sent()).toHaveLength(1));
  await act(async () => give({ body: shareLink }));

  await waitFor(() => expect(share.mock.calls).toEqual([[{ message: MESSAGE }]]));
  expect(sent()).toEqual([{ p_plan_id: openPlan.id, p_starts_at: '2027-01-09T07:00:00.000Z' }]);
  expect(await screen.findByText('Sat, Jan 9, 3:00 PM')).toBeOnTheScreen();
  expect(screen.queryByText('When does it start?')).toBeNull();
});

test('sending again asks for the same link, without a new time', async () => {
  await open(sharedPlan);
  expect(screen.getByText('2 answered · 1 no response')).toBeOnTheScreen();
  await press('Send link');

  await waitFor(() => expect(share).toHaveBeenCalledWith({ message: MESSAGE }));
  expect(sent()).toEqual([{ p_plan_id: sharedPlan.id }]);
});

test('another start time is saved with the same link, and shown', async () => {
  backend.answers.create_share_link = () => ({ body: { ...shareLink, starts_at: '2027-01-10T07:00:00+00:00' } });
  await open(sharedPlan);
  await press(/^Change/);
  await pick(/^Date/, '2027-01-10T12:00:00+08:00');
  await press('Save and send link');

  expect(await screen.findByText('Sun, Jan 10, 3:00 PM')).toBeOnTheScreen();
  expect(sent()).toEqual([{ p_plan_id: sharedPlan.id, p_starts_at: '2027-01-10T07:00:00.000Z' }]);
});

test('a new link is made only after saying that the old one stops', async () => {
  await open(sharedPlan);
  await press(/^Change/);
  await press('Make a new link');
  expect(screen.getByText('The old link stops working right away.')).toBeOnTheScreen();
  expect(sent()).toEqual([]);
  await press('Make a new link');

  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(sent()).toEqual([{ p_plan_id: sharedPlan.id, p_replace: true }]);
});

test('without an address for the website, it says so and makes no link', async () => {
  delete process.env.EXPO_PUBLIC_WEB_URL;
  await open(openPlan);
  expect(screen.getByText("Links aren't ready yet.")).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();

  await open(sharedPlan);
  expect(screen.queryByRole('button', { name: 'Send link' })).toBeNull();
  expect(button('See answers')).toBeOnTheScreen();
});

test('a failure keeps what was picked and shares nothing, and a deleted plan is told to the screen', async () => {
  backend.answers.create_share_link = () => 'offline';
  await open(sharedPlan);
  await press(/^Change/);
  await pick(/^Date/, '2027-01-10T12:00:00+08:00');
  await press('Save and send link');
  expect(await screen.findByText("We couldn't make the link")).toBeOnTheScreen();
  expect(button('Date, Sun, Jan 10')).toBeOnTheScreen();

  backend.answers.create_share_link = () => refuse(404, 'not_found');
  await press('Save and send link');
  await waitFor(() => expect(onGone).toHaveBeenCalledTimes(1));
  expect(share).not.toHaveBeenCalled();
});

test.each<[string, Partial<PlanView>, string, string[], string[]]>([
  ['before the start', {}, '2027-01-09T14:59:00+08:00', ['Send link', 'Change the start time'], []],
  ['after the start', {}, '2027-01-09T15:00:00+08:00', ['Send link', 'Change the start time'], ['Answers are closed.']],
  ['a final outing', { final_outing: sharedPlan.outings[0] ?? null }, '2027-01-02T15:00:00+08:00', ['Send link'], ['Answers are closed.']],
  ['24 hours after the start', {}, '2027-01-10T15:00:00+08:00', ['Change people or stops'], ['This link has expired. To ask again, make a copy.']],
])('%s: offers only what still works', async (_case, change, at, buttons, words) => {
  now = Date.parse(at);
  await open({ ...sharedPlan, ...change });

  expect(screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel).sort()).toEqual(['See answers', ...buttons].sort());
  for (const text of ['Answers are closed.', 'This link has expired. To ask again, make a copy.']) {
    expect(screen.queryAllByText(text)).toHaveLength(words.includes(text) ? 1 : 0);
  }
});

test('is not there without friends, or for a final outing that was never shared', async () => {
  await open({ ...openPlan, friends: [] });
  expect(screen.queryAllByText(/./)).toEqual([]);
  await open({ ...openPlan, final_outing: openPlan.outings[0] ?? null });
  expect(screen.queryAllByText(/./)).toEqual([]);
});
