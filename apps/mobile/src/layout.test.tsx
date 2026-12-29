import { beforeEach, expect, jest, test } from '@jest/globals';
import { useFonts } from 'expo-font';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import RootLayout from './app/_layout';
import { Sheet, Text } from './components';
import { samplePlan } from './fixtures';
import { usePlan } from './plan';
import { useSession } from './session';
import { keepUnsavedPlan } from './unsavedPlan';

jest.mock('expo-font', () => ({
  ...jest.requireActual<typeof import('expo-font')>('expo-font'),
  useFonts: jest.fn(),
}));

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

function PeopleCount() {
  return (
    <Text>
      {usePlan().travellers.length} in the plan, {useSession().status}
    </Text>
  );
}

const openApp = () => renderRouter({ _layout: RootLayout, index: PeopleCount });

beforeEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

test('shows the first screen with the shared plan and login once the font is ready', async () => {
  await openApp();

  expect(await screen.findByText('1 in the plan, signed_out')).toBeOnTheScreen();
  expect(jest.mocked(useFonts).mock.calls[0]?.[0]).toHaveProperty('Geologica_500Medium');
  expect(jest.mocked(useFonts).mock.calls[0]?.[0]).toHaveProperty('Geologica_700Bold');
});

test('waits for the font', async () => {
  jest.mocked(useFonts).mockReturnValue([false, null]);
  await openApp();

  expect(screen.queryByText(/in the plan/)).toBeNull();
});

test('still opens, in the system font, when the font fails', async () => {
  jest.mocked(useFonts).mockReturnValue([false, new Error('No font')]);
  await openApp();

  expect(screen.getByText(/1 in the plan/)).toBeOnTheScreen();
});

test('an unsaved plan from days ago is gone as soon as the app opens', async () => {
  jest.spyOn(Date, 'now').mockReturnValueOnce(0);
  await keepUnsavedPlan({ title: 'Sample', organizerName: 'Dea', email: '', plan: { ...samplePlan, stops: [], priceText: '', owner: null } });
  expect(mockItems.size).toBeGreaterThan(0);

  await openApp();

  await waitFor(() => expect(mockItems.size).toBe(0));
});

test('covers the app and an open question while iOS shows it in the app switcher', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  await renderRouter({
    _layout: RootLayout,
    index: () => (
      <Sheet question="Delete a plan with names?" onKeep={() => {}}>
        <Text>Yes</Text>
      </Sheet>
    ),
  });
  const goTo = (state: AppStateStatus) =>
    act(async () => listen.mock.calls.forEach(([event, tell]) => event === 'change' && tell(state)));
  const covers = () => screen.queryAllByTestId('privacy-cover', { includeHiddenElements: true });
  expect(covers()).toHaveLength(0);

  await goTo('inactive');
  expect(covers()).toHaveLength(2);
  await goTo('active');
  expect(covers()).toHaveLength(0);
});
