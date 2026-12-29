import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { failureText, listCategories, useRequest } from './api';
import { isCategory } from './components';
import { forgetLogin, getClient, readStoredLogin, secureStorage } from './client';
import { emptyPlan, finalPlan, openPlan, planSummaries, samplePlan, shareLink, sharedPlan, someoneOutPlan } from './fixtures';
import { PlanProvider, usePlan } from './plan';
import {
  createShareLink,
  declinePlaces,
  deletePlan,
  finalizePlan,
  getPlan,
  keepPlan,
  listPlans,
  restoreAllPlaces,
  restorePlaces,
  savePlan,
  setAttendance,
  undoFinal,
  useAccountActions,
} from './savedPlans';
import { enterCode, SessionProvider, useSession } from './session';
import { DropUnsavedPlan, keepUnsavedPlan, readUnsavedPlan, type PlanDraft } from './unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: jest.fn(async (key: string, value: string) => void mockItems.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockItems.delete(key)),
}));

const draft: PlanDraft = {
  title: openPlan.title,
  organizerName: 'Dea',
  email: 'ana@example.com',
  plan: { ...samplePlan, stops: openPlan.categories.filter(isCategory), priceText: '1,500', owner: null },
};

let fetchMock: jest.SpiedFunction<typeof fetch>;
let logs: jest.SpiedFunction<typeof console.log>[];

const realNow = Date.now;
let minutesPassed = 0;
const passAMinute = () => {
  minutesPassed += 1;
  jest.spyOn(Date, 'now').mockImplementation(() => realNow() + minutesPassed * 60_000);
};

type Sent = { name: string; body: Record<string, unknown> };
/** Answers each plan function by its name and body. */
function backend(answerTo: (sent: Sent) => { status?: number; body?: unknown }) {
  fetchMock.mockImplementation(async (url, init) => {
    const { status = 200, body } = answerTo({ name: nameOf(url), body: JSON.parse(String(init?.body ?? '{}')) });
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  });
}
const nameOf = (url: unknown) => String(url).split('/').pop() ?? '';
const refuse = (status: number, code: string) => ({ status, body: { code, message: '' } });
const sentTo = (name: string) =>
  fetchMock.mock.calls.filter(([url]) => nameOf(url) === name).map(([, init]) => JSON.parse(String(init?.body)));
const saved = ({ body }: Sent) => ({ body: { ...openPlan, id: body.p_id } });

beforeEach(async () => {
  passAMinute();
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  fetchMock = jest.spyOn(globalThis, 'fetch');
  logs = (['log', 'info', 'warn', 'error'] as const).map((name) => jest.spyOn(console, name).mockImplementation(() => {}));
  backend(() => ({ status: 204 }));
  await forgetLogin();
  mockItems.clear();
  await secureStorage.setItem(
    'aha-login',
    JSON.stringify({
      access_token: 'made-up-access',
      refresh_token: 'made-up-refresh',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'made-up-id', email: 'ana@example.com' },
    }),
  );
  fetchMock.mockClear();
});

afterEach(() => {
  const logged = logs.flatMap(({ mock }) => mock.calls).map((call) => call.map(String).join(' ')).join('\n');
  jest.restoreAllMocks();
  expect(logged).not.toMatch(/ana@example|made-up|Dea|Carlo|Sample/);
});

test.each<[string, () => Promise<unknown>, string, object, unknown]>([
  ['the list', listPlans, 'list_plans', {}, planSummaries],
  ['one plan', () => getPlan(openPlan.id), 'get_plan', { p_plan_id: openPlan.id }, openPlan],
  ['a plan with nothing left and no reason', () => getPlan(emptyPlan.id), 'get_plan', { p_plan_id: emptyPlan.id }, emptyPlan],
  ['see more', () => declinePlaces(openPlan.id, ['a']), 'decline_places', { p_plan_id: openPlan.id, p_place_ids: ['a'] }, openPlan],
  ['undoing a decline of nothing', () => restorePlaces(openPlan.id, []), 'restore_places', { p_plan_id: openPlan.id, p_place_ids: [] }, openPlan],
  ['starting again', () => restoreAllPlaces(openPlan.id), 'restore_places', { p_plan_id: openPlan.id }, openPlan],
  ['a final outing', () => finalizePlan(finalPlan.id, ['a', 'b']), 'finalize_plan', { p_plan_id: finalPlan.id, p_place_ids: ['a', 'b'] }, finalPlan],
  ['undoing it', () => undoFinal(openPlan.id), 'undo_final', { p_plan_id: openPlan.id }, openPlan],
  ['30 more days', () => keepPlan(openPlan.id), 'keep_plan', { p_plan_id: openPlan.id }, planSummaries[0]],
  ['the same link again', () => createShareLink(sharedPlan.id), 'create_share_link', { p_plan_id: sharedPlan.id }, shareLink],
  [
    'a first link, or another start time',
    () => createShareLink(sharedPlan.id, { p_starts_at: shareLink.starts_at }),
    'create_share_link',
    { p_plan_id: sharedPlan.id, p_starts_at: shareLink.starts_at },
    shareLink,
  ],
  [
    'a new link in place of the old one',
    () => createShareLink(sharedPlan.id, { p_replace: true }),
    'create_share_link',
    { p_plan_id: sharedPlan.id, p_replace: true },
    shareLink,
  ],
  [
    "a friend who can't come",
    () => setAttendance(sharedPlan.id, 'ben', true),
    'set_attendance',
    { p_plan_id: sharedPlan.id, p_friend_id: 'ben', p_cannot_come: true },
    someoneOutPlan,
  ],
])('%s', async (_case, call, name, sent, answer) => {
  backend(() => ({ body: answer }));

  expect(await call()).toEqual({ ok: true, data: answer });
  expect(sentTo(name)).toEqual([sent]);
});

test('deleting a plan has no answer to check', async () => {
  expect(await deletePlan(openPlan.id)).toEqual({ ok: true, data: null });
});

test.each([
  ['another plan', { ...openPlan, id: finalPlan.id }],
  ['a plan without its friends', { ...openPlan, friends: undefined }],
  ['a missing name', { ...openPlan, names: openPlan.names.slice(1) }],
  ['a final outing with a missing trip', { ...finalPlan, id: openPlan.id, final_outing: { ...openPlan.outings[0], trips: [] } }],
])('refuses %s, so nothing wrong is shown', async (_case, body) => {
  backend(() => ({ body }));

  expect(await getPlan(openPlan.id)).toEqual({ ok: false, error: { kind: 'server' } });
});

test.each([
  ['nothing', null],
  ['a link without a start time', { ...shareLink, starts_at: null }],
  ['a link without a deletion date', { ...shareLink, deletes_at: undefined }],
  ['an empty token', { ...shareLink, token: '' }],
  ['a token that would break the address', { ...shareLink, token: `${shareLink.token.slice(0, 31)}#` }],
])('refuses %s, so no broken link is sent to friends', async (_case, body) => {
  backend(() => ({ body }));

  expect(await createShareLink(sharedPlan.id)).toEqual({ ok: false, error: { kind: 'server' } });
});

test.each([
  ['friend_required', "There's nobody to ask"],
  ['start_time_required', 'Check the start time'],
  ['link_expired', 'This link has expired'],
  ['invalid_answer', 'This plan changed'],
])('the refusal %s says "%s"', async (code, title) => {
  backend(() => refuse(400, code));

  const result = await createShareLink(sharedPlan.id);

  expect(result).toEqual({ ok: false, error: { kind: 'refused', code } });
  expect(!result.ok && failureText(result.error, "We couldn't make the link").title).toBe(title);
});

test.each([
  [404, 'not_found', { kind: 'refused', code: 'not_found' }],
  [409, 'too_many_plans', { kind: 'refused', code: 'too_many_plans' }],
  [404, 'PGRST202', { kind: 'server' }],
])('%i %s becomes %o', async (status, code, error) => {
  backend(() => refuse(status, code));

  expect(await getPlan(openPlan.id)).toEqual({ ok: false, error });
});

test('two quick taps on save send one plan, which then leaves the phone', async () => {
  backend(saved);

  const [first, second] = await Promise.all([savePlan(draft), savePlan(draft)]);

  expect(first).toMatchObject({ ok: true, data: { title: openPlan.title } });
  expect(second).toBe(first);
  expect(sentTo('create_plan')).toHaveLength(1);
  expect(await readUnsavedPlan()).toBeNull();
});

test('a save whose answer got lost is tried again with the same id', async () => {
  fetchMock.mockRejectedValue(new Error('fetch failed: The Internet connection appears to be offline.'));
  expect(await savePlan(draft)).toEqual({ ok: false, error: { kind: 'offline' } });
  const lost = await readUnsavedPlan();

  backend(saved);
  expect(await savePlan(draft)).toMatchObject({ ok: true, data: { id: lost?.id } });
});

test('an id that another plan has is replaced once', async () => {
  const kept = await keepUnsavedPlan(draft);
  const usedId = kept.ok ? kept.data.id : '';
  backend((sent) => (sent.body.p_id === usedId ? refuse(409, 'id_already_used') : saved(sent)));
  expect(await savePlan(draft)).toMatchObject({ ok: true });
  expect(await readUnsavedPlan()).toBeNull();

  passAMinute();
  fetchMock.mockClear();
  backend(() => refuse(409, 'id_already_used'));
  expect(await savePlan(draft)).toEqual({ ok: false, error: { kind: 'refused', code: 'id_already_used' } });
  expect(sentTo('create_plan')).toHaveLength(2);
});

test('nothing is sent when the phone cannot keep the plan, because a retry could make a second one', async () => {
  const { setItemAsync } = jest.requireMock<{ setItemAsync: jest.Mock<() => Promise<void>> }>('expo-secure-store');
  setItemAsync.mockRejectedValueOnce(new Error('The keychain is not available'));

  expect(await savePlan(draft)).toEqual({ ok: false, error: { kind: 'phone_storage' } });
  expect(fetchMock).not.toHaveBeenCalled();
});

async function openApp() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProvider>
      <DropUnsavedPlan />
      <PlanProvider initialPlan={draft.plan}>{children}</PlanProvider>
    </SessionProvider>
  );
  const { result } = await renderHook(() => ({ session: useSession(), plan: usePlan(), account: useAccountActions() }), { wrapper });
  await waitFor(() => expect(result.current.session.status).not.toBe('loading'));
  return result;
}

test('a refused login logs out and keeps the form and the unsaved plan', async () => {
  const app = await openApp();
  backend(() => refuse(401, 'signed_out'));

  await act(async () => expect(await savePlan(draft)).toEqual({ ok: false, error: { kind: 'signed_out' } }));

  expect(app.current.session).toEqual({ status: 'signed_out' });
  expect(await readStoredLogin()).toBeNull();
  expect(app.current.plan.travellers).toHaveLength(4);
  expect(await readUnsavedPlan()).toMatchObject({ ...draft, plan: { ...draft.plan, owner: 'ana@example.com' } });
});

test.each(['logOut', 'deleteAccount'] as const)('%s leaves nothing for the next person on the phone', async (action) => {
  const app = await openApp();
  await keepUnsavedPlan(draft);

  await act(async () => expect(await app.current.account[action]()).toEqual({ ok: true, data: null }));

  expect(app.current.session).toEqual({ status: 'signed_out' });
  expect(app.current.plan).toMatchObject({ travellers: [{ id: 'you', area: null }], stops: [], priceText: '' });
  expect(mockItems.size).toBe(0);
});

test('an account that could not be deleted stays logged in, with everything', async () => {
  const app = await openApp();
  await keepUnsavedPlan(draft);
  backend(() => refuse(500, 'XX000'));

  await act(async () => expect(await app.current.account.deleteAccount()).toEqual({ ok: false, error: { kind: 'server' } }));

  expect(app.current.session.status).toBe('signed_in');
  expect(await readUnsavedPlan()).not.toBeNull();
});

const loginOf = (email: string) => ({
  access_token: `made-up-access-${email}`,
  refresh_token: `made-up-refresh-${email}`,
  token_type: 'bearer',
  expires_in: 3600,
  user: { id: `made-up-${email}`, email },
});

async function logInAs(email: string) {
  backend(() => ({ body: loginOf(email) }));
  await act(async () => expect(await enterCode(email, '01234567')).toEqual({ ok: true }));
}

/** Ana was logged in and typed no email. Then the login is refused while saving. */
async function openAppAfterRefusal() {
  const app = await openApp();
  backend(() => refuse(401, 'signed_out'));
  await act(async () => void (await savePlan({ ...draft, email: '', plan: app.current.plan })));
  expect(app.current.session.status).toBe('signed_out');
  expect(await readUnsavedPlan()).not.toBeNull();
  return app;
}

test('the same person gets their plan back after a refused login', async () => {
  const app = await openAppAfterRefusal();

  await logInAs('ana@example.com');

  expect(app.current.plan).toMatchObject({ priceText: '1,500', travellers: draft.plan.travellers });
  expect(await readUnsavedPlan()).toMatchObject({ title: draft.title });
});

test('a different person loses both the kept plan and the form, and cannot save it', async () => {
  const app = await openAppAfterRefusal();
  const oldForm = app.current.plan;
  // They open it before logging in, and type their own email.
  await keepUnsavedPlan({ ...draft, email: 'ben@example.com', plan: oldForm });

  await logInAs('ben@example.com');

  expect(app.current.plan).toMatchObject({ travellers: [{ id: 'you', area: null }], stops: [], priceText: '' });
  await waitFor(() => expect([...mockItems.keys()].filter((key) => key.startsWith('aha-unsaved-plan'))).toEqual([]));
  expect(await readUnsavedPlan()).toBeNull();
  expect(await savePlan({ ...draft, plan: oldForm })).toMatchObject({ ok: false });
  expect(sentTo('create_plan')).toHaveLength(1);
});

test('a first login keeps the plan that was just typed', async () => {
  mockItems.clear();
  const app = await openApp();
  await keepUnsavedPlan({ ...draft, email: ' Ana@Example.com ', plan: app.current.plan });

  await logInAs('ana@example.com');

  expect(app.current.plan.travellers).toHaveLength(4);
  expect(await readUnsavedPlan()).toMatchObject({ title: draft.title });
});

test('a different person never sees the plan when the phone cannot remove it', async () => {
  const app = await openAppAfterRefusal();
  const { deleteItemAsync } = jest.requireMock<{ deleteItemAsync: jest.Mock<(key: string) => Promise<void>> }>('expo-secure-store');
  const real = deleteItemAsync.getMockImplementation();
  deleteItemAsync.mockImplementation(async (key) => {
    if (key.startsWith('aha-unsaved-plan')) throw new Error('The keychain is not available');
    return real?.(key);
  });

  await logInAs('ben@example.com');
  const seen = await readUnsavedPlan().catch(() => null);
  if (real) deleteItemAsync.mockImplementation(real);

  expect(seen).toBeNull();
  expect(app.current.plan.travellers).toHaveLength(1);
});

test('a tap just after saving gives the same plan, and saving it again later makes another', async () => {
  backend(saved);
  const first = await savePlan(draft);

  expect(await savePlan(draft)).toBe(first);
  expect(await savePlan({ ...draft, title: 'Another title' })).toMatchObject({ ok: true });
  expect(sentTo('create_plan')).toHaveLength(2);

  passAMinute();
  await savePlan(draft);
  expect(new Set(sentTo('create_plan').map(({ p_id }) => p_id)).size).toBe(3);
});

/** Holds back the first answer to one plan function, until `finish`. */
function holdFirst(name: string, answerTo: (sent: Sent) => { status?: number; body?: unknown } = saved) {
  backend(answerTo);
  const answerNow = fetchMock.getMockImplementation() as typeof fetch;
  let finish: (answer: { status: number; body?: unknown }) => void = () => {};
  const held = new Promise<Response>((resolve) => {
    finish = ({ status, body }) => resolve(new Response(JSON.stringify(body), { status }));
  });
  fetchMock.mockImplementation((...request) =>
    nameOf(request[0]) === name && sentTo(name).length === 1 ? held : answerNow(...request),
  );
  return { finish: (answer: Parameters<typeof finish>[0]) => finish(answer), isSent: () => waitFor(() => expect(sentTo(name)).toHaveLength(1)) };
}

async function switchToBen(app: Awaited<ReturnType<typeof openApp>>) {
  const whileHeld = fetchMock.getMockImplementation() as typeof fetch;
  await act(async () => expect(await app.current.account.logOut()).toEqual({ ok: true, data: null }));
  await logInAs('ben@example.com');
  fetchMock.mockImplementation(whileHeld);
}
const BEN = { status: 'signed_in', email: 'ben@example.com' };

test('a refusal that arrives after somebody else logged in leaves their login alone', async () => {
  const app = await openApp();
  const held = holdFirst('list_plans');
  const list = listPlans();
  await held.isSent();
  await switchToBen(app);

  await act(async () => held.finish(refuse(401, 'signed_out')));

  expect(await list).toEqual({ ok: false, error: { kind: 'signed_out' } });
  expect(app.current.session).toEqual(BEN);
  expect(await readStoredLogin()).toMatchObject({ email: 'ben@example.com' });
});

test('a save that began before somebody else logged in is neither their answer nor in the way of theirs', async () => {
  const app = await openApp();
  const held = holdFirst('create_plan');
  const plan = { ...draft.plan, owner: 'ana@example.com' };
  const anas = savePlan({ ...draft, plan });
  await held.isSent();
  await switchToBen(app);

  const bens = await savePlan({ ...draft, plan: { ...plan, owner: 'ben@example.com' } });
  await act(async () => held.finish({ status: 200, body: { ...openPlan, id: sentTo('create_plan')[0].p_id } }));

  expect(await anas).toEqual({ ok: false, error: { kind: 'signed_out' } });
  expect(bens).toMatchObject({ ok: true, data: { id: sentTo('create_plan')[1].p_id } });
  const senders = fetchMock.mock.calls
    .filter(([url]) => nameOf(url) === 'create_plan')
    .map(([, init]) => new Headers(init?.headers).get('Authorization'));
  expect(senders).toEqual(['Bearer made-up-access', 'Bearer made-up-access-ben@example.com']);
});

test('a save is not sent as somebody who logged in after it began', async () => {
  const app = await openApp();
  backend(saved);
  const { getSession } = getClient().auth;
  jest.spyOn(getClient().auth, 'getSession').mockImplementationOnce(async () => {
    await switchToBen(app);
    return getSession.call(getClient().auth);
  });

  expect(await savePlan(draft)).toEqual({ ok: false, error: { kind: 'signed_out' } });
  expect(sentTo('create_plan')).toEqual([]);
});

test('when somebody else logs in, only the answer for an account is dropped and asked for again', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProvider>
      <PlanProvider>{children}</PlanProvider>
    </SessionProvider>
  );
  backend(() => ({ body: planSummaries }));
  const { result: app } = await renderHook(
    () => ({ list: useRequest(listPlans), stops: useRequest(listCategories), session: useSession(), plan: usePlan(), account: useAccountActions() }),
    { wrapper },
  );
  await waitFor(() => expect(app.current.list).toEqual({ status: 'done', data: planSummaries }));

  await act(async () => void (await app.current.account.logOut()));
  await waitFor(() => expect(app.current.list).toMatchObject({ status: 'failed', error: { kind: 'signed_out' } }));

  backend(({ name }) => ({ body: name === 'list_plans' ? [] : loginOf('ben@example.com') }));
  await act(async () => void (await enterCode('ben@example.com', '01234567')));
  await waitFor(() => expect(app.current.list).toEqual({ status: 'done', data: [] }));
  expect(app.current.stops).toEqual({ status: 'done', data: planSummaries });
  expect(sentTo('list_categories')).toHaveLength(1);
});

test('a refusal of an old token leaves a login that was renewed meanwhile', async () => {
  const held = holdFirst('list_plans');
  const list = listPlans();
  await held.isSent();
  await secureStorage.setItem('aha-login', JSON.stringify({ ...loginOf('ana@example.com'), access_token: 'made-up-renewed' }));

  held.finish(refuse(401, 'signed_out'));

  expect(await list).toMatchObject({ ok: false });
  expect(await readStoredLogin()).toEqual({ email: 'ana@example.com', accessToken: 'made-up-renewed' });
});

test('logging out right after tapping save leaves nothing on the phone', async () => {
  const app = await openApp();
  backend(saved);

  await act(async () => {
    const saving = savePlan(draft);
    expect(await app.current.account.logOut()).toEqual({ ok: true, data: null });
    await saving;
  });

  expect(mockItems.size).toBe(0);
});

test('an old login that cannot be renewed offline is kept, and the save can be tried again', async () => {
  const login = { ...loginOf('ana@example.com'), expires_at: Math.floor(Date.now() / 1000) - 60 };
  await secureStorage.setItem('aha-login', JSON.stringify(login));
  fetchMock.mockRejectedValue(new Error('fetch failed: The Internet connection appears to be offline.'));
  jest.useFakeTimers({ doNotFake: ['Date'] });
  const list = listPlans();
  await jest.advanceTimersByTimeAsync(10_000);
  jest.useRealTimers();

  expect(await list).toMatchObject({ ok: false, error: { kind: expect.stringMatching(/offline|timeout/) } });
  expect(await readStoredLogin()).toMatchObject({ email: 'ana@example.com' });
});
