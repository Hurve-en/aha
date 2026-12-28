import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { PlanSummary } from '@aha/api';
import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { act, renderRouter, screen, testRouter, waitFor, within } from 'expo-router/testing-library';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';

import PlansRoute from '../../app/plans';
import { forgetLogin, secureStorage } from '../../client';
import { Text } from '../../components';
import { planSummaries } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import type { Session } from '../../sessionContext';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const NOW = Date.parse('2026-12-28T12:00:00+08:00');
const TOP_LINE = "Plans are deleted 30 days after their last change. Opening one doesn't count.";
const FAILED = "We couldn't get your saved plans";
const LOADING = 'Loading your saved plans';

const [sample] = planSummaries as [PlanSummary];
const planOf = (change: Partial<PlanSummary>): PlanSummary => ({ ...sample, ...change });
const beachDay = planOf({ id: 'beach-day', title: 'Beach day', categories: ['beach'], budget_pesos: 0, deletes_at: '2026-12-30T04:00:00+00:00' });

let fetchMock: jest.SpiedFunction<typeof fetch>;
const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
const failToConnect = (message: string) => fetchMock.mockRejectedValue(new Error(message));

const logIn = (email: string) =>
  secureStorage.setItem(
    'aha-login',
    JSON.stringify({
      access_token: `made-up-${email}`,
      refresh_token: 'made-up-refresh',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: NOW / 1000 + 3600,
      user: { id: `made-up-${email}`, email },
    }),
  );

let changeSession: (session: Session) => void;
function Layout() {
  const [session, setSession] = useState<Session>({ status: 'signed_in', email: 'ana@example.com' });
  useEffect(() => {
    changeSession = setSession;
  }, []);
  return (
    <TestProviders session={session}>
      <Stack />
    </TestProviders>
  );
}

const openPlans = (initialUrl = '/plans') =>
  renderRouter(
    {
      _layout: Layout,
      index: () => <Text>Home screen</Text>,
      plans: PlansRoute,
      group: () => <Text>Group screen</Text>,
      account: () => <Text>Account screen</Text>,
      'plan/[id]': () => <Text>One plan</Text>,
    },
    { initialUrl },
  );

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => userEvent.press(await screen.findByRole('button', { name }));
const header = (name: string) => screen.findByRole('header', { name });
const setPhone = (phone: { fontScale?: number; width?: number; height?: number }) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1, ...phone });

beforeEach(async () => {
  setPhone({});
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  fetchMock = jest.spyOn(globalThis, 'fetch');
  fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
  await forgetLogin();
  mockItems.clear();
  await logIn('ana@example.com');
  fetchMock.mockClear();
  answer(planSummaries);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('lists the plans in the order the backend gives, asking once', async () => {
  const titles = ['Zebra night', 'Apple day', 'Mango trip'];
  answer(titles.map((title) => planOf({ id: title, title })));
  await openPlans();

  expect(await screen.findByText(TOP_LINE)).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Saved plans' })).toBeOnTheScreen();
  const rows = await screen.findAllByRole('button', { name: /Will be deleted/ });
  expect(rows.map(({ props }) => props.accessibilityLabel.split('.')[0])).toEqual(titles);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('a row shows and says the title, stops, price and date, and Final only on a final plan', async () => {
  await openPlans();

  const final = await screen.findByRole('button', {
    name: 'Sample Birthday. Final. Malls, then Cafes, then Games, up to 1,500 pesos each. Will be deleted on January 27.',
  });
  expect(within(final).getByText('Sample Birthday')).toBeOnTheScreen();
  expect(within(final).getByText('Final')).toBeOnTheScreen();
  expect(within(final).getByText('Malls, then Cafes, then Games, up to ₱1,500 each')).toBeOnTheScreen();
  expect(within(final).getByText('Will be deleted on Jan 27')).toBeOnTheScreen();
  expect(within(button(/^Sample Saturday\. Malls/)).queryByText('Final')).toBeNull();
});

test('only a plan with 3 days or less left has a bold date', async () => {
  answer([beachDay, sample]);
  await openPlans();

  const fontOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).fontFamily;
  await screen.findByText('Beaches, free only');
  expect(fontOf('Will be deleted in 2 days, on Dec 30')).toMatch(/Bold/);
  expect(fontOf('Will be deleted on Jan 27')).not.toMatch(/Bold/);
});

test('a plan whose time ends while the list is open is not promised any more days', async () => {
  answer([planOf({ title: 'Short trip', deletes_at: '2026-12-28T12:00:30+08:00' })]);
  jest.useFakeTimers({ now: NOW });
  await openPlans();
  expect(await screen.findByText('Will be deleted today, on Dec 28')).toBeOnTheScreen();

  await act(async () => jest.advanceTimersByTime(60_000));

  expect(screen.getByText('Deleted on Dec 28')).toBeOnTheScreen();
  expect(screen.queryByText(/Will be deleted/)).toBeNull();
});

test('a kind of stop from a newer backend does not break the list', async () => {
  answer([{ ...sample, categories: ['mall', 'surprise'], budget_pesos: null }]);
  await openPlans();

  expect(await screen.findByText('Malls')).toBeOnTheScreen();
});

test('a row opens its plan, and coming back loads the list again', async () => {
  await openPlans();
  await press(/^Sample Birthday/);
  expect(screen).toHavePathname('/plan/00000000-0000-4000-8000-000000000002');
  expect(fetchMock).toHaveBeenCalledTimes(1);

  answer([sample]);
  await act(async () => testRouter.back());

  expect(await screen.findByRole('button', { name: /^Sample Saturday/ })).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('the account icon opens the account, from the list and from the empty screen', async () => {
  await openPlans();
  await press('Account');
  expect(screen).toHavePathname('/account');

  answer([]);
  await act(async () => testRouter.back());
  await header('No saved plans yet');
  await press('Account');
  expect(screen).toHavePathname('/account');
});

test('without plans, it offers to start one', async () => {
  answer([]);
  await openPlans();

  await header('No saved plans yet');
  expect(screen.getByText('Start a plan, then tap Save on the results.')).toBeOnTheScreen();
  await press('Start a plan');
  expect(screen).toHavePathname('/group');
});

test('says that it is loading, without rows to tap', async () => {
  fetchMock.mockReturnValue(new Promise(() => {}));
  await openPlans();

  expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
  expect(screen.getByText(TOP_LINE)).toBeOnTheScreen();
  expect(screen.getAllByRole('button')).toHaveLength(2);
});

test('offline, VoiceOver hears it, and trying again loads the list', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  failToConnect('The Internet connection appears to be offline.');
  await openPlans();

  await header("You're offline");
  const body = 'They are still saved. Check your internet, then try again.';
  expect(screen.getByText(body)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(`You're offline. ${body}`);

  answer(planSummaries);
  await press('Try again');
  expect(await screen.findByRole('button', { name: /^Sample Saturday/ })).toBeOnTheScreen();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test.each([
  ['no connection', () => failToConnect('Network request failed'), FAILED, 'They are still saved. Check your internet, then try again.'],
  ['a server error', () => answer({ message: '' }, 500), FAILED, 'They are still saved. Check your internet, then try again.'],
  ['too many tries', () => answer({ message: '' }, 429), 'Too many tries', 'They are still saved. Wait a few minutes, then try again.'],
])('explains %s without talking about a form', async (_case, fail, title, body) => {
  fail();
  await openPlans();

  await header(title);
  expect(screen.getByText(body)).toBeOnTheScreen();
});

test('logged out, it says so and shows no plans', async () => {
  mockItems.clear();
  await openPlans();

  await header("You're logged out");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("another account never sees the last one's plans", async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');

  fetchMock.mockReturnValue(new Promise(() => {}));
  await logIn('ben@example.com');
  await act(async () => changeSession({ status: 'signed_in', email: 'ben@example.com' }));

  expect(screen.queryByText('Sample Birthday')).toBeNull();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
});

test('Back returns to the screen before', async () => {
  await openPlans('/group');
  await testRouter.push('/plans');
  await press('Back');
  expect(screen).toHavePathname('/group');
});

test('Back goes Home when a link opened the list', async () => {
  await openPlans();
  await press('Back');
  expect(screen).toHavePathname('/');
});

test.each([
  ['very large text', { fontScale: 3.1 }],
  ['a small iPhone', { width: 375, height: 667 }],
])('with %s, long words are never cut', async (_case, phone) => {
  setPhone(phone);
  const title = 'A very long title for a very long day with everyone we know, 80 letters or so';
  answer([planOf({ title, is_final: true, deletes_at: beachDay.deletes_at })]);
  await openPlans();

  await screen.findByText(title);
  for (const words of [title, 'Final', /^Malls, then/, /^Will be deleted/, TOP_LINE]) {
    expect(screen.getByText(words).props.numberOfLines).toBeUndefined();
  }
});

test('with very large text, the picture is above the words', async () => {
  setPhone({ fontScale: 1.4 });
  await openPlans();

  expect(await screen.findByRole('button', { name: /^Sample Saturday/ })).toHaveStyle({ flexDirection: 'column' });
});
