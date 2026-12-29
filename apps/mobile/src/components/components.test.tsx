import { afterEach, expect, jest, test } from '@jest/globals';
import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert, Linking, StyleSheet } from 'react-native';

import { TestProviders } from '../fixtures/TestProviders';
import { size } from '../theme';
import { Button, CATEGORIES, Credit, Header, Message, MessageScreen, pesos, Screen, spokenTime, Text, tripTime, tripTimeParts } from './index';

afterEach(() => {
  jest.restoreAllMocks();
});

test('a button calls its action once per tap', async () => {
  const onPress = jest.fn();
  await render(<Button label="Start a plan" onPress={onPress} />);

  await userEvent.press(screen.getByRole('button', { name: 'Start a plan' }));

  expect(onPress).toHaveBeenCalledTimes(1);
});

test('a loading button keeps its label, says it is busy and ignores taps', async () => {
  const onPress = jest.fn();
  await render(<Button label="Try again" loading onPress={onPress} />);
  const button = screen.getByRole('button', { name: 'Try again' });

  await userEvent.press(button);

  expect(button).toBeBusy();
  expect(onPress).not.toHaveBeenCalled();
});

test('a disabled button shows why, and ignores taps', async () => {
  const onPress = jest.fn();
  await render(<Button label="Choose what to do" disabledReason="Dea still needs an area" onPress={onPress} />);
  const button = screen.getByRole('button', { name: 'Choose what to do' });

  await userEvent.press(button);

  expect(button).toBeDisabled();
  expect(screen.getByText('Dea still needs an area')).toBeOnTheScreen();
  expect(onPress).not.toHaveBeenCalled();
});

test('the header names the screen, goes back and offers one action', async () => {
  const onBack = jest.fn();
  const onFilter = jest.fn();
  await render(
    <Header
      title="3 fair places"
      subtitle="Restaurants · 5 people"
      onBack={onBack}
      action={{ icon: 'tune-variant', label: 'Change filters', onPress: onFilter }}
    />,
  );

  expect(screen.getByRole('header', { name: '3 fair places' })).toBeOnTheScreen();
  expect(screen.getByText('Restaurants · 5 people')).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button', { name: 'Back' }));
  await userEvent.press(screen.getByRole('button', { name: 'Change filters' }));
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(onFilter).toHaveBeenCalledTimes(1);
});

test('icon buttons are big enough to touch', async () => {
  await render(<Header title="Who's coming?" onBack={() => {}} />);

  const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Back' }).props.style);

  expect(style).toMatchObject({ width: size.iconButton, height: size.iconButton });
});

test.each([true, false])('a screen shows its header, content and footer (scroll: %s)', async (scroll) => {
  await render(
    <Screen header={<Text>Top</Text>} footer={<Text>Bottom</Text>} scroll={scroll}>
      <Text>Middle</Text>
    </Screen>,
    { wrapper: TestProviders },
  );

  for (const text of ['Top', 'Middle', 'Bottom']) expect(screen.getByText(text)).toBeOnTheScreen();
});

test('a message has a heading and a body', async () => {
  await render(<Message icon="bowling" title="Nothing for ₱200 or less" body="Your friends and areas are kept." />);

  expect(screen.getByRole('header', { name: 'Nothing for ₱200 or less' })).toBeOnTheScreen();
  expect(screen.getByText('Your friends and areas are kept.')).toBeOnTheScreen();
});

test('the credit opens the OpenStreetMap copyright page', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await render(<Credit />);

  await userEvent.press(screen.getByRole('link', { name: 'Shown by area · © OpenStreetMap contributors' }));

  expect(openURL).toHaveBeenCalledWith('https://www.openstreetmap.org/copyright');
});

test('says where the credit leads when the page cannot open', async () => {
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No browser'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<Credit />);

  await userEvent.press(screen.getByRole('link'));

  expect(alert).toHaveBeenCalledWith("Couldn't open the page", 'You can find it at openstreetmap.org/copyright.');
});

test('text grows with the phone setting, and big numbers stop at their limit', async () => {
  await render(
    <>
      <Text>Body</Text>
      <Text variant="cardNumber">35</Text>
    </>,
  );

  expect(screen.getByText('Body').props.maxFontSizeMultiplier).toBeUndefined();
  expect(screen.getByText('35').props.maxFontSizeMultiplier).toBe(1.3);
});

test.each([
  [0, '0 min'],
  [35, '35 min'],
  [59, '59 min'],
  [60, '1h 00m'],
  [62, '1h 02m'],
  [200, '3h 20m'],
])('%i minutes reads "%s"', (minutes, text) => {
  expect(tripTime(minutes)).toBe(text);
});

test('gives a time in parts, so numbers and units can differ in size', () => {
  expect(tripTimeParts(35)).toEqual([{ value: '35', unit: 'min' }]);
  expect(tripTimeParts(62)).toEqual([{ value: '1', unit: 'h' }, { value: '02', unit: 'm' }]);
});

test('writes pesos with a comma', () => {
  expect(pesos(200)).toBe('₱200');
  expect(pesos(1000)).toBe('₱1,000');
});

test('lists what a stop can be, malls first', () => {
  expect(Object.values(CATEGORIES).map(({ label }) => label)).toEqual([
    'Malls',
    'Restaurants',
    'Cafes',
    'Games and activities',
    'Beaches',
    'Attractions',
  ]);
});

test.each([
  [0, '0 minutes'],
  [1, '1 minute'],
  [49, '49 minutes'],
  [60, '1 hour'],
  [207, '3 hours 27 minutes'],
])('%i minutes is spoken as "%s"', (minutes, words) => {
  expect(spokenTime(minutes)).toBe(words);
});

test('a message screen goes back, and offers every way on', async () => {
  const presses: string[] = [];
  const buttons = ['Try again', 'Remove the price', 'Change stops'].map((label) => ({ label, onPress: () => presses.push(label) }));
  await render(<MessageScreen title="No outing" body="Everything is kept." onBack={() => presses.push('Back')} buttons={buttons} />, {
    wrapper: TestProviders,
  });

  for (const name of ['Back', 'Try again', 'Remove the price', 'Change stops']) await userEvent.press(screen.getByRole('button', { name }));

  expect(presses).toEqual(['Back', 'Try again', 'Remove the price', 'Change stops']);
});
