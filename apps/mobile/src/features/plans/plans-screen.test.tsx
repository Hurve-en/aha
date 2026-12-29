import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { PlanSummary } from '@aha/api';
import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { act, renderRouter, screen, testRouter, waitFor, within } from 'expo-router/testing-library';
import { useLayoutEffect } from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';

import PlansRoute from '../../app/plans';
import { forgetLogin } from '../../client';
import { Text } from '../../components';
import { planSummaries } from '../../fixtures';
import { loginOf, refuse, startBackend, storeLogin, type Reply } from '../../fixtures/backend';
import { TestProviders } from '../../fixtures/TestProviders';
import { enterCode, SessionProvider, useSession } from '../../session';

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

let backend: Awaited<ReturnType<typeof startBackend>>;
const reply = (answer: Reply) => {
  backend.answers.list_plans = () => answer;
};
const answer = (plans: unknown) => reply({ body: plans });
const neverAnswer = () => {
  backend.answers.list_plans = () => new Promise(() => {});
};
const timesAsked = () => backend.sentTo('list_plans').length;
/** What the login screens do in the end. */
const logIn = (email: string) => act(() => enterCode(email, '123456'));

/** Told in the very frame that a login changes, before anything can still be corrected. */
let onLoginChange: ((account: string | null) => void) | null = null;
function LoginWatch() {
  const session = useSession();
  useLayoutEffect(() => {
    onLoginChange?.(session.status === 'signed_in' ? session.email : null);
  }, [session]);
  return null;
}

const openAt = (initialUrl: string) =>
  renderRouter(
    {
      _layout: () => (
        <TestProviders>
          <SessionProvider>
            <LoginWatch />
            <Stack />
          </SessionProvider>
        </TestProviders>
      ),
      index: () => <Text>Home screen</Text>,
      plans: PlansRoute,
      group: () => <Text>Group screen</Text>,
      account: () => <Text>Account screen</Text>,
      login: () => <Text>Login screen</Text>,
      'plan/[id]': () => <Text>One plan</Text>,
    },
    { initialUrl },
  );

async function openPlans() {
  await openAt('/');
  await testRouter.push('/plans');
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => userEvent.press(await screen.findByRole('button', { name }));
const header = (name: string) => screen.findByRole('header', { name });
const setPhone = (phone: { fontScale?: number; width?: number; height?: number }) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1, ...phone });

beforeEach(async () => {
  setPhone({});
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  mockItems.clear();
  backend = await startBackend({ verify: ({ body }) => ({ body: loginOf(String(body.email)) }) });
  await storeLogin('ana@example.com');
  answer(planSummaries);
});

afterEach(() => {
  onLoginChange = null;
  backend.expectNoLogsWith(/example\.com|made-up|Sample/);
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
  expect(timesAsked()).toBe(1);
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
  expect(timesAsked()).toBe(1);

  answer([sample]);
  await act(async () => testRouter.back());

  expect(await screen.findByRole('button', { name: /^Sample Saturday/ })).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
  expect(timesAsked()).toBe(2);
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
  neverAnswer();
  await openPlans();

  expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
  expect(screen.getByText(TOP_LINE)).toBeOnTheScreen();
  expect(screen.getAllByRole('button')).toHaveLength(2);
});

test('offline, VoiceOver hears it, and trying again loads the list', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  reply('offline');
  await openPlans();

  await header("You're offline");
  const body = 'They are still saved. Check your internet, then try again.';
  expect(screen.getByText(body)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(`You're offline. ${body}`);

  answer(planSummaries);
  await press('Try again');
  expect(await screen.findByRole('button', { name: /^Sample Saturday/ })).toBeOnTheScreen();
  expect(timesAsked()).toBe(2);
});

test.each<[string, Reply, string, string]>([
  ['no connection', 'lost', FAILED, 'They are still saved. Check your internet, then try again.'],
  ['a server error', { status: 500, body: {} }, FAILED, 'They are still saved. Something went wrong on our side. Try again.'],
  ['too many tries', { status: 429, body: {} }, 'Too many tries', 'They are still saved. Wait a few minutes, then try again.'],
])('explains %s without talking about a form', async (_case, failure, title, body) => {
  reply(failure);
  await openPlans();

  await header(title);
  expect(screen.getByText(body)).toBeOnTheScreen();
});

test('no answer in 10 seconds is about the internet too', async () => {
  jest.useFakeTimers({ now: NOW });
  neverAnswer();
  await openPlans();
  await act(async () => jest.advanceTimersByTime(10_000));

  await header(FAILED);
  expect(screen.getByText('They are still saved. Check your internet, then try again.')).toBeOnTheScreen();
});

const LOGGED_OUT = 'Log in again to open your saved plans. They are still saved.';

test('logged out, "Log in" opens the login, and coming back loads the plans once', async () => {
  mockItems.clear();
  await openPlans();

  await header("You're logged out");
  expect(screen.getByText(LOGGED_OUT)).toBeOnTheScreen();
  await press('Log in');
  expect(screen).toHavePathname('/login');
  expect(timesAsked()).toBe(0);

  await logIn('ana@example.com');
  await act(async () => testRouter.back());
  expect(await screen.findByText('Sample Birthday')).toBeOnTheScreen();
  expect(timesAsked()).toBe(1);
});

test('a login that the backend refuses is logged out too, and the next account sees only its own plans', async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');
  await press('Account');
  reply(refuse(401, 'signed_out'));
  await act(async () => testRouter.back());
  expect(await screen.findByText(LOGGED_OUT)).toBeOnTheScreen();

  answer([beachDay]);
  await press('Log in');
  await logIn('ben@example.com');
  await act(async () => testRouter.back());

  expect(await screen.findByText('Beach day')).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
});

test('a refused login that the phone could not forget is logged out too, and logging in loads the plans', async () => {
  reply(refuse(401, 'signed_out'));
  const forget = jest.spyOn(mockItems, 'delete').mockImplementation(() => {
    throw new Error('No storage');
  });
  await openPlans();
  expect(await screen.findByText(LOGGED_OUT)).toBeOnTheScreen();

  forget.mockRestore();
  answer(planSummaries);
  await press('Log in');
  await logIn('ana@example.com');
  await act(async () => testRouter.back());
  expect(await screen.findByText('Sample Birthday')).toBeOnTheScreen();
});

const openAccountAndReturn = async (meanwhile: () => void) => {
  await press('Account');
  meanwhile();
  await act(async () => testRouter.back());
};

test('coming back keeps the plans on the screen while they load again', async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');
  let finish: (reply: Reply) => void = () => {};
  await openAccountAndReturn(() => {
    backend.answers.list_plans = () => new Promise((resolve) => (finish = resolve));
  });
  await waitFor(() => expect(timesAsked()).toBe(2));

  expect(screen.getByText('Sample Birthday')).toBeOnTheScreen();
  expect(screen.queryByLabelText(LOADING)).toBeNull();

  await act(async () => finish({ body: [beachDay] }));
  expect(await screen.findByText('Beach day')).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
  expect(timesAsked()).toBe(2);
});

test.each<[string, Reply, string]>([
  ['offline', 'offline', "You're offline"],
  ['with a server error', { status: 500, body: {} }, FAILED],
])('coming back %s keeps the plans under a strip, and its "Try again" loads them', async (_case, failure, words) => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await openPlans();
  await screen.findByText('Sample Birthday');
  await openAccountAndReturn(() => reply(failure));

  expect(await screen.findByText(words)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(words);
  expect(screen.getByText('Sample Birthday')).toBeOnTheScreen();
  expect(timesAsked()).toBe(2);

  answer([beachDay]);
  await press('Try again');
  expect(await screen.findByText('Beach day')).toBeOnTheScreen();
  expect(screen.queryByText(words)).toBeNull();
  expect(timesAsked()).toBe(3);
});

test('coming back after the last plan was deleted shows the empty screen, and a failure after that is not hidden', async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');
  await openAccountAndReturn(() => answer([]));
  await header('No saved plans yet');
  expect(screen.queryByText('Sample Birthday')).toBeNull();

  await openAccountAndReturn(() => reply('offline'));
  await header("You're offline");
});

test('logging out drops the plans, also for the next login of the same account', async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');

  await act(() => forgetLogin());
  expect(screen.getByText(LOGGED_OUT)).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();

  neverAnswer();
  await logIn('ana@example.com');
  expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
});

test('a refused login that the phone could not forget drops the plans too', async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');
  jest.spyOn(mockItems, 'delete').mockImplementation(() => {
    throw new Error('No storage');
  });
  await openAccountAndReturn(() => reply(refuse(401, 'signed_out')));
  expect(await screen.findByText(LOGGED_OUT)).toBeOnTheScreen();

  await press('Log in');
  neverAnswer();
  await act(async () => testRouter.back());
  expect(await screen.findByLabelText(LOADING)).toBeOnTheScreen();
  expect(screen.queryByText('Sample Birthday')).toBeNull();
});

test("another account never sees the last one's plans, not even for one frame", async () => {
  await openPlans();
  await screen.findByText('Sample Birthday');
  const frames: { account: string | null; showsOldPlan: boolean }[] = [];
  onLoginChange = (account) => frames.push({ account, showsOldPlan: screen.queryByText('Sample Birthday') !== null });

  neverAnswer();
  await logIn('ben@example.com');

  expect(frames).toEqual([{ account: 'ben@example.com', showsOldPlan: false }]);
  await waitFor(() => expect(timesAsked()).toBe(2));
  expect(screen.queryByText('Sample Birthday')).toBeNull();
});

test('Back returns to the screen before', async () => {
  await openAt('/group');
  await testRouter.push('/plans');
  await press('Back');
  expect(screen).toHavePathname('/group');
});

test('opened by a link, it waits for the login and asks once', async () => {
  await openAt('/plans');
  expect(await screen.findByText('Sample Birthday')).toBeOnTheScreen();
  expect(timesAsked()).toBe(1);
});

test('Back goes Home when a link opened the list', async () => {
  await openAt('/plans');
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
