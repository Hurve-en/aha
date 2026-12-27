import { beforeEach, expect, jest, test } from '@jest/globals';
import { useFonts } from 'expo-font';
import { renderRouter, screen } from 'expo-router/testing-library';

import RootLayout from './app/_layout';
import { Text } from './components';
import { usePlan } from './plan';

jest.mock('expo-font', () => ({
  ...jest.requireActual<typeof import('expo-font')>('expo-font'),
  useFonts: jest.fn(),
}));

function PeopleCount() {
  return <Text>{usePlan().travellers.length} in the plan</Text>;
}

const openApp = () => renderRouter({ _layout: RootLayout, index: PeopleCount });

beforeEach(() => {
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

test('shows the first screen with the shared plan once the font is ready', async () => {
  await openApp();

  expect(screen.getByText('1 in the plan')).toBeOnTheScreen();
  expect(jest.mocked(useFonts).mock.calls[0]?.[0]).toHaveProperty('PlusJakartaSans_500Medium');
  expect(jest.mocked(useFonts).mock.calls[0]?.[0]).toHaveProperty('PlusJakartaSans_700Bold');
});

test('waits for the font', async () => {
  jest.mocked(useFonts).mockReturnValue([false, null]);
  await openApp();

  expect(screen.queryByText('1 in the plan')).toBeNull();
});

test('still opens, in the system font, when the font fails', async () => {
  jest.mocked(useFonts).mockReturnValue([false, new Error('No font')]);
  await openApp();

  expect(screen.getByText('1 in the plan')).toBeOnTheScreen();
});
