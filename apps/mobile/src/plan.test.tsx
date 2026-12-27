import { expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { areas, samplePlan } from './fixtures';
import { MAX_PEOPLE, PlanProvider, usePlan, type PlanState } from './plan';

const [north, south] = areas;
if (!north || !south) throw new Error('The sample areas are missing');

async function openPlan(initialPlan?: PlanState) {
  const { result } = await renderHook(usePlan, {
    wrapper: ({ children }) => <PlanProvider initialPlan={initialPlan}>{children}</PlanProvider>,
  });
  return { plan: () => result.current, change: (action: () => void) => act(async () => action()) };
}

test('starts with only the organizer, who still needs an area', async () => {
  const { plan } = await openPlan();

  expect(plan().travellers).toEqual([{ id: 'you', name: 'You', area: null }]);
  expect(plan()).toMatchObject({ category: null, budget: null, suggestRequest: null });
  expect(plan().groupProblem).toEqual({ travellerId: 'you', missing: 'area' });
});

test('one person with an area and a category is enough to search', async () => {
  const { plan, change } = await openPlan();

  await change(() => plan().setArea('you', north));
  expect(plan().groupProblem).toBeNull();
  expect(plan().suggestRequest).toBeNull();
  await change(() => plan().setCategory('beach'));

  expect(plan().suggestRequest).toEqual({ p_area_ids: [north.id], p_category: 'beach', p_budget_pesos: null });
});

test('sends areas in the order of the travellers, and never a name', async () => {
  const { plan, change } = await openPlan();
  await change(() => {
    plan().addFriend('Ana');
    plan().setArea('you', south);
    plan().setCategory('games');
    plan().setBudget(500);
  });
  const ana = plan().travellers[1];

  await change(() => plan().setArea(ana?.id ?? '', north));

  expect(plan().suggestRequest).toEqual({ p_area_ids: [south.id, north.id], p_category: 'games', p_budget_pesos: 500 });
});

test('blocks the search for a blank name or a missing area', async () => {
  const { plan, change } = await openPlan(samplePlan);
  expect(plan().suggestRequest).not.toBeNull();
  const friend = plan().travellers[1]?.id ?? '';

  await change(() => plan().rename(friend, '   '));
  expect(plan().groupProblem).toEqual({ travellerId: friend, missing: 'name' });
  expect(plan().suggestRequest).toBeNull();

  await change(() => plan().rename(friend, 'Ana'));
  await change(() => plan().addFriend('Zed'));
  expect(plan().groupProblem).toMatchObject({ missing: 'area' });
  expect(plan().suggestRequest).toBeNull();
});

test('stops at 10 people, even when tapped many times at once', async () => {
  const { plan, change } = await openPlan();

  await change(() => {
    for (let i = 0; i < 15; i++) plan().addFriend(`Friend ${i}`);
  });

  expect(plan().travellers).toHaveLength(MAX_PEOPLE);
  expect(plan().isFull).toBe(true);
  expect(new Set(plan().travellers.map((traveller) => traveller.id)).size).toBe(MAX_PEOPLE);
});

test('removes a friend, but never the organizer', async () => {
  const { plan, change } = await openPlan(samplePlan);
  const before = plan().travellers;

  await change(() => plan().removeFriend('you'));
  expect(plan().travellers).toEqual(before);
  await change(() => plan().removeFriend(before[1]?.id ?? ''));
  expect(plan().travellers).toEqual(before.filter((_, index) => index !== 1));
});

test('a friend added after a removal gets a new id', async () => {
  const { plan, change } = await openPlan(samplePlan);
  const last = samplePlan.travellers.at(-1)?.id ?? '';

  await change(() => plan().removeFriend(last));
  await change(() => plan().addFriend('New'));

  expect(plan().travellers.at(-1)).toMatchObject({ name: 'New', area: null });
  expect(plan().travellers.at(-1)?.id).not.toBe(last);
});

test('the search request stays the same object until the plan changes', async () => {
  const { plan, change } = await openPlan(samplePlan);
  const before = plan().suggestRequest;

  await change(() => plan().setBudget(plan().budget));

  expect(plan().suggestRequest).toBe(before);
});

test('explains a missing provider', async () => {
  const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

  await expect(renderHook(usePlan)).rejects.toThrow('PlanProvider');
  logged.mockRestore();
});
