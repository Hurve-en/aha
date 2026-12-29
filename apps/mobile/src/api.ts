import type {
  Area,
  Category,
  Outing,
  PlanErrorCode,
  RouteLinesRequest,
  RouteLinesResponse,
  ShareErrorCode,
  SuggestOutingsRequest,
  SuggestOutingsResponse,
} from '@aha/api';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { use, useEffect, useState } from 'react';

import { forgetLogin, getClient, readStoredLogin } from './client';
import { isSameEmail, SessionContext } from './sessionContext';

const TIMEOUT_MS = 10_000;

const INVALID_INPUT_TEXT = {
  invalid_group_size: 'A plan needs 1 to 10 people.',
  unknown_area: "One of the areas isn't on our list anymore. Choose it again.",
  unknown_category: "That choice isn't available anymore. Pick something else to do.",
  invalid_budget: 'Check the price, then try again.',
  invalid_stops: 'Pick 1 to 3 different things to do.',
};

type InvalidInputCode = keyof typeof INVALID_INPUT_TEXT;
type RefusedCode = Exclude<PlanErrorCode, 'signed_out' | 'rate_limited'> | ShareErrorCode;

const PLAN_CHANGED = { title: 'This plan changed', body: 'Open it again to see the newest version.' };

/** What the functions for saved plans answer. */
const REFUSED_TEXT: Record<RefusedCode, { title: string; body: string }> = {
  not_found: { title: "This plan isn't there anymore", body: 'It was deleted, or its 30 days ended.' },
  invalid_title: { title: 'Check the title', body: 'It needs 1 to 80 characters.' },
  invalid_names: { title: 'Check the names', body: 'Everyone needs a different name, with 1 to 40 characters.' },
  id_already_used: { title: "We couldn't save this plan", body: 'Try again. Everything you entered is kept.' },
  too_many_plans: { title: 'You already have 50 saved plans', body: "That's the most. Delete an old plan first, then save this one." },
  nothing_left: { title: 'There are no more', body: 'Nothing else fits this plan.' },
  outing_not_suggested: PLAN_CHANGED,
  plan_final: PLAN_CHANGED,
  unknown_place: PLAN_CHANGED,
  friend_required: { title: "There's nobody to ask", body: 'To add a friend, make a copy with Change people or stops.' },
  start_time_required: { title: 'Check the start time', body: 'Pick a time from now to 90 days ahead.' },
  link_expired: { title: 'This link has expired', body: 'To ask again, make a copy with Change people or stops.' },
  invalid_answer: PLAN_CHANGED,
};

/** These can also happen while logging in. */
export type ConnectionFailure = { kind: 'offline' | 'unreachable' | 'timeout' | 'server' | 'phone_storage' };

export type ApiFailure =
  | ConnectionFailure
  /** `signed_out` means "log in again". The unsaved plan is still on the phone. */
  | { kind: 'signed_out' | 'rate_limited' }
  | { kind: 'invalid_input'; code: InvalidInputCode }
  | { kind: 'refused'; code: RefusedCode };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

export function listAreas(): Promise<ApiResult<Area[]>> {
  const client = getClient();
  const makeQuery = () => client.from('areas').select('id,name,municipality,island,lat,lon').order('name');
  return send(makeQuery, { isValid: Array.isArray, isPublic: true });
}

/** What a stop can be. */
export function listCategories(): Promise<ApiResult<Category[]>> {
  const client = getClient();
  return send(() => client.rpc('list_categories'), { isValid: Array.isArray, isPublic: true });
}

export function suggestOutings(request: SuggestOutingsRequest): Promise<ApiResult<SuggestOutingsResponse>> {
  const client = getClient();
  return send(() => client.rpc('suggest_outings', request), {
    isValid: (data) => matchesRequest(data, request),
    isPublic: true,
  });
}

/** The roads of one opened outing. Sent without the login, so nobody can tell whose outing it is. */
export function loadRouteLines(request: RouteLinesRequest): Promise<ApiResult<RouteLinesResponse>> {
  const client = getClient();
  return send(() => client.rpc('route_lines', request), {
    isValid: (data) => {
      const { to_first_stop: toFirstStop, between_stops: betweenStops } = (data ?? {}) as Partial<RouteLinesResponse>;
      return (
        Array.isArray(toFirstStop) &&
        Array.isArray(betweenStops) &&
        toFirstStop.length === request.p_area_ids.length &&
        betweenStops.length === request.p_place_ids.length - 1
      );
    },
    isPublic: true,
    withoutLogin: true,
  });
}

/** Text to show for a failure. `whatFailed` is the title when the connection isn't the cause. */
export function failureText(failure: ApiFailure, whatFailed: string): { title: string; body: string } {
  switch (failure.kind) {
    case 'offline':
      return { title: "You're offline", body: 'Connect to the internet, then try again. Everything you entered is kept.' };
    case 'unreachable':
      return { title: "Can't reach AHA", body: 'Check your internet, then try again. Everything you entered is kept.' };
    case 'timeout':
      return { title: whatFailed, body: 'It took too long. Everything you entered is kept.' };
    case 'server':
      return { title: whatFailed, body: 'Something went wrong on our side. Everything you entered is kept.' };
    case 'phone_storage':
      return { title: whatFailed, body: "Your phone's secure storage didn't work. Try again." };
    case 'signed_out':
      return { title: "You're logged out", body: 'Log in again to continue. Everything you entered is kept.' };
    case 'rate_limited':
      return { title: 'Too many tries', body: 'Wait a few minutes, then try again. Everything you entered is kept.' };
    case 'invalid_input':
      return { title: whatFailed, body: INVALID_INPUT_TEXT[failure.code] };
    case 'refused':
      return REFUSED_TEXT[failure.code];
  }
}

export type RequestState<T> =
  | { status: 'loading' }
  | { status: 'done'; data: T }
  | { status: 'failed'; error: ApiFailure; retry: () => void };

/** What only the account that asked may see. */
const accountAnswers = new WeakSet<ApiResult<unknown>>();

/**
 * Loads when the screen opens and whenever `load` changes, so wrap an inline `load` in `useCallback`. When somebody
 * logs in or out, an answer for an account is dropped and asked for again.
 */
export function useRequest<T>(load: () => Promise<ApiResult<T>>): RequestState<T> {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{
    load: typeof load;
    attempt: number;
    result: ApiResult<T>;
  } | null>(null);
  const session = use(SessionContext);
  const account = session?.status === 'signed_in' ? session.email : null;
  const [shownTo, setShownTo] = useState(account);
  const isAnswered = answer?.load === load && answer.attempt === attempt;

  // While rendering, so somebody else's answer isn't shown even for a moment.
  if (shownTo !== account) {
    setShownTo(account);
    if (!isAnswered || accountAnswers.has(answer.result)) setAttempt(attempt + 1);
  }

  useEffect(() => {
    let isCurrent = true;
    load().then((result) => {
      if (isCurrent) setAnswer({ load, attempt, result });
    });
    return () => {
      isCurrent = false;
    };
  }, [load, attempt]);

  if (!isAnswered) return { status: 'loading' };
  if (answer.result.ok) return { status: 'done', data: answer.result.data };
  return { status: 'failed', error: answer.result.error, retry: () => setAttempt(attempt + 1) };
}

type Query = {
  setHeader(name: string, value: string): Query;
  retry(enabled: boolean): Query;
  abortSignal(signal: AbortSignal): PromiseLike<Answer>;
};
type Answer = { data: unknown; error: { code?: string; message: string } | null; status: number };

type SendOptions = {
  isValid: (data: unknown) => boolean;
  /** For what also works without an account: when the login is refused, it is forgotten and the request is sent again. */
  isPublic?: boolean;
  /** For a public call that must not say who asks. */
  withoutLogin?: boolean;
  /** Sent only while this account is logged in. Null is nobody, so it is never sent. */
  account?: string | null;
};

/** The time limit covers everything, because the library may first try to renew an old login for 30 seconds. */
export async function send<T>(makeQuery: () => Query, options: SendOptions): Promise<ApiResult<T>> {
  const limit = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<ApiResult<T>>((resolve) => {
    timer = setTimeout(() => {
      resolve({ ok: false, error: { kind: 'timeout' } });
      limit.abort();
    }, TIMEOUT_MS);
  });
  const result = await Promise.race([ask<T>(makeQuery, options, limit.signal), tooLate]).finally(() => clearTimeout(timer));
  if (!options.isPublic) accountAnswers.add(result);
  return result;
}

async function ask<T>(makeQuery: () => Query, options: SendOptions, signal: AbortSignal): Promise<ApiResult<T>> {
  if (options.withoutLogin) {
    // Left out, the library would add the login by itself.
    const query = makeQuery().setHeader('Authorization', `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_KEY}`);
    return toResult(await query.retry(false).abortSignal(signal), options);
  }
  const { data, error } = await getClient().auth.getSession();
  const sender = data.session && { email: data.session.user.email ?? '', accessToken: data.session.access_token };
  if (!options.isPublic) {
    // An old login that can't be renewed now is still a login.
    if (isAuthRetryableFetchError(error)) return { ok: false, error: toFailure({ data: null, error, status: error.status }) };
    if (!sender || (options.account !== undefined && !isSameEmail(options.account ?? '', sender.email))) return signedOut();
  }

  // The library would read the login again, and it can be somebody else's by then.
  const query = sender ? makeQuery().setHeader('Authorization', `Bearer ${sender.accessToken}`) : makeQuery();
  // The library's own retries would keep people waiting 7 seconds before hearing that they are offline.
  const answer = await query.retry(false).abortSignal(signal);
  if (answer.status === 401) {
    // If the phone's storage fails here, the login is still refused, and the next request tries to forget it again.
    const hadLogin = sender !== null && (await forgetLogin(sender.accessToken).catch(() => false));
    if (!options.isPublic) return signedOut();
    return hadLogin ? ask(makeQuery, options, signal) : { ok: false, error: { kind: 'server' } };
  }
  if (!options.isPublic) {
    const now = await readStoredLogin().catch(() => sender);
    if (now?.email !== sender?.email) return signedOut();
  }
  return toResult(answer, options);
}

const toResult = <T>(answer: Answer, { isValid }: SendOptions): ApiResult<T> =>
  !answer.error && isValid(answer.data) ? { ok: true, data: answer.data as T } : { ok: false, error: toFailure(answer) };

const signedOut = (): ApiResult<never> => ({ ok: false, error: { kind: 'signed_out' } });

function toFailure({ error, status }: Answer): ApiFailure {
  // Status 0 means no answer came back. iOS explains why only in this message, in the phone's language.
  if (status === 0) return { kind: /appears to be offline/i.test(error?.message ?? '') ? 'offline' : 'unreachable' };
  const code = error?.code;
  if (status === 429) return { kind: 'rate_limited' };
  if (status === 400 && isInvalidInputCode(code)) return { kind: 'invalid_input', code };
  return isRefusedCode(code) ? { kind: 'refused', code } : { kind: 'server' };
}

function isInvalidInputCode(code: string | undefined): code is InvalidInputCode {
  return code !== undefined && Object.hasOwn(INVALID_INPUT_TEXT, code);
}

function isRefusedCode(code: string | undefined): code is RefusedCode {
  return code !== undefined && Object.hasOwn(REFUSED_TEXT, code);
}

function matchesRequest(data: unknown, { p_area_ids: areaIds, p_categories: categories }: SuggestOutingsRequest) {
  const { outings, origins, cheapest_pesos: cheapest, blocked_stops: blockedStops } = (data ?? {}) as Partial<SuggestOutingsResponse>;
  return (
    Array.isArray(blockedStops) &&
    origins?.length === areaIds.length &&
    areaIds.every((id, index) => origins[index]?.area_id === id) &&
    fitGroup(outings, areaIds.length, categories) &&
    (outings.length > 0 || typeof cheapest === 'number' || blockedStops.length > 0)
  );
}

/** Trips are matched to people by position, so a missing or moved item would show someone else's time or area. */
export function fitGroup(
  outings: Outing[] | undefined,
  peopleCount: number,
  categories: SuggestOutingsRequest['p_categories'],
): outings is Outing[] {
  return (
    Array.isArray(outings) &&
    outings.every(
      ({ trips, stops }) =>
        trips?.length === peopleCount &&
        stops?.length === categories.length &&
        categories.every((category, index) => category === 'anything' || stops[index]?.category === category),
    )
  );
}
