import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Animated, AppState, Dimensions, type AppStateStatus } from 'react-native';

import HomeScreen from '../../app/index';
import { Text } from '../../components';
import { TestProviders } from '../../fixtures/TestProviders';
import { motion } from '../../theme';

const A_WHILE = 30_000;

const setPhone = ({ height }: { height: number }) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height, scale: 3, fontScale: 1 });
const setReduceMotion = (isReduced: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);

const openHome = async () => {
  await renderRouter(
    { _layout: () => <Stack />, index: HomeScreen, group: () => <Text>Group screen</Text> },
    { initialUrl: '/', wrapper: TestProviders },
  );
  await act(async () => {});
};
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

const mascots = () => screen.getAllByTestId('mascot', { includeHiddenElements: true });
/** What each face looks like now, without where it stands. */
const looks = () => mascots().map((mascot) => JSON.stringify(mascot.toJSON()).match(/"d":"[^"]*"/g)?.join());

/** One finger on a face, `dx` to the right of where it came down. */
const finger = (index: number, event: 'Grant' | 'Move' | 'Release' | 'Terminate', dx = 0, time = 1) => {
  const mascot = mascots()[index];
  if (!mascot) throw new Error(`There is no face ${index}`);
  const touch = {
    touchActive: true,
    startPageX: 0,
    startPageY: 0,
    previousPageX: 0,
    previousPageY: 0,
    currentPageX: dx,
    currentPageY: 0,
    currentTimeStamp: time,
  };
  const touchHistory = { touchBank: [touch], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: time };
  return fireEvent(mascot, `responder${event}`, { nativeEvent: {}, touchHistory });
};
const tap = async (index: number) => {
  await finger(index, 'Grant');
  await finger(index, 'Release');
};

/** The looks seen during `ms`, one entry for every change. */
async function changesDuring(ms: number) {
  const seen = [looks()];
  for (let passed = 0; passed < ms; passed += 50) {
    await wait(50);
    if (looks().join() !== seen.at(-1)?.join()) seen.push(looks());
  }
  return seen.slice(1);
}

beforeEach(() => {
  jest.useFakeTimers();
  setPhone({ height: 844 });
  setReduceMotion(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test.each([
  [844, 7],
  [667, 4],
])('on a phone %s high, each of the %s faces reacts in its own way to a tap, then calms down', async (height, count) => {
  setPhone({ height });
  await openHome();
  expect(mascots()).toHaveLength(count);
  const calm = looks();

  for (let index = 0; index < count; index++) {
    const spring = jest.spyOn(Animated, 'spring');
    await tap(index);
    expect(looks()[index]).not.toBe(calm[index]);
    expect(spring).toHaveBeenCalled();
    spring.mockRestore();
  }

  await wait(1000);
  expect(looks().filter((look, index) => look !== calm[index]).length).toBeLessThanOrEqual(1);
});

test('nobody stands in the first frame, then they rise one after another in under 0.9 s', async () => {
  const timing = jest.spyOn(Animated, 'timing');
  const rises = () => timing.mock.calls.map(([, config]) => config).filter(({ duration = 0 }) => duration < 1000);
  await openHome();
  expect(rises()).toHaveLength(0);

  await wait(50);

  // All in one go, because a wait in JavaScript is late while the app is still starting.
  expect(rises().filter(({ delay }) => delay)).toHaveLength(0);
  const startOf = ({ duration = 0, easing = () => 0 }: Animated.TimingAnimationConfig) => {
    let ms = 0;
    while (ms < duration && easing(ms / duration) <= 0) ms++;
    return ms;
  };
  const starts = rises().map(startOf);
  expect(starts).toHaveLength(7);
  starts.slice(1).forEach((start, index) => expect(start - (starts[index] ?? 0)).toBeGreaterThan(motion.barStagger));
  expect(Math.max(...rises().map(({ duration = 0 }) => duration))).toBeLessThan(900);
});

test('a face reacts to a tap while it is still rising', async () => {
  await openHome();
  await wait(50);
  const calm = looks();

  await tap(6);

  expect(looks()[6]).not.toBe(calm[6]);
});

test('a face that is tapped many times quickly calms down once', async () => {
  await openHome();
  const [calm] = looks();

  for (let taps = 0; taps < 10; taps++) await tap(0);
  expect(looks()[0]).not.toBe(calm);

  await wait(700);
  expect(looks()[0]).toBe(calm);
});

test('a dragged face follows the finger a little, and goes back without its tap reaction', async () => {
  await openHome();
  await finger(1, 'Grant');

  const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');
  await finger(1, 'Move', 100, 2);
  const [[right] = [], [down] = []] = setValue.mock.calls;
  expect(right).toBeGreaterThan(10);
  expect(right).toBeLessThan(50);
  expect(down).toBe(0);

  const spring = jest.spyOn(Animated, 'spring');
  await finger(1, 'Release', 100, 3);
  expect(spring.mock.calls.map(([, { toValue }]) => toValue)).toEqual([0, 0, 0]);
});

test('scrolling the page from a face lets go of it', async () => {
  await openHome();
  const [calm] = looks();

  await finger(0, 'Grant');
  expect(looks()[0]).not.toBe(calm);
  await finger(0, 'Terminate');

  expect(looks()[0]).toBe(calm);
});

test('now and then one face blinks, never two together', async () => {
  await openHome();
  const calm = looks();

  const changes = await changesDuring(A_WHILE);

  const blinking = changes.map((now) => now.flatMap((look, index) => (look === calm[index] ? [] : [index])));
  expect(Math.max(...blinking.map((faces) => faces.length))).toBe(1);
  expect(new Set(blinking.flat()).size).toBe(7);
});

test('with Reduce Motion nothing moves by itself, and a tap only blinks', async () => {
  setReduceMotion(true);
  await openHome();
  const calm = looks();
  const moves = [jest.spyOn(Animated, 'spring'), jest.spyOn(Animated, 'timing'), jest.spyOn(Animated, 'loop')];
  expect(await changesDuring(A_WHILE)).toEqual([]);

  await tap(3);
  expect(looks()[3]).not.toBe(calm[3]);
  await wait(200);

  expect(looks()).toEqual(calm);
  for (const move of moves) expect(move).not.toHaveBeenCalled();
});

test('the faces rest while another screen is open, and go on when Home is back', async () => {
  const loop = jest.spyOn(Animated, 'loop');
  await openHome();
  const idles = loop.mock.results.map(({ value }) => jest.spyOn(value as Animated.CompositeAnimation, 'stop'));
  expect(idles).toHaveLength(7);

  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: 'Start a plan' }));
  expect(screen).toHavePathname('/group');
  for (const stop of idles) expect(stop).toHaveBeenCalled();
  expect(await changesDuring(A_WHILE)).toEqual([]);

  await act(async () => router.back());
  expect(await changesDuring(A_WHILE)).not.toEqual([]);
});

test('the faces rest while the app is in the background', async () => {
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  });
  const change = (state: AppStateStatus) => act(async () => listeners.forEach((listener) => listener(state)));
  await openHome();

  await change('background');
  await wait(1000);
  expect(await changesDuring(A_WHILE)).toEqual([]);

  await change('active');
  expect(await changesDuring(A_WHILE)).not.toEqual([]);
});

test('VoiceOver skips the faces', async () => {
  await openHome();
  expect(screen.queryAllByTestId('mascot')).toHaveLength(0);
});
