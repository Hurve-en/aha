import { beforeEach, expect, jest, test } from '@jest/globals';

import { samplePlan } from './fixtures';
import { cleanText, findSaveProblem, keepUnsavedPlan, readUnsavedPlan, toPlanRequest, type PlanDraft } from './unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const draft: PlanDraft = {
  title: ' Sample\nSaturday ',
  organizerName: 'Dea',
  email: 'ana@example.com',
  plan: { ...samplePlan, stops: ['mall', 'cafe'], priceText: '1,500', owner: null },
};
const withNames = (...names: string[]): PlanDraft => ({
  ...draft,
  plan: { ...draft.plan, travellers: draft.plan.travellers.map((traveller, index) => ({ ...traveller, name: names[index - 1] ?? traveller.name })) },
});

async function keep(change: Partial<PlanDraft> = {}) {
  const kept = await keepUnsavedPlan({ ...draft, ...change });
  if (!kept.ok) throw new Error('Not kept');
  return kept.data;
}

beforeEach(() => {
  mockItems.clear();
  jest.restoreAllMocks();
});

test('brings back everything that was typed, and sends it with the real name and clean text', async () => {
  const kept = await keep();

  expect(await readUnsavedPlan()).toEqual(kept);
  expect(kept).toMatchObject(draft);
  expect(toPlanRequest(kept)).toEqual({
    p_id: expect.stringMatching(/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/),
    p_title: 'Sample Saturday',
    p_names: ['Dea', 'Ana', 'Ben', 'Carlo'],
    p_area_ids: ['sample-city-mango', 'coconut', 'guava', 'sample-city-papaya'],
    p_categories: ['mall', 'cafe'],
    p_budget_pesos: 1500,
  });
});

test('keeps its id for a retry or another email, and gets a new one when the plan changes', async () => {
  const { id } = await keep();

  expect((await keep({ email: 'dea@example.com', title: 'Sample Saturday' })).id).toBe(id);
  expect((await keep({ plan: { ...draft.plan, stops: ['cafe', 'mall'] } })).id).not.toBe(id);
});

test.each([
  ['a day passed', 24 * 60 * 60 * 1000],
  ['the clock moved back a day', -24 * 60 * 60 * 1000],
])('is gone from the phone after %s', async (_case, passed) => {
  const { savedAt } = await keep();
  jest.spyOn(Date, 'now').mockReturnValue(savedAt + passed - Math.sign(passed));
  expect(await readUnsavedPlan()).not.toBeNull();

  jest.spyOn(Date, 'now').mockReturnValue(savedAt + passed);
  expect(await readUnsavedPlan()).toBeNull();
  expect(mockItems.size).toBe(0);
});

test('one kept in a shape it does not know counts as none', async () => {
  await keep({ plan: { travellers: [{ id: 'you' }] } as unknown as PlanDraft['plan'] });

  expect(await readUnsavedPlan()).toBeNull();
  expect(mockItems.size).toBe(0);
});

test.each([
  ['Ana\r\nMaria\u00A0Cruz\u3000', 'Ana Maria Cruz'],
  ['\u200BA\u202Ena\u0000\uFEFF\u200D\uD83D', 'Ana'],
  ['👩‍🚀 ❤️ 1️⃣ 👨‍👩‍👧 👋🏽', '👩‍🚀 ❤️ 1️⃣ 👨‍👩‍👧 👋🏽'],
])('cleans pasted text without breaking emoji: %j', (text, clean) => {
  expect(cleanText(text)).toBe(clean);
});

test.each<[string, PlanDraft, ReturnType<typeof findSaveProblem>]>([
  ['nothing', withNames('🏖️'.repeat(20)), null],
  ['an invisible title', { ...draft, title: '\u200B ' }, { field: 'title', problem: 'missing' }],
  ['a long title', { ...draft, title: 'a'.repeat(81) }, { field: 'title', problem: 'too_long' }],
  ["no name for the organizer", { ...draft, organizerName: ' ' }, { field: 'name', travellerId: 'you', problem: 'missing' }],
  ['a long name', withNames('Ana', 'b'.repeat(41)), { field: 'name', travellerId: 'sample-ben', problem: 'too_long' }],
  ["a friend named like the organizer", withNames(' DEA'), { field: 'name', travellerId: 'sample-ana', problem: 'repeated' }],
  ['the same name in wide letters', withNames('Ana', 'ＡＮＡ'), { field: 'name', travellerId: 'sample-ben', problem: 'repeated' }],
  ['the same heart', withNames('❤', '❤️'), { field: 'name', travellerId: 'sample-ben', problem: 'repeated' }],
])('finds %s to fix before saving', (_case, plan, problem) => {
  expect(findSaveProblem(plan)).toEqual(problem);
});
