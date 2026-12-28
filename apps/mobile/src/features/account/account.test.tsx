import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, testRouter } from 'expo-router/testing-library';

import AccountRoute from '../../app/account';
import { Text } from '../../components';
import { planSummaries, samplePlan } from '../../fixtures';
import { refuse, startBackend, storeLogin } from '../../fixtures/backend';
import { PlanProvider } from '../../plan';
import { SessionProvider } from '../../session';
import { keepUnsavedPlan } from '../../unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';
let backend: Awaited<ReturnType<typeof startBackend>>;

const Home = () => <Text>Home, {useLocalSearchParams().deleted ? 'deleted' : 'nothing new'}</Text>;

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
      index: Home,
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
  await screen.findByText(/^Your login, 3 saved plans/);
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

  expect(await screen.findByText('Home, nothing new')).toBeOnTheScreen();
  expect(mockItems.size).toBe(0);
});

test('deleting asks first, then tells Home', async () => {
  await askToDelete();
  expect(backend.sentTo('delete_account')).toEqual([]);
  await confirm();

  expect(await screen.findByText('Home, deleted')).toBeOnTheScreen();
  expect(mockItems.size).toBe(0);
});

test('offline, nothing was deleted', async () => {
  backend.answers.delete_account = () => 'offline';
  await askToDelete();
  await confirm();

  expect(await screen.findByText(/^Nothing was deleted\./)).toBeOnTheScreen();
  expect(mockItems.size).toBeGreaterThan(0);
});

test('without an answer it never says that nothing was deleted, and a refused login on the next try means it worked', async () => {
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
  expect(await screen.findByText('Home, deleted')).toBeOnTheScreen();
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
