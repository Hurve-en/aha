import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import HomeScreen from '../app/index';
import { secureStorage, UNSAVED_PLAN_KEY } from '../client';
import { Text } from '../components';
import { leaveDeletedNews } from '../features/account/deletedNews';
import { samplePlan } from '../fixtures';
import { TestProviders } from '../fixtures/TestProviders';
import type { Session } from '../sessionContext';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';

const openHome = (initialUrl = '/', session?: Session) =>
  renderRouter(
    {
      index: HomeScreen,
      group: () => <Text>Group screen</Text>,
      plans: () => <Text>Saved plans screen</Text>,
      login: () => <Text>Login screen</Text>,
      'finish-saving': () => <Text>Finish saving screen</Text>,
    },
    { initialUrl, wrapper: ({ children }) => <TestProviders session={session}>{children}</TestProviders> },
  );
const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name }));

const keepOneFrom = (hoursAgo: number) =>
  secureStorage.setItem(
    UNSAVED_PLAN_KEY,
    JSON.stringify({
      id: 'sample-unsaved',
      title: 'Sample trip',
      organizerName: 'Dea',
      email: EMAIL,
      savedAt: Date.now() - hoursAgo * 60 * 60 * 1000,
      plan: { ...samplePlan, stops: ['cafe'], priceText: '', owner: null },
    }),
  );

beforeEach(() => mockItems.clear());
afterEach(() => {
  jest.useRealTimers();
});

test('says what the app does', async () => {
  await openHome();

  expect(screen.getByRole('header', { name: 'Meet somewhere fair for everyone' })).toBeOnTheScreen();
  expect(screen.getByText("Up to 5 outings in Cebu, with everyone's travel compared.")).toBeOnTheScreen();
});

test('starts a plan', async () => {
  await openHome();

  await userEvent.press(screen.getByRole('button', { name: 'Start a plan' }));

  expect(screen).toHavePathname('/group');
});

test('opens the saved plans, after logging in when nobody is', async () => {
  await openHome();
  await press('Log in to open saved plans');
  expect(screen).toHavePathnameWithParams('/login?next=plans');
});

test('logged in, it opens the saved plans right away', async () => {
  await openHome('/', { status: 'signed_in', email: EMAIL });
  expect(screen.queryByText('Log in to open saved plans')).toBeNull();
  await press('Saved plans');
  expect(screen).toHavePathname('/plans');
});

test('a plan whose saving was interrupted can be finished', async () => {
  await keepOneFrom(1);
  await openHome();
  expect(await screen.findByText('Sample trip')).toBeOnTheScreen();
  await press('Finish saving');
  expect(screen).toHavePathname('/finish-saving');
});

test('a plan that was saved meanwhile is gone when Home is shown again', async () => {
  await keepOneFrom(1);
  await openHome();
  await press('Finish saving');
  await secureStorage.removeItem(UNSAVED_PLAN_KEY);
  await act(async () => router.back());
  expect(screen).toHavePathname('/');
  expect(screen.queryByText('Sample trip')).toBeNull();
});

test('a plan older than a day is not offered', async () => {
  await keepOneFrom(25);
  await openHome();
  await act(async () => {});
  expect(screen.queryByRole('button', { name: 'Finish saving' })).toBeNull();
});

test('says once that the account is deleted', async () => {
  leaveDeletedNews('deleted');
  await openHome();
  expect(screen.getByText('Your account and saved plans are deleted.')).toBeOnTheScreen();
  await press('Start a plan');
  await act(async () => router.back());
  expect(screen).toHavePathname('/');
  expect(screen.queryByText('Your account and saved plans are deleted.')).toBeNull();
});

test('a link can never claim that the account is deleted', async () => {
  await openHome('/?deleted=1');
  expect(screen.queryByText(/deleted/)).toBeNull();
});

test('an unsaved plan can be removed from the phone, after one question', async () => {
  await keepOneFrom(1);
  await openHome();
  await press('Remove Sample trip');
  await press('Keep it');
  expect(mockItems.size).toBeGreaterThan(0);

  await press('Remove Sample trip');
  await press('Remove plan');
  await waitFor(() => expect(screen.queryByText('Sample trip')).toBeNull());
  expect(await secureStorage.getItem(UNSAVED_PLAN_KEY)).toBeNull();
});
