import type { PlanView } from '@aha/api';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack, type Href } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import SaveLayout from '../../app/(save)/_layout';
import SaveRoute from '../../app/(save)/save';
import SavedPlanRoute from '../../app/plan/[id]';
import { Text } from '../../components';
import { areas, finalPlan, openPlan, samplePlan } from '../../fixtures';
import { loginOf, refuse, startBackend, storeLogin, type Reply } from '../../fixtures/backend';
import { PlanProvider, usePlan, type PlanState } from '../../plan';
import { enterCode, SessionProvider } from '../../session';
import { keepUnsavedPlan, readUnsavedPlan } from '../../unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';
const FIRST_PLACES = ['sample-mall', 'test-mall', 'north-mall', 'guava-mall', 'coconut-mall'];
const [first, second] = openPlan.outings;
if (!first || !second) throw new Error('The sample outings are missing');
const FIRST_OUTING = first.stops.map(({ id }) => id);
const onlySecond: PlanView = { ...openPlan, outings: [second], declined_count: 10 };
const unsavedPlan = { title: 'Unsaved', organizerName: 'Dea', email: EMAIL, plan: { ...samplePlan, stops: [], priceText: '', owner: null } };

let backend: Awaited<ReturnType<typeof startBackend>>;

function Form() {
  const { travellers, stops, priceText, markSaved } = usePlan();
  return (
    <Text onPress={() => markSaved(openPlan.id)}>
      Form: {travellers.map(({ name, area }) => `${name} ${area?.name}`).join(', ')}; {stops.join(' > ')}; {priceText || 'any price'}
    </Text>
  );
}

type Opening = { form?: PlanState; params?: string; isJustSaved?: boolean };

async function openSaved(plan: PlanView, { form, params = '', isJustSaved = false }: Opening = {}) {
  backend.answers.get_plan ??= () => ({ body: plan });
  await renderRouter(
    {
      _layout: () => (
        <SessionProvider>
          <PlanProvider initialPlan={form}>
            <Stack />
          </PlanProvider>
        </SessionProvider>
      ),
      index: Form,
      group: Form,
      plans: () => <Text>Saved plans screen</Text>,
      'plan/[id]': SavedPlanRoute,
      '(save)/_layout': SaveLayout,
      '(save)/save': SaveRoute,
    },
    { initialUrl: '/' },
  );
  if (isJustSaved) await fireEvent.press(screen.getByText(/^Form: /));
  await act(() => router.push(`/plan/${plan.id}${params}` as Href));
}

const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const press = async (name: string) => user().press(await screen.findByRole('button', { name }));
/** The button in a sheet comes after the one that opened it. */
const pressLast = async (name: string) => user().press((await screen.findAllByRole('button', { name })).at(-1)!);
const openCard = async (name: RegExp) => user().press(await screen.findByRole('button', { name }));
/** Both before the screen can turn the button off. */
const tapTwice = (button: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => {
    void fireEvent.press(button);
    void fireEvent.press(button);
  });
const celebration = () => screen.queryByTestId('just-saved', { includeHiddenElements: true });
const FIRST_CARD = /^1.*Sample Mall/;

/** An answer that waits until `give` is called. */
function waitingAnswer() {
  let give: (reply: Reply) => void = () => {};
  const reply = new Promise<Reply>((resolve) => {
    give = resolve;
  });
  return { reply, give: (answer: Reply) => act(async () => give(answer)) };
}

beforeEach(async () => {
  mockItems.clear();
  backend = await startBackend({ areas: () => ({ body: areas }), list_plans: () => ({ body: [] }) });
  await storeLogin(EMAIL);
});

afterEach(() => {
  backend.expectNoLogsWith(/example\.com|made-up|Dea|Carlo/);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('two taps on "see more" decline the first places once, and the declined ones are gone', async () => {
  const { reply, give } = waitingAnswer();
  backend.answers.decline_places = () => reply;
  await openSaved(openPlan);
  const button = await screen.findByRole('button', { name: 'None of these, see more' });
  await tapTwice(button);
  await give({ body: onlySecond });

  expect(await screen.findByText('10 places declined')).toBeOnTheScreen();
  expect(backend.sentTo('decline_places')).toEqual([{ p_plan_id: openPlan.id, p_place_ids: FIRST_PLACES }]);
  expect(screen.queryByRole('button', { name: FIRST_CARD })).toBeNull();
});

test('undo brings back only what was declined last', async () => {
  backend.answers.decline_places = () => ({ body: onlySecond });
  backend.answers.restore_places = () => ({ body: openPlan });
  await openSaved(openPlan);
  await press('None of these, see more');
  await press('Undo');

  expect(await screen.findByRole('button', { name: FIRST_CARD })).toBeOnTheScreen();
  expect(backend.sentTo('restore_places')).toEqual([{ p_plan_id: openPlan.id, p_place_ids: FIRST_PLACES }]);
  expect(screen.queryByText('Undo')).toBeNull();
});

test('after a lost answer the cards stay, nothing claims it failed, and trying again sends the same places', async () => {
  backend.answers.decline_places = () => 'lost';
  await openSaved(openPlan);
  await press('None of these, see more');
  expect(await screen.findByText(/^We couldn't tell if that worked/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: FIRST_CARD })).toBeOnTheScreen();

  backend.answers.decline_places = () => ({ body: onlySecond });
  await press('None of these, see more');

  expect(await screen.findByText('10 places declined')).toBeOnTheScreen();
  const [lost, again] = backend.sentTo('decline_places').slice(-2);
  expect(again).toEqual(lost);
});

test('when nothing else fits, the last outings stay and there is no more to see', async () => {
  backend.answers.decline_places = () => refuse(400, 'nothing_left');
  await openSaved(openPlan);
  await press('None of these, see more');

  expect(await screen.findByText('No more outings fit. These are the last ones.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: FIRST_CARD })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'None of these, see more' })).toBeDisabled();
});

test('one place of an outing can be declined, and the last one that fits stays', async () => {
  backend.answers.decline_places = () => refuse(400, 'nothing_left');
  await openSaved(openPlan);
  await openCard(FIRST_CARD);
  await press('Decline a place');
  await press('Decline Sample Cafe');

  expect(await screen.findByText('Nothing would be left without Sample Cafe, so it stays.')).toBeOnTheScreen();
  expect(backend.sentTo('decline_places')).toEqual([{ p_plan_id: openPlan.id, p_place_ids: ['sample-cafe'] }]);
});

test('starting again asks first, then brings back every place', async () => {
  backend.answers.restore_places = () => ({ body: { ...openPlan, declined_count: 0 } });
  await openSaved(openPlan);
  await press('Start again from the fairest');
  expect(await screen.findByText('Bring back all 5 declined places?')).toBeOnTheScreen();
  expect(backend.sentTo('restore_places')).toEqual([]);
  await pressLast('Start again from the fairest');

  await waitFor(() => expect(screen.queryByText('5 places declined')).toBeNull());
  expect(backend.sentTo('restore_places')).toEqual([{ p_plan_id: openPlan.id }]);
});

test('two taps make an outing final once, with every stop in order', async () => {
  const { reply, give } = waitingAnswer();
  backend.answers.finalize_plan = () => reply;
  await openSaved(openPlan);
  await openCard(FIRST_CARD);
  const button = await screen.findByRole('button', { name: 'Make this final' });
  await tapTwice(button);
  await give({ body: { ...openPlan, final_outing: first } });

  expect(await screen.findByText('Final')).toBeOnTheScreen();
  expect(backend.sentTo('finalize_plan')).toEqual([{ p_plan_id: openPlan.id, p_place_ids: FIRST_OUTING }]);
});

test('an outing that is no longer suggested shows the current ones instead', async () => {
  backend.answers.finalize_plan = () => refuse(400, 'outing_not_suggested');
  await openSaved(openPlan);
  await openCard(FIRST_CARD);
  backend.answers.get_plan = () => ({ body: onlySecond });
  await press('Make this final');

  expect(await screen.findByText("That outing isn't available any more. Here are the current ones.")).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: FIRST_CARD })).toBeNull();
});

test('undoing a final outing asks only when it could not be picked again', async () => {
  backend.answers.undo_final = () => ({ body: openPlan });
  await openSaved(finalPlan);
  expect(await screen.findByText('Sample Cafe may have closed. Check before you go.')).toBeOnTheScreen();
  expect(screen.getByText("The trip home isn't counted.")).toBeOnTheScreen();
  await press('Undo final');
  expect(await screen.findByText("You can't pick it again, because Sample Cafe may have closed.")).toBeOnTheScreen();
  expect(backend.sentTo('undo_final')).toEqual([]);
  await press('Keep it final');

  backend.answers.undo_final = () => ({ body: { ...finalPlan, final_outing: null, closed_place_ids: [] } });
  await press('Undo final');
  await pressLast('Undo final');
  expect(await screen.findByRole('button', { name: 'None of these, see more' })).toBeOnTheScreen();
  expect(backend.sentTo('undo_final')).toEqual([{ p_plan_id: finalPlan.id }]);
});

test('keeping the plan shows the new day', async () => {
  backend.answers.keep_plan = () => ({ body: { id: openPlan.id, deletes_at: '2027-02-19T17:30:00.123456+00:00' } });
  await openSaved(openPlan);
  await press('Plan options');
  await press('Keep 30 more days');

  expect(await screen.findByText('Kept. It will be deleted on Feb 20.')).toBeOnTheScreen();
});

test('deleting asks first, stays open when it fails, and then goes back', async () => {
  backend.answers.delete_plan = () => 'lost';
  await openSaved(openPlan);
  await press('Plan options');
  await press('Delete this plan');
  expect(backend.sentTo('delete_plan')).toEqual([]);
  await press('Delete plan');
  expect(await screen.findByText("We couldn't tell if that worked")).toBeOnTheScreen();

  backend.answers.delete_plan = () => ({ status: 204 });
  await press('Delete plan');
  await waitFor(() => expect(screen).toHavePathname('/'));
});

test("another person's plan and a deleted one look the same", async () => {
  backend.answers.get_plan = () => refuse(404, 'not_found');
  await openSaved(openPlan);

  expect(await screen.findByText("This plan isn't here any more")).toBeOnTheScreen();
  await press('See saved plans');
  expect(screen).toHavePathname('/plans');
});

test('a plan deleted on another phone goes away at the next change', async () => {
  backend.answers.decline_places = () => refuse(404, 'not_found');
  await openSaved(openPlan);
  await press('None of these, see more');

  expect(await screen.findByText("This plan isn't here any more")).toBeOnTheScreen();
  expect(screen.queryByText('Sample Saturday')).toBeNull();
});

test('when another account logs in, nothing of the plan stays', async () => {
  await openSaved(openPlan);
  await screen.findByText('Sample Saturday');
  backend.answers.get_plan = () => refuse(404, 'not_found');
  backend.answers.verify = () => ({ body: loginOf('ben@example.com') });
  await act(async () => void (await enterCode('ben@example.com', '123456')));

  expect(await screen.findByText("This plan isn't here any more")).toBeOnTheScreen();
  expect(screen.queryByText('Sample Saturday')).toBeNull();
});

test('changing people or stops fills the form with a copy, and saves it under its own title', async () => {
  await openSaved(openPlan);
  await press('Plan options');
  await press('Change people or stops');

  expect(
    await screen.findByText('Form: You Mango, Sample City, Ana Coconut, Ben Guava, Carlo Papaya, Sample City; mall > cafe > games; 1,500'),
  ).toBeOnTheScreen();
  expect(screen).toHavePathname('/group');

  await act(() => router.push('/save'));
  expect(await screen.findByDisplayValue('Sample Saturday (copy)')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Dea')).toBeOnTheScreen();
});

test('an Anything plan opens, names its kinds, and its copy is still for anything', async () => {
  const outings = openPlan.outings.map((outing) => ({ ...outing, stops: outing.stops.slice(0, 1) }));
  await openSaved({ ...openPlan, outings, categories: ['anything'] });
  expect(await screen.findAllByText(/^Mall · /)).toHaveLength(outings.length);
  await press('Plan options');
  await press('Change people or stops');

  expect(await screen.findByText(/; anything; 1,500$/)).toBeOnTheScreen();
});

test('a copy that nobody changed is replaced without asking', async () => {
  await openSaved(openPlan);
  await press('Plan options');
  await press('Change people or stops');
  await act(() => router.back());
  await press('Plan options');
  await press('Change people or stops');

  expect(await screen.findByText(/^Form: You Mango/)).toBeOnTheScreen();
  expect(screen).toHavePathname('/group');
});

test('a copy never replaces an unsaved plan without asking', async () => {
  await keepUnsavedPlan(unsavedPlan);
  await openSaved(openPlan, { form: samplePlan });
  await press('Plan options');
  await press('Change people or stops');
  expect(await screen.findByText("Replace the plan you haven't saved?")).toBeOnTheScreen();
  expect(screen).toHavePathname(`/plan/${openPlan.id}`);
  expect(await readUnsavedPlan()).not.toBeNull();
  await press('Replace it');

  await waitFor(() => expect(screen).toHavePathname('/group'));
  expect(await readUnsavedPlan()).toBeNull();
});

test('a plan that was just saved says until when, and empties the form', async () => {
  await openSaved(openPlan, { form: samplePlan, isJustSaved: true });

  expect(await screen.findByText('Saved. It will be deleted on Jan 27.')).toBeOnTheScreen();
  expect(celebration()).not.toBeNull();
  await act(() => router.back());
  expect(await screen.findByText(/^Form: You undefined; /)).toBeOnTheScreen();
});

test('the faces are glad only until the first change to the plan', async () => {
  backend.answers.decline_places = () => ({ body: onlySecond });
  await openSaved(openPlan, { form: samplePlan, isJustSaved: true });
  await screen.findByText(/^Saved\./);

  await press('None of these, see more');

  await waitFor(() => expect(celebration()).toBeNull());
});

test('a link can never empty the form', async () => {
  await openSaved(openPlan, { form: samplePlan, params: '?saved=1' });

  await screen.findByText('Sample Saturday');
  expect(screen.queryByText(/^Saved\./)).toBeNull();
  expect(celebration()).toBeNull();
  await act(() => router.back());
  expect(await screen.findByText(/^Form: You Mango, Sample City, Ana Coconut/)).toBeOnTheScreen();
});
