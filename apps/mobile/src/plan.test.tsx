import { expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { areas, samplePlan } from './fixtures';
import { MAX_PEOPLE, MAX_PRICE_PESOS, MAX_STOPS, PlanProvider, usePlan, type PlanState } from './plan';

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

test('keeps stops in the order they were picked, and renumbers after a removal', async () => {
  const { plan, change } = await openPlan();

  await change(() => plan().toggleStop('mall'));
  await change(() => plan().toggleStop('cafe'));
  await change(() => plan().toggleStop('games'));
  expect(plan().stops).toEqual(['mall', 'cafe', 'games']);

  await change(() => plan().toggleStop('mall'));
  expect(plan().stops).toEqual(['cafe', 'games']);
  await change(() => plan().toggleStop('mall'));
  expect(plan().stops).toEqual(['cafe', 'games', 'mall']);
});

test('ignores a fourth stop, even when tapped at once', async () => {
  const { plan, change } = await openPlan();

  await change(() => {
    for (const stop of ['mall', 'cafe', 'games', 'beach'] as const) plan().toggleStop(stop);
  });

  expect(plan().stops).toEqual(['mall', 'cafe', 'games']);
  expect(plan().stops).toHaveLength(MAX_STOPS);
});

test('swaps a stop with the one before it', async () => {
  const { plan, change } = await openPlan({ ...samplePlan, stops: ['mall', 'cafe', 'games'] });

  await change(() => plan().moveStopEarlier('cafe'));
  expect(plan().stops).toEqual(['cafe', 'mall', 'games']);
  await change(() => plan().moveStopEarlier('games'));
  expect(plan().stops).toEqual(['cafe', 'games', 'mall']);
});

test.each(['mall', 'beach'] as const)('moving %s earlier changes nothing when it is first or not picked', async (stop) => {
  const { plan, change } = await openPlan({ ...samplePlan, stops: ['mall', 'cafe'] });

  await change(() => plan().moveStopEarlier(stop));

  expect(plan().stops).toEqual(['mall', 'cafe']);
});

test.each([
  ['', '', null],
  ['0', '0', 0],
  ['007', '7', 7],
  ['1500', '1,500', 1500],
  ['1,500', '1,500', 1500],
  ['₱1,500', '1,500', 1500],
  ['99999', '99,999', 99_999],
  ['12a3', '123', 123],
  ['abc', '', null],
])('typing "%s" as the price shows "%s"', async (typed, shown, pesos) => {
  const { plan, change } = await openPlan();

  await change(() => plan().setPrice(typed));

  expect(plan()).toMatchObject({ priceText: shown, pricePesos: pesos, isPriceOverMost: false });
});

test('350.50 is 350, pasted or typed one key at a time', async () => {
  const { plan, change } = await openPlan();

  await change(() => plan().setPrice('₱350.50'));
  expect(plan().pricePesos).toBe(350);

  await change(() => plan().setPrice(''));
  for (const key of '350.50') await change(() => plan().setPrice(plan().priceText + key));
  expect(plan().pricePesos).toBe(350);

  await change(() => plan().finishPrice());
  expect(plan()).toMatchObject({ priceText: '350', pricePesos: 350 });
});

test('a price over the most keeps the last one, until the next change', async () => {
  const { plan, change } = await openPlan();
  await change(() => plan().setPrice('99999'));

  await change(() => plan().setPrice('99,9991'));
  expect(plan()).toMatchObject({ priceText: '99,999', pricePesos: MAX_PRICE_PESOS, isPriceOverMost: true });

  await change(() => plan().setPrice('9,999'));
  expect(plan()).toMatchObject({ priceText: '9,999', pricePesos: 9999, isPriceOverMost: false });
});

test('searches for outings with the stops in order, the areas and the price', async () => {
  const { plan, change } = await openPlan(samplePlan);
  expect(plan().outingsRequest).toBeNull();

  await change(() => {
    plan().toggleStop('cafe');
    plan().toggleStop('mall');
    plan().setPrice('300');
  });

  expect(plan().outingsRequest).toEqual({
    p_area_ids: samplePlan.travellers.map(({ area }) => area?.id),
    p_categories: ['cafe', 'mall'],
    p_budget_pesos: 300,
  });
});

test('no price means any price, and 0 means free', async () => {
  const { plan, change } = await openPlan({ ...samplePlan, stops: ['beach'] });
  expect(plan().outingsRequest?.p_budget_pesos).toBeNull();

  await change(() => plan().setPrice('0'));

  expect(plan().outingsRequest?.p_budget_pesos).toBe(0);
});

test('an unfinished group blocks the outing search too', async () => {
  const { plan, change } = await openPlan({ ...samplePlan, stops: ['beach'] });

  await change(() => plan().addFriend('Zed'));

  expect(plan().outingsRequest).toBeNull();
});

test('the outing request stays the same object when only the look of the price changes', async () => {
  const { plan, change } = await openPlan({ ...samplePlan, stops: ['beach'], priceText: '350' });
  const before = plan().outingsRequest;

  await change(() => plan().setPrice('350.'));

  expect(plan().outingsRequest).toBe(before);
});
