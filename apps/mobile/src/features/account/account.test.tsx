import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, testRouter } from 'expo-router/testing-library';

import AccountRoute from '../../app/account';
import HomeRoute from '../../app/index';
import { Text } from '../../components';
import { planSummaries, samplePlan } from '../../fixtures';
import { loginOf, refuse, startBackend, storeLogin } from '../../fixtures/backend';
import { PlanProvider } from '../../plan';
import { enterCode, SessionProvider } from '../../session';
import { keepUnsavedPlan } from '../../unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';
let backend: Awaited<ReturnType<typeof startBackend>>;

const DELETED = 'Your account and saved plans are deleted.';
const MAYBE_DELETED = "Your account may be deleted, but we couldn't check.";

async function openAccount() {
  await renderRouter(
    {
      _layout: () => (
        <SessionProvider>
          <PlanProvider>
            <Stack />
          </PlanProvider>
        </SessionProvider>
      ),
      index: HomeRoute,
      account: AccountRoute,
      login: () => <Text>Login screen</Text>,
    },
    { initialUrl: '/' },
  );
  await testRouter.push('/account');
}

const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name }));
async function askToDelete() {
  await openAccount();
  await press('Delete account');
  await screen.findByText(/^Deletes your login, 3 saved plans/);
}
/** The button in the sheet comes after the one that opened it. */
const confirm = () => userEvent.press(screen.getAllByRole('button', { name: 'Delete account' }).at(-1)!);

beforeEach(async () => {
  mockItems.clear();
  backend = await startBackend({ list_plans: () => ({ body: planSummaries }) });
  await storeLogin(EMAIL);
  await keepUnsavedPlan({ title: 'Sample', organizerName: 'Dea', email: EMAIL, plan: { ...samplePlan, stops: [], priceText: '', owner: null } });
});

afterEach(() => {
  backend.expectNoLogsWith(/example\.com|made-up|Dea/);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('logging out goes Home without a question, and leaves nothing on the phone', async () => {
  await openAccount();
  expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
  await press('Log out');

  expect(await screen.findByRole('button', { name: 'Start a plan' })).toBeOnTheScreen();
  expect(screen.queryByText(/deleted/)).toBeNull();
  expect(mockItems.size).toBe(0);
});

test('deleting asks first, then tells Home', async () => {
  await askToDelete();
  expect(backend.sentTo('delete_account')).toEqual([]);
  await confirm();

  expect(await screen.findByText(DELETED)).toBeOnTheScreen();
  expect(mockItems.size).toBe(0);
});

test('offline, nothing was deleted', async () => {
  backend.answers.delete_account = () => 'offline';
  await askToDelete();
  await confirm();

  expect(await screen.findByText(/^Nothing was deleted\./)).toBeOnTheScreen();
  expect(mockItems.size).toBeGreaterThan(0);
});

test('without an answer it never says that nothing was deleted, and a refused login on the next try only says it may be', async () => {
  backend.answers.delete_account = () => 'lost';
  await askToDelete();
  await confirm();
  expect(await screen.findByText("We couldn't tell if it was deleted")).toBeOnTheScreen();

  backend.answers.delete_account = () => 'offline';
  await press('Try again');
  await waitFor(() => expect(backend.sentTo('delete_account')).toHaveLength(2));
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeEnabled();
  expect(screen.queryByText(/Nothing was deleted/)).toBeNull();

  backend.answers.delete_account = () => refuse(401, 'signed_out');
  await press('Try again');
  expect(await screen.findByText(MAYBE_DELETED)).toBeOnTheScreen();
  expect(mockItems.size).toBe(0);
});

test('a login that stopped working is not a deleted account', async () => {
  await askToDelete();
  backend.answers.delete_account = () => refuse(401, 'signed_out');
  await confirm();

  expect(await screen.findByText("You're logged out")).toBeOnTheScreen();
  await press('Log in');
  expect(screen).toHavePathname('/login');
});

test('the next account is never told that it was deleted', async () => {
  backend.answers.delete_account = () => 'lost';
  await askToDelete();
  await confirm();
  await screen.findByText("We couldn't tell if it was deleted");
  await press('Keep it');

  backend.answers.verify = () => ({ body: loginOf('ben@example.com') });
  await act(async () => void (await enterCode('ben@example.com', '12345678')));
  expect(await screen.findByText('ben@example.com')).toBeOnTheScreen();
  await press('Delete account');
  await screen.findByText(/^Deletes your login, 3 saved plans/);
  backend.answers.delete_account = () => 'offline';
  await confirm();
  expect(await screen.findByText(/^Nothing was deleted\./)).toBeOnTheScreen();
  backend.answers.delete_account = () => refuse(401, 'signed_out');
  await press('Try again');

  expect(await screen.findByText("You're logged out")).toBeOnTheScreen();
  await act(() => router.back());
  expect(screen.queryByText(/deleted/)).toBeNull();
});
