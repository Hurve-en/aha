import type {
  Area,
  Category,
  Origin,
  StopCategoryCount,
  SuggestOutingsRequest,
  SuggestOutingsResponse,
  SuggestRequest,
  SuggestResponse,
} from '@aha/api';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

const TIMEOUT_MS = 10_000;

const INVALID_INPUT_TEXT = {
  invalid_group_size: 'A plan needs 1 to 10 people.',
  unknown_area: "One of the areas isn't on our list anymore. Choose it again.",
  unknown_category: "That choice isn't available anymore. Pick something else to do.",
  invalid_budget: 'Check the price, then try again.',
  invalid_stops: 'Pick 1 to 3 different things to do.',
};

type InvalidInputCode = keyof typeof INVALID_INPUT_TEXT;

/** How `suggestOutings` can fail. */
export type OutingFailure =
  | { kind: 'offline' | 'unreachable' | 'timeout' | 'server' }
  | { kind: 'invalid_input'; code: InvalidInputCode };

/** The slice 1 calls send no stops, so they are never refused for them. */
export type ApiFailure = Exclude<OutingFailure, { code: string }> | { kind: 'invalid_input'; code: Exclude<InvalidInputCode, 'invalid_stops'> };

export type ApiResult<T, Failure = ApiFailure> = { ok: true; data: T } | { ok: false; error: Failure };

export function listAreas(): Promise<ApiResult<Area[]>> {
  const query = getClient().from('areas').select('id,name,municipality,island,lat,lon').order('name');
  return send(query, (data) => Array.isArray(data));
}

export function listCategories(): Promise<ApiResult<Category[]>> {
  return send(getClient().rpc('list_categories'), (data) => Array.isArray(data));
}

export function suggestPlaces(request: SuggestRequest): Promise<ApiResult<SuggestResponse>> {
  return send(getClient().rpc('suggest_places', request), (data) => matchesPeople(data, request.p_area_ids));
}

/** What a stop can be, malls included. */
export function listStopCategories(): Promise<ApiResult<StopCategoryCount[]>> {
  return send(getClient().rpc('list_categories'), (data) => Array.isArray(data));
}

export function suggestOutings(
  request: SuggestOutingsRequest,
): Promise<ApiResult<SuggestOutingsResponse, OutingFailure>> {
  return send(getClient().rpc('suggest_outings', request), (data) => matchesOutingRequest(data, request));
}

/** Text to show for a failure. `whatFailed` is the title when the connection isn't the cause. */
export function failureText(failure: OutingFailure, whatFailed: string): { title: string; body: string } {
  switch (failure.kind) {
    case 'offline':
      return { title: "You're offline", body: 'Connect to the internet, then try again. Everything you entered is kept.' };
    case 'unreachable':
      return { title: "Can't reach AHA", body: 'Check your internet, then try again. Everything you entered is kept.' };
    case 'timeout':
      return { title: whatFailed, body: 'It took too long. Everything you entered is kept.' };
    case 'server':
      return { title: whatFailed, body: 'Something went wrong on our side. Everything you entered is kept.' };
    case 'invalid_input':
      return { title: whatFailed, body: INVALID_INPUT_TEXT[failure.code] };
  }
}

export type RequestState<T, Failure = ApiFailure> =
  | { status: 'loading' }
  | { status: 'done'; data: T }
  | { status: 'failed'; error: Failure; retry: () => void };

/** Loads when the screen opens and whenever `load` changes, so wrap an inline `load` in `useCallback`. */
export function useRequest<T, Failure = ApiFailure>(
  load: () => Promise<ApiResult<T, Failure>>,
): RequestState<T, Failure> {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{
    load: typeof load;
    attempt: number;
    result: ApiResult<T, Failure>;
  } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    load().then((result) => {
      if (isCurrent) setAnswer({ load, attempt, result });
    });
    return () => {
      isCurrent = false;
    };
  }, [load, attempt]);

  if (answer?.load !== load || answer.attempt !== attempt) return { status: 'loading' };
  if (answer.result.ok) return { status: 'done', data: answer.result.data };
  return { status: 'failed', error: answer.result.error, retry: () => setAttempt(attempt + 1) };
}

let client: SupabaseClient | undefined;

function getClient(): SupabaseClient {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  if (!url) throw missingSetting('EXPO_PUBLIC_SUPABASE_URL');
  if (!key) throw missingSetting('EXPO_PUBLIC_SUPABASE_KEY');
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

function missingSetting(name: string) {
  return new Error(`${name} is missing. Add it to apps/mobile/.env.local and restart Expo. See ARCHITECTURE.md.`);
}

type Query = {
  retry(enabled: boolean): Query;
  abortSignal(signal: AbortSignal): PromiseLike<Answer>;
};
type Answer = { data: unknown; error: { code?: string; message: string } | null; status: number };

async function send<T, Failure extends OutingFailure>(
  query: Query,
  isValid: (data: unknown) => boolean,
): Promise<ApiResult<T, Failure>> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  // The library's own retries would keep people waiting 7 seconds before hearing that they are offline.
  const answer = await query.retry(false).abortSignal(timeout.signal);
  clearTimeout(timer);

  if (!answer.error && isValid(answer.data)) return { ok: true, data: answer.data as T };
  const error: OutingFailure = timeout.signal.aborted ? { kind: 'timeout' } : toFailure(answer);
  return { ok: false, error: error as Failure };
}

function toFailure({ error, status }: Answer): OutingFailure {
  // Status 0 means no answer came back. iOS explains why only in this message, in the phone's language.
  if (status === 0) return { kind: /appears to be offline/i.test(error?.message ?? '') ? 'offline' : 'unreachable' };
  const code = error?.code;
  return status === 400 && isInvalidInputCode(code) ? { kind: 'invalid_input', code } : { kind: 'server' };
}

function isInvalidInputCode(code: string | undefined): code is InvalidInputCode {
  return code !== undefined && Object.hasOwn(INVALID_INPUT_TEXT, code);
}

/** Trips are matched to people by position, so a missing or moved item would show someone else's time or area. */
function matchesPeople(data: unknown, areaIds: string[]): boolean {
  const { places, origins } = (data ?? {}) as Partial<SuggestResponse>;
  return (
    Array.isArray(places) &&
    areInOrder(origins, areaIds) &&
    places.every((place) => place.trips?.length === areaIds.length)
  );
}

function matchesOutingRequest(data: unknown, { p_area_ids: areaIds, p_categories: categories }: SuggestOutingsRequest) {
  const { outings, origins, blocked_stops: blockedStops } = (data ?? {}) as Partial<SuggestOutingsResponse>;
  return (
    Array.isArray(outings) &&
    Array.isArray(blockedStops) &&
    areInOrder(origins, areaIds) &&
    outings.every(
      ({ trips, stops }) =>
        trips?.length === areaIds.length &&
        stops?.length === categories.length &&
        categories.every((category, index) => stops[index]?.category === category),
    )
  );
}

const areInOrder = (origins: Origin[] | undefined, areaIds: string[]) =>
  origins?.length === areaIds.length && areaIds.every((id, index) => origins[index]?.area_id === id);
