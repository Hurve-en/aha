import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/index';

test('shows the app name as the heading', async () => {
  await render(<HomeScreen />);

  expect(screen.getByRole('header', { name: 'AHA' })).toBeOnTheScreen();
});
