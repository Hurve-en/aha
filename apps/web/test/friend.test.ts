// The friend's page without a browser: what it sends, keeps and shows. T20 is in site.test.js.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { SharedPlan } from '@aha/api';

import { createFriendApi } from '../src/friend/api.ts';
import { createFriendPage } from '../src/friend/friendPage.ts';
import { createSavedAnswers } from '../src/friend/savedAnswers.ts';
import { barWords, priceWords, startWords } from '../src/friend/words.ts';

const BEN = { id: 'ben-id', name: 'Ben' };
const CAI = { id: 'cai-id', name: 'Cai' };
const stop = (id: string, name: string) =>
  ({ id, name, category: 'restaurant', kind: 'restaurant', municipality: 'Cebu City', price_pesos: 200 }) as const;
const APPLE = stop('apple', 'Apple Diner');
const MANGO = stop('mango', 'Mango Diner');
const OPEN: SharedPlan = {
  status: 'open',
  organizer_name: 'Ana',
  starts_at: '2027-01-09T07:00:00+00:00',
  friends: [BEN, CAI],
  outings: [{ stops: [APPLE] }, { stops: [MANGO] }],
  final_stops: null,
};
const CLOSED: SharedPlan = { ...OPEN, status: 'closed', outings: [] };
const FINAL: SharedPlan = { ...CLOSED, final_stops: [MANGO] };

type Call = { url: string; body: Record<string, unknown>; init: RequestInit };
type Answer = { status: number; json?: unknown } | 'no answer';
const refusal = (code: string, status = 409): Answer => ({ status, json: { code, message: 'x' } });

/** A backend that keeps every request. `answer` says what it replies, and the plan is the default. */
function setUp({ token = 'token-1', storage = new Map<string, string>(), online = true } = {}) {
  const calls: Call[] = [];
  const backend = {
    online,
    answer: (_call: Call): Answer | Promise<Answer> => ({ status: 200, json: OPEN }),
  };
  const fetch = async (url: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: String(url), body: JSON.parse(String(init.body)), init };
    calls.push(call);
    const answer = await backend.answer(call);
    if (answer === 'no answer') throw new TypeError('Failed to fetch');
    return new Response(answer.json === undefined ? null : JSON.stringify(answer.json), { status: answer.status });
  };
  const page = createFriendPage({
    token,
    api: createFriendApi({ url: 'https://backend.test', key: 'public-key', fetch, isOnline: () => backend.online }),
    saved: createSavedAnswers(() => ({
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => void storage.set(key, value),
      removeItem: (key) => void storage.delete(key),
    })),
    onChange: () => {},
  });
  const responses = () => calls.filter(({ url }) => url.endsWith('/respond')).map(({ body }) => body);
  return { page, calls, responses, backend, storage };
}

/** Lets every waiting request finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

async function openAs(friend: { id: string }, options?: Parameters<typeof setUp>[0]) {
  const all = setUp(options);
  await all.page.open();
  all.page.pickName(friend.id);
  return all;
}

test('T21: one POST with the token in its body, and in no address or header', async () => {
  const { page, calls } = setUp();
  await page.open();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(calls[0].body, { p_token: 'token-1' });
  assert.doesNotMatch(calls[0].url + JSON.stringify(calls[0].init.headers), /token-1/);
  assert.equal(page.view().screen, 'names');
});

test('T22: a field that is not in the contract never gets into the page', async () => {
  const { page, backend } = setUp();
  const stops = [{ ...APPLE, minutes: 7919, needs_ferry: true }];
  backend.answer = () => ({ status: 200, json: { ...OPEN, minutes: 7919, friends: [{ ...BEN, area: 7919 }], outings: [{ stops, trips: [7919] }] } });
  await page.open();
  assert.equal(page.view().screen, 'names');
  assert.deepEqual(page.view().plan, { ...OPEN, friends: [BEN], outings: [{ stops: [APPLE] }] });
});

test('an answer that is not a plan is a failure, not an empty page', async () => {
  for (const json of [null, {}, { ...OPEN, outings: [{ stops: [{ ...APPLE, category: 'area' }] }] }, { ...OPEN, starts_at: 'soon' }]) {
    const { page, backend } = setUp();
    backend.answer = () => ({ status: 200, json });
    await page.open();
    assert.equal(page.view().screen, 'failed', JSON.stringify(json));
  }
});

test('T23: nothing on the page can turn text into HTML', () => {
  const folder = new URL('../src/friend/', import.meta.url);
  const code = readdirSync(folder).filter((name) => name.endsWith('.ts'));
  assert.ok(code.length > 0);
  for (const name of code) {
    assert.doesNotMatch(
      readFileSync(new URL(name, folder), 'utf8'),
      /innerHTML|outerHTML|insertAdjacentHTML|setHTML|parseFromString|createContextualFragment|document\.write|srcdoc|\beval\b|console\./,
      name,
    );
  }
});

test('T24: while one tap is being sent, only the newest later tap for each place follows', async () => {
  const { page, responses, backend } = await openAs(BEN);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  backend.answer = async () => {
    await held;
    return { status: 200, json: OPEN };
  };
  page.answer(APPLE.id, 'works');
  page.answer(MANGO.id, 'works');
  page.answer(MANGO.id, 'not_this');
  page.answer(APPLE.id, 'not_this');
  assert.deepEqual(page.view().answers.places, { apple: 'not_this', mango: 'not_this' });
  assert.equal(page.view().save.state, 'saving');
  release();
  await settle();
  assert.deepEqual(responses().map(({ p_place_id, p_answer }) => [p_place_id, p_answer]), [
    ['apple', 'works'],
    ['mango', 'not_this'],
    ['apple', 'not_this'],
  ]);
  assert.equal(page.view().save.state, 'saved');
});

test('T24: a tap without internet stays visible, says that it is not saved, and can be sent again', async () => {
  const { page, responses, backend, storage } = await openAs(BEN);
  backend.online = false;
  page.answer(MANGO.id, 'works');
  await settle();
  assert.equal(responses().length, 0);
  assert.equal(page.view().answers.places.mango, 'works');
  assert.equal(barWords(page.view()).text, "Mango Diner isn't saved. You're offline.");
  assert.equal(storage.size, 0);

  backend.online = true;
  backend.answer = () => 'no answer';
  page.answer(APPLE.id, 'works');
  await settle();
  assert.equal(barWords(page.view()).text, "We couldn't tell if that saved.");
  backend.answer = () => ({ status: 200, json: OPEN });
  page.sendAgain();
  await settle();
  assert.equal(page.view().save.state, 'saved');
  assert.deepEqual(new Set(responses().slice(1).map(({ p_place_id }) => p_place_id)), new Set(['mango', 'apple']));
});

test('T25: a tap after closing loads the plan again and says that it was not saved', async () => {
  for (const closed of [FINAL, CLOSED]) {
    const { page, backend, storage } = await openAs(BEN);
    backend.answer = ({ url }) => (url.endsWith('/respond') ? refusal('responses_closed') : { status: 200, json: closed });
    page.answer(MANGO.id, 'works');
    await settle();
    assert.equal(page.view().screen, 'closed');
    assert.deepEqual(page.view().plan, closed);
    assert.equal(page.view().notice, 'too_late');
    assert.equal(storage.size, 0);
  }
});

test("T26: an expired link removes only its own link's answers", async () => {
  const storage = new Map<string, string>();
  for (const token of ['token-1', 'token-2']) {
    const { page } = await openAs(BEN, { token, storage });
    page.answer(MANGO.id, 'works');
    await settle();
  }
  const { page, backend } = setUp({ token: 'token-1', storage });
  backend.answer = () => refusal('link_expired', 404);
  await page.open();
  assert.equal(page.view().screen, 'expired');
  assert.equal(page.view().plan, null);
  const kept = [...storage.keys()];
  assert.equal(kept.length, 1);
  assert.match(kept[0], /token-2/);
});

test('T26: without a token nothing is asked and nothing is removed', async () => {
  const storage = new Map([['aha:token-1', '{}']]);
  const { page, calls } = setUp({ token: '', storage });
  await page.open();
  assert.equal(page.view().screen, 'expired');
  assert.equal(calls.length, 0);
  assert.equal(storage.size, 1);
});

test('T37: "I can\'t come" is sent only after the confirm, and can be taken back', async () => {
  const { page, responses } = await openAs(BEN);
  page.ask('cannot_come');
  page.closeQuestion();
  page.ask('cannot_come');
  await settle();
  assert.equal(responses().length, 0);
  page.confirmCannotCome();
  await settle();
  assert.equal(page.view().question, null);
  assert.equal(page.view().answers.cannotCome, true);
  page.canCome();
  await settle();
  assert.equal(page.view().answers.cannotCome, false);
  assert.deepEqual(responses(), [
    { p_token: 'token-1', p_friend_id: BEN.id, p_answer: 'cannot_come' },
    { p_token: 'token-1', p_friend_id: BEN.id, p_answer: 'can_come' },
  ]);
});

test('T38: with empty storage the note is there, and a tap sends only its own place', async () => {
  const { page, responses } = await openAs(BEN);
  assert.equal(page.view().mayHaveAnswered, true);
  page.answer(MANGO.id, 'works');
  await settle();
  assert.equal(page.view().mayHaveAnswered, true);
  assert.deepEqual(responses(), [{ p_token: 'token-1', p_friend_id: BEN.id, p_answer: 'works', p_place_id: 'mango' }]);
});

test('T39: a name that is gone shows the names again and removes the answers of that link', async () => {
  const storage = new Map<string, string>();
  const { page, backend } = await openAs(BEN, { storage });
  page.answer(MANGO.id, 'works');
  await settle();
  assert.equal(storage.size, 1);
  backend.answer = ({ url }) =>
    url.endsWith('/respond') ? refusal('invalid_answer', 400) : { status: 200, json: { ...OPEN, friends: [CAI] } };
  page.answer(APPLE.id, 'works');
  await settle();
  assert.equal(page.view().screen, 'names');
  assert.equal(page.view().notice, 'name_gone');
  assert.deepEqual(page.view().plan?.friends, [CAI]);
  assert.equal(storage.size, 0);
});

test('a place that left the list is not marked, and the other taps still go out', async () => {
  const { page, backend, responses, storage } = await openAs(BEN);
  backend.answer = () => ({ status: 200, json: { ...OPEN, outings: [{ stops: [APPLE] }] } });
  page.answer(MANGO.id, 'works');
  page.answer(APPLE.id, 'works');
  await settle();
  assert.equal(responses().length, 2);
  assert.equal(barWords(page.view()).text, "That place isn't in the plan anymore.");
  assert.deepEqual(page.view().answers.places, { apple: 'works' });
  assert.doesNotMatch([...storage.values()].join(), /mango/);
});

test('T41: each link and each name shows only its own answers', async () => {
  const storage = new Map<string, string>();
  const ben = await openAs(BEN, { storage });
  ben.page.answer(MANGO.id, 'works');
  await settle();
  ben.page.changeName();
  ben.page.pickName(CAI.id);
  assert.deepEqual(ben.page.view().answers.places, {});
  assert.equal(ben.page.view().mayHaveAnswered, true);

  const again = await openAs(BEN, { storage });
  assert.deepEqual(again.page.view().answers.places, { mango: 'works' });
  assert.equal(again.page.view().mayHaveAnswered, false);
  const other = await openAs(BEN, { storage, token: 'token-2' });
  assert.deepEqual(other.page.view().answers.places, {});
});

test('a tap that is still being sent when the name changes is saved for the first name', async () => {
  const { page, responses, storage } = await openAs(BEN);
  page.answer(MANGO.id, 'works');
  page.answer(APPLE.id, 'works');
  page.changeName();
  page.pickName(CAI.id);
  await settle();
  assert.deepEqual(responses().map(({ p_friend_id }) => p_friend_id), [BEN.id, BEN.id]);
  assert.deepEqual(page.view().answers.places, {});
  assert.equal(page.view().save.state, 'idle');
  assert.deepEqual(Object.keys(JSON.parse([...storage.values()][0])), [BEN.id]);
});

test('"Delete my data" sends the name after the confirm, and forgets the answers', async () => {
  const { page, calls, backend, storage } = await openAs(BEN);
  page.answer(MANGO.id, 'works');
  await settle();
  page.ask('delete');
  assert.equal(calls.length, 2);
  backend.answer = () => 'no answer';
  await page.confirmDelete();
  assert.equal(page.view().question?.failure, 'unsure');
  assert.equal(storage.size, 1);
  backend.answer = () => ({ status: 204 });
  await page.confirmDelete();
  assert.deepEqual(calls.at(-1)?.body, { p_token: 'token-1', p_friend_id: BEN.id });
  assert.match(calls.at(-1)?.url ?? '', /\/delete_friend_data$/);
  assert.equal(page.view().screen, 'deleted');
  assert.equal(storage.size, 0);
});

test('a tap answered after the data is deleted is not kept', async () => {
  const { page, backend, storage } = await openAs(BEN);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  backend.answer = async ({ url }) => {
    if (url.endsWith('/delete_friend_data')) return { status: 204 };
    await held;
    return { status: 200, json: OPEN };
  };
  page.answer(MANGO.id, 'works');
  page.ask('delete');
  await page.confirmDelete();
  release();
  await settle();
  assert.equal(storage.size, 0);
  assert.equal(page.view().screen, 'deleted');
});

test('on a closed plan the names appear only after "Delete my data"', async () => {
  const { page, backend } = setUp();
  backend.answer = () => ({ status: 200, json: FINAL });
  await page.open();
  assert.equal(page.view().screen, 'closed');
  page.ask('delete');
  assert.equal(page.view().screen, 'whose');
  assert.equal(page.view().question, null);
  page.pickName(CAI.id);
  assert.deepEqual(page.view().question?.friend, CAI);
});

test('storage that is blocked does not stop anyone from answering', async () => {
  const { page } = setUp();
  const blocked = createSavedAnswers(() => {
    throw new Error('SecurityError');
  });
  assert.equal(blocked.read('t', 'f'), null);
  blocked.write('t', 'f', { places: {}, cannotCome: false });
  blocked.forget('t');
  await page.open();
  assert.equal(page.view().screen, 'names');
});

test('prices and the start time, in Philippine time on any computer', () => {
  assert.equal(priceWords({ ...APPLE, price_pesos: 1350 }), 'Up to ₱1,350');
  assert.equal(priceWords({ ...APPLE, price_pesos: 0 }), 'Free');
  assert.equal(priceWords({ ...APPLE, category: 'mall', price_pesos: 0 }), 'Free to enter');
  assert.equal(priceWords({ ...APPLE, price_pesos: null }), 'Price unknown');
  assert.equal(startWords('2027-01-09T07:00:00+00:00'), 'Sat, Jan 9, 3:00 PM');
  assert.equal(startWords('2027-01-09T17:30:00+00:00'), 'Sun, Jan 10, 1:30 AM');
});
