import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { forgetLogin, getClient, readStoredLogin, secureStorage } from './client';
import { enterCode, loginFailureText, requestCode, SessionProvider, useSession } from './session';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: jest.fn(async (key: string, value: string) => void mockItems.set(key, value)),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';
const SIGNED_IN = { status: 'signed_in', email: EMAIL };
const SIGNED_OUT = { status: 'signed_out' };
let logins = 0;

/** What the server sends after a right code. Each has its own keys, because the library remembers a refused one. */
function madeUpLogin(minutesLeft = 60) {
  logins += 1;
  return {
    access_token: `made-up-access-${logins}`,
    refresh_token: `made-up-refresh-${logins}`,
    token_type: 'bearer',
    expires_in: minutesLeft * 60,
    expires_at: Math.floor(Date.now() / 1000) + minutesLeft * 60,
    user: { id: 'made-up-id', email: EMAIL },
  };
}

let fetchMock: jest.SpiedFunction<typeof fetch>;
let logs: jest.SpiedFunction<typeof console.log>[];

const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(
    async () => new Response(JSON.stringify(body), { status, headers: { 'X-Supabase-Api-Version': '2024-01-01' } }),
  );
const refuse = (status: number, code: string, message = '') => answer({ code, message }, status);
const goOffline = () => fetchMock.mockRejectedValue(new Error('fetch failed: The Internet connection appears to be offline.'));
const store = (login: object) => secureStorage.setItem('aha-login', JSON.stringify(login));
const sentTo = (path: string) => fetchMock.mock.calls.filter(([url]) => String(url).includes(path));

async function openApp() {
  const { result } = await renderHook(useSession, { wrapper: SessionProvider });
  await waitFor(() => expect(result.current.status).not.toBe('loading'));
  return () => result.current;
}

beforeEach(async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  AppState.currentState = 'active';
  fetchMock = jest.spyOn(globalThis, 'fetch');
  logs = (['log', 'info', 'warn', 'error'] as const).map((name) => jest.spyOn(console, name).mockImplementation(() => {}));
  answer({});
  await forgetLogin();
  fetchMock.mockClear();
});

afterEach(() => {
  const logged = logs.flatMap(({ mock }) => mock.calls).map((call) => call.map(String).join(' ')).join('\n');
  jest.useRealTimers();
  jest.restoreAllMocks();
  expect(logged).not.toMatch(/ana@example|made-up|01234567/);
});

test('logs in with a pasted code that starts with 0, and logs out only on this phone', async () => {
  const session = await openApp();
  expect(session()).toEqual(SIGNED_OUT);
  expect(await requestCode(` ${EMAIL} `)).toEqual({ ok: true });
  expect(JSON.parse(String(sentTo('/otp')[0]?.[1]?.body))).toMatchObject({ email: EMAIL });

  answer(madeUpLogin());
  await act(async () => expect(await enterCode(EMAIL, ' 0123 4567\n')).toEqual({ ok: true }));
  expect(JSON.parse(String(sentTo('/verify')[0]?.[1]?.body))).toMatchObject({ email: EMAIL, token: '01234567', type: 'email' });
  expect(session()).toEqual(SIGNED_IN);

  await act(async () => expect(await forgetLogin()).toBe(true));
  expect(session()).toEqual(SIGNED_OUT);
  expect(mockItems.size).toBe(0);
  expect(sentTo('/logout').map(([url]) => String(url))).toEqual(['http://backend.test/auth/v1/logout?scope=local']);
});

test.each([
  [403, 'otp_expired', '', { kind: 'wrong_code' }],
  [429, 'over_email_send_rate_limit', 'For security purposes, you can only request this after 43 seconds.', { kind: 'code_just_sent', waitSeconds: 43 }],
  [429, 'over_email_send_rate_limit', 'email rate limit exceeded', { kind: 'too_many_tries' }],
  [429, 'over_request_rate_limit', '', { kind: 'too_many_tries' }],
  [400, 'validation_failed', '', { kind: 'invalid_email' }],
  [500, 'unexpected_failure', '', { kind: 'server' }],
])('%i %s "%s" becomes %o', async (status, code, message, error) => {
  refuse(status, code, message);

  expect(await requestCode(EMAIL)).toEqual({ ok: false, error });
  expect(await enterCode(EMAIL, '01234567')).toEqual({ ok: false, error });
});

test('offline, unreachable and too slow are told apart', async () => {
  goOffline();
  expect(await requestCode(EMAIL)).toEqual({ ok: false, error: { kind: 'offline' } });
  fetchMock.mockRejectedValue(new Error('Could not connect to the server.'));
  expect(await requestCode(EMAIL)).toEqual({ ok: false, error: { kind: 'unreachable' } });

  jest.useFakeTimers();
  fetchMock.mockImplementation(
    (_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))),
  );
  const slow = requestCode(EMAIL);
  await jest.advanceTimersByTimeAsync(10_000);
  expect(await slow).toEqual({ ok: false, error: { kind: 'timeout' } });
});

test('a code without 8 digits never uses up a try', async () => {
  expect(await enterCode(EMAIL, '1234')).toEqual({ ok: false, error: { kind: 'wrong_code' } });
  expect(fetchMock).not.toHaveBeenCalled();
});

test('says so when the phone cannot keep the login', async () => {
  const { setItemAsync } = jest.requireMock<{ setItemAsync: jest.Mock<() => Promise<void>> }>('expo-secure-store');
  setItemAsync.mockRejectedValueOnce(new Error('The keychain is not available'));
  answer(madeUpLogin());

  expect(await enterCode(EMAIL, '01234567')).toEqual({ ok: false, error: { kind: 'phone_storage' } });
  expect(await readStoredLogin()).toBeNull();
});

test('an old login still counts after every try to renew it offline has failed', async () => {
  jest.useFakeTimers();
  await store(madeUpLogin(-5));
  goOffline();

  const { result } = await renderHook(useSession, { wrapper: SessionProvider });
  await act(async () => jest.advanceTimersByTimeAsync(60_000));

  expect(sentTo('refresh_token').length).toBeGreaterThan(1);
  expect(result.current).toEqual(SIGNED_IN);
});

test('an old login can be logged out at once while offline', async () => {
  await store(madeUpLogin(-5));
  goOffline();

  const session = await openApp();
  expect(session()).toEqual(SIGNED_IN);
  await act(async () => expect(await forgetLogin()).toBe(true));

  expect(session()).toEqual(SIGNED_OUT);
  expect(mockItems.size).toBe(0);
});

test('a stored login whose account is gone is forgotten when it is renewed', async () => {
  await store(madeUpLogin(-5));
  refuse(400, 'refresh_token_not_found');

  const session = await openApp();

  await waitFor(() => expect(session()).toEqual(SIGNED_OUT));
  expect(mockItems.size).toBe(0);
});

test('renews the login while the app is open, and not after it closes', async () => {
  let changeTo: (state: 'active' | 'background') => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    changeTo = listener as typeof changeTo;
    return { remove: () => {} };
  });
  jest.useFakeTimers();
  await store(madeUpLogin(-5));
  const renewed = madeUpLogin(-5);
  answer(renewed);
  AppState.currentState = 'background';
  await renderHook(useSession, { wrapper: SessionProvider });
  await act(async () => jest.advanceTimersByTimeAsync(1_000));
  fetchMock.mockClear();

  await act(async () => changeTo('active'));
  await act(async () => jest.advanceTimersByTimeAsync(31_000));
  const whileOpen = sentTo('refresh_token').length;
  expect(whileOpen).toBeGreaterThan(0);

  await act(async () => changeTo('background'));
  await act(async () => jest.advanceTimersByTimeAsync(120_000));
  expect(sentTo('refresh_token')).toHaveLength(whileOpen);
});

test('requests carry the login', async () => {
  const login = madeUpLogin();
  await store(login);
  answer([]);

  await getClient().rpc('list_plans');

  expect(new Headers(sentTo('/list_plans')[0]?.[1]?.headers).get('Authorization')).toBe(`Bearer ${login.access_token}`);
});

test('the words for a wrong code and for waiting', () => {
  expect(loginFailureText({ kind: 'wrong_code' }, "We couldn't log you in").title).toBe('That code is wrong or has expired');
  expect(loginFailureText({ kind: 'code_just_sent', waitSeconds: 1 }, '').body).toBe('You can ask for a new one in 1 second.');
  expect(loginFailureText({ kind: 'offline' }, '').title).toBe("You're offline");
});
