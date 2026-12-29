import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Animated, AppState, Dimensions, StyleSheet, type AppStateStatus } from 'react-native';

import HomeScreen from '../../app/index';
import { Text } from '../../components';
import { TestProviders } from '../../fixtures/TestProviders';
import { OPENING_MS } from './Friends';
import { Opening } from './Opening';

// The test's own driver ends every animation after 16 ms. These take as long as on a phone, without drawing the frames.
const timing = jest.spyOn(Animated, 'timing').mockImplementation((_value, { duration = 0 }) => {
  let end: ReturnType<typeof setTimeout>;
  return {
    start: (onEnd) => void (end = setTimeout(() => onEnd?.({ finished: true }), duration)),
    stop: () => clearTimeout(end),
    reset: () => {},
  };
});
jest.spyOn(Animated, 'loop').mockReturnValue({ start: () => {}, stop: () => {}, reset: () => {} });

const animationsOf = (test: (duration: number) => boolean) =>
  timing.mock.calls.filter(([, { duration = 0 }]) => test(duration)).length;
const timesPlayed = () => animationsOf((duration) => duration === OPENING_MS);
/** Breathing is slower, and everything else that is this long belongs to the opening. */
const facesRising = () => animationsOf((duration) => duration >= 400 && duration < 900);

const opening = () => screen.queryByTestId('opening', { includeHiddenElements: true });
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

let isReady = true;
const openApp = async (initialUrl = '/') => {
  await renderRouter(
    {
      _layout: () => (
        <Opening isReady={isReady}>
          <TestProviders>
            <Stack />
          </TestProviders>
        </Opening>
      ),
      index: HomeScreen,
      group: () => <Text>Group screen</Text>,
    },
    { initialUrl },
  );
  await act(async () => {});
};

beforeEach(() => {
  jest.useFakeTimers();
  isReady = true;
  timing.mockClear();
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
});

test('Home is there under the logo from the start, and its faces rise only when the opening is over', async () => {
  await openApp();
  expect(screen.getByRole('button', { name: 'Start a plan' })).toBeOnTheScreen();
  expect(opening()).not.toBeNull();

  await wait(50);
  await wait(OPENING_MS - 100);
  expect(timesPlayed()).toBe(1);
  expect(opening()).not.toBeNull();
  expect(facesRising()).toBe(0);

  await wait(200);
  expect(opening()).toBeNull();
  expect(facesRising()).toBe(7);
});

test('the still logo covers all of Home, and its sheet stays out of sight until it rises', async () => {
  const uncovered = () => {
    const cover = opening()?.children[0];
    if (!cover || typeof cover === 'string') throw new Error('The app opened without its opening');
    return StyleSheet.flatten(cover.props.style).bottom;
  };
  await openApp();
  let sheet = screen.getByRole('button', { name: 'Start a plan' });
  while (!sheet.props.onLayout && sheet.parent) sheet = sheet.parent;
  await fireEvent(sheet, 'layout', { nativeEvent: { layout: { height: 160 } } });
  expect(uncovered()).toBe(0);

  await wait(50);

  expect(uncovered()).toBe(160);
  expect(StyleSheet.flatten(sheet.props.style).opacity).toBe(0);
});

test('a tap goes to Home at once', async () => {
  await openApp();
  await wait(100);
  const cover = opening();
  if (!cover) throw new Error('The app opened without its opening');

  await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(cover);

  expect(opening()).toBeNull();
  expect(facesRising()).toBe(7);
});

test('with Reduce Motion the logo stands still and fades away', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  await openApp();
  await wait(50);
  expect(opening()).not.toBeNull();

  await wait(500);

  expect(opening()).toBeNull();
  expect(timesPlayed()).toBe(0);
});

test('it never plays again: not after another screen, and not when the app comes back', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  await openApp();
  await wait(50);
  await wait(OPENING_MS + 100);
  expect(opening()).toBeNull();
  const goTo = (state: AppStateStatus) =>
    act(async () => listen.mock.calls.forEach(([event, tell]) => event === 'change' && tell(state)));

  await goTo('background');
  await goTo('active');
  await act(async () => router.push('/group'));
  await act(async () => router.back());
  await wait(100);

  expect(screen).toHavePathname('/');
  expect(opening()).toBeNull();
  expect(timesPlayed()).toBe(1);
});

test('a link to another screen opens that screen, and Home later opens without it', async () => {
  await openApp('/group');
  expect(screen.getByText('Group screen')).toBeOnTheScreen();
  expect(opening()).toBeNull();

  await act(async () => router.replace('/'));
  await wait(100);

  expect(opening()).toBeNull();
  expect(timesPlayed()).toBe(0);
});

test('while the app is not ready the logo is there, and VoiceOver skips it', async () => {
  isReady = false;
  await openApp();
  await wait(OPENING_MS * 2);

  expect(opening()).not.toBeNull();
  expect(screen.queryByTestId('opening')).toBeNull();
  expect(timesPlayed()).toBe(0);
});
