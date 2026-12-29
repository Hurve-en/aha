import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SuggestOutingsRequest } from '@aha/api';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import {
  failureText,
  listAreas,
  listCategories,
  loadRouteLines,
  suggestOutings,
  useRequest,
  type ApiResult,
} from './api';
import { forgetLogin, getClient, secureStorage } from './client';
import { areas, categories, failures, fiveOutings, priceTooLow } from './fixtures';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockItems.get(key) ?? null),
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const request: SuggestOutingsRequest = {
  p_area_ids: fiveOutings.origins.map((origin) => origin.area_id),
  p_categories: ['mall', 'cafe', 'games'],
  p_budget_pesos: null,
};

let fetchMock: jest.SpiedFunction<typeof fetch>;

function answer(body: unknown, status = 200) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

function sentRequest() {
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  return { url: String(url), body: init?.body, method: init?.method, headers: new Headers(init?.headers) };
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  fetchMock = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('lists areas by name, with the key', async () => {
  answer(areas);

  expect(await listAreas()).toEqual({ ok: true, data: areas });
  const sent = sentRequest();
  expect(sent.method).toBe('GET');
  expect(decodeURIComponent(sent.url)).toBe(
    'http://backend.test/rest/v1/areas?select=id,name,municipality,island,lat,lon&order=name.asc',
  );
  expect(sent.headers.get('apikey')).toBe('test-key');
});

test('no request or answer is kept in the phone\'s network cache, whoever sends it', async () => {
  fetchMock.mockImplementation(async () => new Response('[]'));
  await listAreas();
  await suggestOutings(request);
  await getClient().auth.signInWithOtp({ email: 'ana@example.com' });
  await forgetLogin();

  const sent = fetchMock.mock.calls.map(([url, init]) => [String(url), new Headers(init?.headers).get('Cache-Control')]);
  expect(sent.length).toBeGreaterThanOrEqual(3);
  expect(sent).toEqual(sent.map(([url]) => [url, 'no-store']));
});

test('lists what a stop can be, malls included', async () => {
  answer(categories);

  expect(await listCategories()).toEqual({ ok: true, data: categories });
  expect(sentRequest().url).toBe('http://backend.test/rest/v1/rpc/list_categories');
});

test('an empty list is an answer, not an error', async () => {
  answer([]);

  expect(await listCategories()).toEqual({ ok: true, data: [] });
});

test.each(['invalid_group_size', 'unknown_area', 'unknown_category', 'invalid_budget', 'invalid_stops'])(
  'reports %s as invalid input',
  async (code) => {
    answer({ code, message: 'Not shown to people' }, 400);

    expect(await suggestOutings(request)).toEqual({ ok: false, error: { kind: 'invalid_input', code } });
  },
);

test.each([
  ['an unknown code', 400, { code: 'something_new', message: '' }],
  ['a server error', 500, { code: 'XX000', message: '' }],
  ['a busy server', 503, { message: '' }],
])('reports %s as a server failure, without trying again by itself', async (_name, status, body) => {
  answer(body, status);

  expect(await listAreas()).toEqual({ ok: false, error: { kind: 'server' } });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('reports a web page sent instead of data, such as a Wi-Fi login page', async () => {
  fetchMock.mockImplementation(async () => new Response('<html>Log in</html>', { status: 200 }));

  expect(await listAreas()).toEqual({ ok: false, error: { kind: 'server' } });
});

test('tells offline apart from a backend it cannot reach', async () => {
  fetchMock.mockRejectedValueOnce(new Error('fetch failed: The Internet connection appears to be offline.'));
  expect(await listAreas()).toEqual({ ok: false, error: { kind: 'offline' } });

  fetchMock.mockRejectedValueOnce(new Error('fetch failed: Could not connect to the server.'));
  expect(await listAreas()).toEqual({ ok: false, error: { kind: 'unreachable' } });
});

test('gives up after 10 seconds', async () => {
  jest.useFakeTimers();
  fetchMock.mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );
  let result: ApiResult<unknown> | undefined;
  suggestOutings(request).then((value) => (result = value));

  await jest.advanceTimersByTimeAsync(9_999);
  expect(result).toBeUndefined();
  await jest.advanceTimersByTimeAsync(1);
  expect(result).toEqual({ ok: false, error: { kind: 'timeout' } });
});

test.each(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_KEY'])('names %s when it is missing', (name) => {
  delete process.env[name];

  expect(() => listAreas()).toThrow(name);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('every failure has a title and a next step', () => {
  for (const failure of failures) {
    const { title, body } = failureText(failure, "We couldn't check the places");
    expect(title).not.toBe('');
    expect(body).not.toBe('');
  }
  expect(failureText({ kind: 'offline' }, "We couldn't check the places").title).toBe("You're offline");
  expect(failureText({ kind: 'unreachable' }, "We couldn't check the places").title).toBe("Can't reach AHA");
  expect(failureText({ kind: 'server' }, "We couldn't check the places").title).toBe("We couldn't check the places");
});

test('useRequest goes from loading to failed, and retry loads again', async () => {
  answer({}, 500);
  const { result } = await renderHook(() => useRequest(listAreas));
  await waitFor(() => expect(result.current).toMatchObject({ status: 'failed', error: { kind: 'server' } }));

  answer(areas);
  await act(async () => {
    if (result.current.status === 'failed') result.current.retry();
  });

  await waitFor(() => expect(result.current).toEqual({ status: 'done', data: areas }));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('useRequest is loading again while the answer to a changed request is pending', async () => {
  const answered = async (): Promise<ApiResult<string>> => ({ ok: true, data: 'old' });
  const pending = () => new Promise<ApiResult<string>>(() => {});
  const { result, rerender } = await renderHook(({ load }: { load: typeof pending }) => useRequest(load), {
    initialProps: { load: answered },
  });
  await waitFor(() => expect(result.current).toEqual({ status: 'done', data: 'old' }));

  await rerender({ load: pending });

  expect(result.current).toEqual({ status: 'loading' });
});

test('useRequest ignores an old answer that arrives after a newer request', async () => {
  let finishOld: (result: ApiResult<string>) => void = () => {};
  const old = () => new Promise<ApiResult<string>>((resolve) => (finishOld = resolve));
  const newer = async (): Promise<ApiResult<string>> => ({ ok: true, data: 'new' });
  const { result, rerender } = await renderHook(({ load }: { load: typeof old }) => useRequest(load), {
    initialProps: { load: old },
  });
  expect(result.current).toEqual({ status: 'loading' });

  await rerender({ load: newer });
  await act(async () => finishOld({ ok: true, data: 'old' }));

  expect(result.current).toEqual({ status: 'done', data: 'new' });
});

test('asks for outings with only the area ids, stops in order and price', async () => {
  answer(fiveOutings);

  expect(await suggestOutings(request)).toEqual({ ok: true, data: fiveOutings });
  const sent = sentRequest();
  expect(sent.url).toBe('http://backend.test/rest/v1/rpc/suggest_outings');
  expect(JSON.parse(String(sent.body))).toEqual(request);
});

test('no outing is an answer, not an error', async () => {
  answer(priceTooLow);

  expect(await suggestOutings(request)).toEqual({ ok: true, data: priceTooLow });
});

const changeOutings = (change: (outing: (typeof fiveOutings.outings)[number]) => object) => ({
  ...fiveOutings,
  outings: fiveOutings.outings.map((outing) => ({ ...outing, ...change(outing) })),
});

test('an "anything" search takes stops of any category', async () => {
  const body = changeOutings(({ stops }) => ({ stops: stops.slice(0, 1) }));
  answer(body);

  expect(await suggestOutings({ ...request, p_categories: ['anything'] })).toEqual({ ok: true, data: body });
});

test.each([
  ['fewer starting points than people', { ...fiveOutings, origins: fiveOutings.origins.slice(1) }],
  ['people in another order', { ...fiveOutings, origins: [...fiveOutings.origins].reverse() }],
  ['an outing with a missing trip', changeOutings(({ trips }) => ({ trips: trips.slice(1) }))],
  ['an outing with a missing stop', changeOutings(({ stops }) => ({ stops: stops.slice(1) }))],
  ['stops in another order', changeOutings(({ stops }) => ({ stops: [...stops].reverse() }))],
  ['no outings field', { origins: fiveOutings.origins, blocked_stops: [] }],
  ['no outings and no reason', { ...fiveOutings, outings: [] }],
  ['no reason field', { ...fiveOutings, blocked_stops: undefined }],
])('refuses %s, so nothing wrong is shown', async (_name, body) => {
  answer(body);

  expect(await suggestOutings(request)).toEqual({ ok: false, error: { kind: 'server' } });
});

const logIn = (minutesLeft: number) =>
  secureStorage.setItem(
    'aha-login',
    JSON.stringify({
      access_token: 'made-up-access',
      refresh_token: `made-up-refresh-${minutesLeft}`,
      token_type: 'bearer',
      expires_in: minutesLeft * 60,
      expires_at: Math.floor(Date.now() / 1000) + minutesLeft * 60,
      user: { id: 'made-up-id', email: 'ana@example.com' },
    }),
  );

test('searching goes on without the login when that is refused', async () => {
  await logIn(60);
  fetchMock.mockImplementation(async (_url, init) =>
    new Headers(init?.headers).get('Authorization') === 'Bearer made-up-access'
      ? new Response(JSON.stringify({ code: 'PGRST303', message: '' }), { status: 401 })
      : new Response(JSON.stringify(fiveOutings)),
  );

  expect(await suggestOutings(request)).toEqual({ ok: true, data: fiveOutings });
  expect(mockItems.size).toBe(0);
});

const linesRequest = { p_area_ids: ['sample-city-mango', 'coconut'], p_place_ids: ['first', 'second'] };
const linesAnswer = { to_first_stop: [[{ kind: 'road', line: '{whEg{rjACAh@wA' }], null], between_stops: [null] };

test('the lines of an outing are asked for without the login', async () => {
  await logIn(60);
  answer(linesAnswer);

  expect(await loadRouteLines(linesRequest)).toEqual({ ok: true, data: linesAnswer });
  const sent = sentRequest();
  expect(sent.url).toBe('http://backend.test/rest/v1/rpc/route_lines');
  expect(JSON.parse(String(sent.body))).toEqual(linesRequest);
  expect(sent.headers.get('Authorization')).toBe('Bearer test-key');
  await forgetLogin();
});

test.each([
  ['an old database without the function', { code: 'PGRST202', message: '' }, 404],
  ['a line too few', { ...linesAnswer, to_first_stop: [null] }, 200],
  ['nothing', null, 200],
])('%s is a failure, asked once', async (_, body, status) => {
  answer(body, status);

  expect(await loadRouteLines(linesRequest)).toEqual({ ok: false, error: { kind: 'server' } });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('searching works when the phone cannot read its secure storage', async () => {
  const { getItemAsync } = jest.requireMock<{ getItemAsync: jest.Mock<() => Promise<null>> }>('expo-secure-store');
  const real = getItemAsync.getMockImplementation();
  getItemAsync.mockRejectedValue(new Error('The keychain is not available'));
  answer(fiveOutings);

  expect(await suggestOutings(request)).toEqual({ ok: true, data: fiveOutings });
  if (real) getItemAsync.mockImplementation(real);
});

test('the 10 seconds include renewing an old login, and nothing is sent after them', async () => {
  jest.useFakeTimers();
  await logIn(-5);
  fetchMock.mockRejectedValue(new Error('fetch failed: The Internet connection appears to be offline.'));
  let result: ApiResult<unknown> | undefined;
  suggestOutings(request).then((value) => (result = value));

  await jest.advanceTimersByTimeAsync(10_000);
  expect(result).toEqual({ ok: false, error: { kind: 'timeout' } });

  await jest.advanceTimersByTimeAsync(60_000);
  const sent = fetchMock.mock.calls.filter(([url]) => String(url).includes('suggest_outings'));
  expect(sent.every(([, init]) => init?.signal?.aborted)).toBe(true);
  await forgetLogin();
});

test('too many requests asks to wait', async () => {
  answer({ code: 'rate_limited', message: '' }, 429);

  expect(await suggestOutings(request)).toEqual({ ok: false, error: { kind: 'rate_limited' } });
});
