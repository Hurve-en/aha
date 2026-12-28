import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { forgetLogin, readStoredLogin, secureStorage } from './client';
import { emptyPlan, finalPlan, openPlan, planSummaries, samplePlan } from './fixtures';
import { PlanProvider, usePlan } from './plan';
import {
  declinePlaces,
  deletePlan,
  finalizePlan,
  getPlan,
  keepPlan,
  listPlans,
  restoreAllPlaces,
  restorePlaces,
  savePlan,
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
  plan: { ...samplePlan, stops: openPlan.categories, priceText: '1,500', owner: null },
};

let fetchMock: jest.SpiedFunction<typeof fetch>;
let logs: jest.SpiedFunction<typeof console.log>[];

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
  ['a missing name', { ...openPlan, names: openPlan.names.slice(1) }],
  ['a final outing with a missing trip', { ...finalPlan, id: openPlan.id, final_outing: { ...openPlan.outings[0], trips: [] } }],
])('refuses %s, so nothing wrong is shown', async (_case, body) => {
  backend(() => ({ body }));

  expect(await getPlan(openPlan.id)).toEqual({ ok: false, error: { kind: 'server' } });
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

async function logInAs(email: string) {
  backend(() => ({
    body: {
      access_token: `made-up-access-${email}`,
      refresh_token: `made-up-refresh-${email}`,
      token_type: 'bearer',
      expires_in: 3600,
      user: { id: `made-up-${email}`, email },
    },
  }));
  await act(async () => expect(await enterCode(email, '012345')).toEqual({ ok: true }));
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
