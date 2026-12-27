import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SuggestOutingsRequest, SuggestRequest } from '@aha/api';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import {
  failureText,
  listAreas,
  listCategories,
  listStopCategories,
  suggestOutings,
  suggestPlaces,
  useRequest,
  type ApiResult,
} from './api';
import { areas, categories, fiveOutings, outingFailures, priceTooLow, stopCategories, threePlaces } from './fixtures';

const request: SuggestRequest = {
  p_area_ids: threePlaces.origins.map((origin) => origin.area_id),
  p_category: 'restaurant',
  p_budget_pesos: 500,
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

test('lists categories', async () => {
  answer(categories);

  expect(await listCategories()).toEqual({ ok: true, data: categories });
  expect(sentRequest().url).toBe('http://backend.test/rest/v1/rpc/list_categories');
});

test('an empty list is an answer, not an error', async () => {
  answer([]);

  expect(await listCategories()).toEqual({ ok: true, data: [] });
});

test('asks for places with only the area ids, category and budget', async () => {
  answer(threePlaces);

  expect(await suggestPlaces(request)).toEqual({ ok: true, data: threePlaces });
  const sent = sentRequest();
  expect(sent.url).toBe('http://backend.test/rest/v1/rpc/suggest_places');
  expect(JSON.parse(String(sent.body))).toEqual(request);
});

test.each(['invalid_group_size', 'unknown_area', 'unknown_category', 'invalid_budget'])(
  'reports %s as invalid input',
  async (code) => {
    answer({ code, message: 'Not shown to people' }, 400);

    expect(await suggestPlaces(request)).toEqual({ ok: false, error: { kind: 'invalid_input', code } });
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

test.each([
  ['fewer starting points than people', { ...threePlaces, origins: threePlaces.origins.slice(1) }],
  ['starting points in another order', { ...threePlaces, origins: [...threePlaces.origins].reverse() }],
  ['a place with a missing trip', { ...threePlaces, places: threePlaces.places.map((place) => ({ ...place, trips: place.trips.slice(1) })) }],
  ['no places field', { origins: threePlaces.origins }],
])('refuses %s, so a trip is never shown for the wrong person', async (_name, body) => {
  answer(body);

  expect(await suggestPlaces(request)).toEqual({ ok: false, error: { kind: 'server' } });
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
  suggestPlaces(request).then((value) => (result = value));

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
  for (const failure of outingFailures) {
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

const outingsRequest: SuggestOutingsRequest = {
  p_area_ids: fiveOutings.origins.map((origin) => origin.area_id),
  p_categories: ['mall', 'cafe', 'games'],
  p_budget_pesos: null,
};

test('lists what a stop can be, malls included', async () => {
  answer(stopCategories);

  expect(await listStopCategories()).toEqual({ ok: true, data: stopCategories });
  expect(sentRequest().url).toBe('http://backend.test/rest/v1/rpc/list_categories');
});

test('asks for outings with only the area ids, stops in order and price', async () => {
  answer(fiveOutings);

  expect(await suggestOutings(outingsRequest)).toEqual({ ok: true, data: fiveOutings });
  const sent = sentRequest();
  expect(sent.url).toBe('http://backend.test/rest/v1/rpc/suggest_outings');
  expect(JSON.parse(String(sent.body))).toEqual(outingsRequest);
});

test('no outing is an answer, not an error', async () => {
  answer(priceTooLow);

  expect(await suggestOutings(outingsRequest)).toEqual({ ok: true, data: priceTooLow });
});

test('reports refused stops as invalid input', async () => {
  answer({ code: 'invalid_stops', message: '' }, 400);

  expect(await suggestOutings(outingsRequest)).toEqual({
    ok: false,
    error: { kind: 'invalid_input', code: 'invalid_stops' },
  });
});

const changeOutings = (change: (outing: (typeof fiveOutings.outings)[number]) => object) => ({
  ...fiveOutings,
  outings: fiveOutings.outings.map((outing) => ({ ...outing, ...change(outing) })),
});

test.each([
  ['people in another order', { ...fiveOutings, origins: [...fiveOutings.origins].reverse() }],
  ['an outing with a missing trip', changeOutings(({ trips }) => ({ trips: trips.slice(1) }))],
  ['an outing with a missing stop', changeOutings(({ stops }) => ({ stops: stops.slice(1) }))],
  ['stops in another order', changeOutings(({ stops }) => ({ stops: [...stops].reverse() }))],
  ['no outings field', { origins: fiveOutings.origins, blocked_stops: [] }],
  ['no reason field', { ...fiveOutings, blocked_stops: undefined }],
])('refuses %s', async (_name, body) => {
  answer(body);

  expect(await suggestOutings(outingsRequest)).toEqual({ ok: false, error: { kind: 'server' } });
});
