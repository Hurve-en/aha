import { expect, test } from '@jest/globals';
import { screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import HomeScreen from '../app/index';
import { Text } from '../components';
import { TestProviders } from '../fixtures/TestProviders';

const openHome = () =>
  renderRouter({ index: HomeScreen, group: () => <Text>Group screen</Text> }, { wrapper: TestProviders });

test('says what the app does', async () => {
  await openHome();

  expect(screen.getByRole('header', { name: 'Meet somewhere fair for everyone' })).toBeOnTheScreen();
  expect(screen.getByText(/AHA finds up to 5 outings in Cebu/)).toBeOnTheScreen();
});

test('starts a plan', async () => {
  await openHome();

  await userEvent.press(screen.getByRole('button', { name: 'Start a plan' }));

  expect(screen).toHavePathname('/group');
});
