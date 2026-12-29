import { beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { Settings } from 'react-native';

import { readStoredLogin, removeStoredLogin, secureStorage, UNSAVED_PLAN_KEY } from './client';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockItems.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    if (encodeURIComponent(value).replace(/%../g, '.').length > 2048) throw new Error('This iPhone refuses values over 2,048 bytes');
    mockItems.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => void mockItems.delete(key)),
}));

const KEY = 'aha-login';
const LOGIN = { access_token: 'a'.repeat(2_000), refresh_token: 'made-up', user: { email: 'ana@example.com', name: 'Aña 🏖️' } };
const long = (letter: string) => JSON.stringify({ ...LOGIN, access_token: letter.repeat(4_000) });
const short = (letter: string) => JSON.stringify({ ...LOGIN, access_token: letter });

/** Stops at the given write or delete, as when iOS closes the app. */
function stopAt(action: typeof SecureStore.setItemAsync | typeof SecureStore.deleteItemAsync, count: number) {
  const mock = action as unknown as jest.Mock<(...args: string[]) => Promise<void>>;
  const real = mock.getMockImplementation();
  let calls = 0;
  mock.mockImplementation(async (...args) => {
    calls += 1;
    if (calls >= count) throw new Error('Stopped');
    return real?.(...args);
  });
  return () => real && mock.mockImplementation(real);
}

beforeEach(() => mockItems.clear());

test('keeps a login that is too long for one item, with every character', async () => {
  await secureStorage.setItem(KEY, JSON.stringify(LOGIN));

  expect(await secureStorage.getItem(KEY)).toBe(JSON.stringify(LOGIN));
  expect(await readStoredLogin()).toEqual({ email: 'ana@example.com', accessToken: LOGIN.access_token });
});

test('a save that stops at any point leaves the old login or the new one, and logging out removes every part', async () => {
  for (let count = 1; count <= 5; count += 1) {
    await secureStorage.setItem(KEY, short('o'));
    const restore = stopAt(SecureStore.setItemAsync, count);
    await secureStorage.setItem(KEY, long('n')).catch(() => {});
    restore();

    expect([short('o'), long('n')]).toContain(await secureStorage.getItem(KEY));
    await removeStoredLogin();
    expect([...mockItems.keys()]).toEqual([]);
  }
});

test('a logout that stops halfway is still a logout, and the next look removes the rest', async () => {
  await secureStorage.setItem(KEY, long('o'));
  const restore = stopAt(SecureStore.deleteItemAsync, 3);
  await expect(removeStoredLogin()).rejects.toThrow('Stopped');
  restore();

  expect(await readStoredLogin()).toBeNull();
  expect([...mockItems.keys()]).toEqual([]);
});

test('reading while a longer login is saved never mixes the two', async () => {
  await secureStorage.setItem(KEY, long('o'));

  const [, during] = await Promise.all([secureStorage.setItem(KEY, short('n')), secureStorage.getItem(KEY)]);

  expect(during).toBe(short('n'));
  expect(mockItems.size).toBe(2);
});

test.each([
  ['a part is missing', () => mockItems.delete([...mockItems.keys()].find((key) => key.endsWith('.0')) ?? '')],
  ['the parts are not readable', () => mockItems.forEach((_, key) => mockItems.set(key, '%'))],
])('a damaged login counts as none and is removed: %s', async (_case, damage) => {
  await secureStorage.setItem(KEY, JSON.stringify(LOGIN));
  damage();

  expect(await readStoredLogin()).toBeNull();
  expect(mockItems.size).toBe(0);
});

test('refuses a value it could not read back, and keeps the old one', async () => {
  await secureStorage.setItem(KEY, short('o'));

  await expect(secureStorage.setItem(KEY, 'x'.repeat(100_000))).rejects.toThrow('Too long');
  expect(await secureStorage.getItem(KEY)).toBe(short('o'));
});

test('what an earlier install left in the secure storage is removed before anything reads it', async () => {
  await secureStorage.setItem(KEY, long('o'));
  await secureStorage.setItem(UNSAVED_PLAN_KEY, 'made-up plan');
  expect(await readStoredLogin()).not.toBeNull();
  Settings.set({ 'aha-installed': undefined });
  const restore = stopAt(SecureStore.deleteItemAsync, 1);
  await expect(readStoredLogin()).rejects.toThrow('Stopped');
  restore();

  expect(await readStoredLogin()).toBeNull();
  expect(mockItems.size).toBe(0);

  await secureStorage.setItem(KEY, short('n'));
  expect(await readStoredLogin()).not.toBeNull();
});
