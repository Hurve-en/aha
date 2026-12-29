import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Settings } from 'react-native';

const LOGIN_KEY = 'aha-login';
export const UNSAVED_PLAN_KEY = 'aha-unsaved-plan';
const INSTALLED = 'aha-installed';
const TIMEOUT_MS = 10_000;
/** Some older iPhones refuse more than 2,048 bytes in one item. */
const PART_LENGTH = 1_800;
/** Far more than a login or a plan needs. More than this is damage. */
const MAX_PARTS = 50;
const SLOTS = ['a', 'b'] as const;
/** So a copy of the phone, or a new phone, doesn't get the login. */
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

type Slot = (typeof SLOTS)[number];
type Saved = { slot: Slot; parts: number };

const partKey = (key: string, slot: Slot, index: number) => `${key}.${slot}.${index}`;
/** Always null for nothing. Expo's stand-in for tests answers undefined, and `clearSlot` would never stop. */
const read = async (key: string) => (await SecureStore.getItemAsync(key, OPTIONS)) ?? null;
const write = (key: string, value: string) => SecureStore.setItemAsync(key, value, OPTIONS);
const erase = (key: string) => SecureStore.deleteItemAsync(key, OPTIONS);

/** Runs one step at a time, in the order they were asked for. A step must not wait for another one of the same queue. */
export function makeQueue() {
  let lastStep: Promise<unknown> = Promise.resolve();
  return <T,>(step: () => Promise<T>): Promise<T> => {
    const result = lastStep.then(step);
    lastStep = result.catch(() => {});
    return result;
  };
}

const queue = makeQueue();

/** So nothing reads or clears a value that is half saved. */
const inTurn = <T,>(step: () => Promise<T>) => queue(() => forgetEarlierInstall().then(step));

/** Deleting the app deletes its settings, but iOS keeps the secure storage. */
async function forgetEarlierInstall() {
  if (Settings.get(INSTALLED)) return;
  for (const key of [LOGIN_KEY, UNSAVED_PLAN_KEY]) await removeAll(key);
  Settings.set({ [INSTALLED]: true });
}

/**
 * Keeps long values in the phone's encrypted storage, in parts. A new value goes in the slot that isn't in use, and
 * `key` points to it only when all of it is there. So a save that stops halfway leaves the old value as it was.
 */
export const secureStorage = {
  getItem: (key: string) =>
    inTurn(async () => {
      const value = await readParts(key);
      if (value === null) await removeAll(key);
      return value;
    }),
  setItem: (key: string, value: string) =>
    inTurn(async () => {
      // Plain ASCII, so a part never splits a character and its length is its size in bytes.
      const text = encodeURIComponent(value);
      const parts = Array.from({ length: Math.ceil(text.length / PART_LENGTH) }, (_, index) =>
        text.slice(index * PART_LENGTH, (index + 1) * PART_LENGTH),
      );
      if (parts.length > MAX_PARTS) throw new Error('Too long to keep');
      const old = await readSaved(key);
      const slot = old?.slot === 'a' ? 'b' : 'a';
      await clearSlot(key, slot);
      for (const [index, part] of parts.entries()) await write(partKey(key, slot, index), part);
      await write(key, JSON.stringify({ slot, parts: parts.length } satisfies Saved));
      if (old) await clearSlot(key, old.slot);
    }),
  removeItem: (key: string) => inTurn(() => removeAll(key)),
};

async function readParts(key: string): Promise<string | null> {
  const saved = await readSaved(key);
  if (!saved) return null;
  const parts = await Promise.all(Array.from({ length: saved.parts }, (_, index) => read(partKey(key, saved.slot, index))));
  if (parts.includes(null)) return null;
  try {
    return decodeURIComponent(parts.join(''));
  } catch {
    return null;
  }
}

async function readSaved(key: string): Promise<Saved | null> {
  const saved = parseJson(await read(key)) as Partial<Saved> | null;
  const slot = SLOTS.find((name) => name === saved?.slot);
  const parts = Number(saved?.parts);
  return slot && Number.isInteger(parts) && parts > 0 && parts <= MAX_PARTS ? { slot, parts } : null;
}

/** The pointer goes first. From then on there is no login, even if the rest is interrupted. */
async function removeAll(key: string) {
  const saved = await readSaved(key);
  await erase(key);
  for (const slot of SLOTS) await clearSlot(key, slot, saved?.slot === slot ? saved.parts : 0);
}

/** From the last part to the first, so an interrupted clear leaves no part that the next one can't find. */
async function clearSlot(key: string, slot: Slot, knownParts = 0) {
  let count = knownParts;
  while ((await read(partKey(key, slot, count))) !== null) count += 1;
  while (count > 0) {
    count -= 1;
    await erase(partKey(key, slot, count));
  }
}

function parseJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
}

/** The login as it is on the phone. Unlike the library's `getSession`, it never waits for the network. */
export async function readStoredLogin(): Promise<{ email: string; accessToken: string } | null> {
  const login = parseJson(await secureStorage.getItem(LOGIN_KEY)) as {
    access_token?: unknown;
    refresh_token?: unknown;
    user?: { email?: unknown };
  } | null;
  const { access_token: accessToken, refresh_token: refreshToken, user } = login ?? {};
  return typeof accessToken === 'string' && typeof refreshToken === 'string' && typeof user?.email === 'string'
    ? { email: user.email, accessToken }
    : null;
}

export const removeStoredLogin = () => secureStorage.removeItem(LOGIN_KEY);

/**
 * Logs out on this phone only, also offline. Answers whether there was a login. Fails when the phone's storage does.
 * With `refusedToken`, a login that has another token stays: it is newer, or somebody else's.
 */
export async function forgetLogin(refusedToken?: string): Promise<boolean> {
  const { auth } = getClient();
  const stored = await readStoredLogin();
  if (refusedToken && stored?.accessToken !== refusedToken) return stored !== null;
  // Before the library's own logout, which first tries to renew an old login and can take 30 seconds offline.
  await removeStoredLogin();
  await auth.signOut({ scope: 'local' });
  // Only tidies up at the server, so nobody waits for it.
  if (stored) auth.admin.signOut(stored.accessToken, 'local').catch(() => {});
  return stored !== null;
}

let client: SupabaseClient | undefined;

/** The app's only Supabase connection. Requests carry the login when there is one. */
export function getClient(): SupabaseClient {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  if (!url) throw missingSetting('EXPO_PUBLIC_SUPABASE_URL');
  if (!key) throw missingSetting('EXPO_PUBLIC_SUPABASE_KEY');
  client ??= createClient(url, key, {
    auth: {
      // Searching needs no login, so it must also work when the phone's storage doesn't.
      storage: { ...secureStorage, getItem: (key) => secureStorage.getItem(key).catch(() => null) },
      storageKey: LOGIN_KEY,
      // `SessionProvider` renews the login, and only while the app is open.
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchInTime },
  });
  return client;
}

function missingSetting(name: string) {
  return new Error(`${name} is missing. Add it to apps/mobile/.env.local and restart Expo. See ARCHITECTURE.md.`);
}

export const TIMED_OUT = 'AHA: no answer in time';

/**
 * Every request of the app. Without `no-store`, iOS keeps both the request and its answer in an unencrypted file, with
 * the login and the plan in them, also after logging out. The option `cache: 'no-store'` does nothing in Expo's fetch.
 * Expo Go still keeps them, because its network inspector ignores every header.
 *
 * The library's login requests have no time limit. Calls that bring their own signal keep it.
 */
async function fetchInTime(input: RequestInfo | URL, options?: RequestInit): Promise<Response> {
  const headers = new Headers(options?.headers);
  headers.set('Cache-Control', 'no-store');
  const init = { ...options, headers };
  if (init.signal) return fetch(input, init);
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: timeout.signal });
  } catch (error) {
    throw timeout.signal.aborted ? new Error(TIMED_OUT) : error;
  } finally {
    clearTimeout(timer);
  }
}
