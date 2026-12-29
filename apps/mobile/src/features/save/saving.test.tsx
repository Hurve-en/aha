import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { renderRouter, testRouter } from 'expo-router/testing-library';
import { ScrollView } from 'react-native';

import SaveLayout from '../../app/(save)/_layout';
import CodeRoute from '../../app/(save)/code';
import FinishSavingRoute from '../../app/(save)/finish-saving';
import LoginRoute from '../../app/(save)/login';
import SaveRoute from '../../app/(save)/save';
import { Text } from '../../components';
import { openPlan, planSummaries, samplePlan } from '../../fixtures';
import { loginOf, refuse, startBackend, storeLogin } from '../../fixtures/backend';
import { PlanProvider, usePlan, type PlanState } from '../../plan';
import { SessionProvider } from '../../session';
import { DropUnsavedPlan, keepUnsavedPlan, readUnsavedPlan } from '../../unsavedPlan';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockItems.delete(key),
}));

const EMAIL = 'ana@example.com';
const madePlan: PlanState = { ...samplePlan, stops: ['mall', 'cafe', 'games'] };
const kept = { title: 'Sample trip', organizerName: 'Dea', email: EMAIL, plan: { ...madePlan, stops: madePlan.stops ?? [], priceText: '', owner: null } };

let backend: Awaited<ReturnType<typeof startBackend>>;

function PeopleCount() {
  return <Text>{usePlan().travellers.length} in the form</Text>;
}
const SavedPlan = () => <Text>Saved plan {useLocalSearchParams().id}</Text>;

async function openApp(initialUrl: string, plan = madePlan) {
  await renderRouter(
    {
      _layout: () => (
        <SessionProvider>
          <DropUnsavedPlan />
          <PlanProvider initialPlan={plan}>
            <Stack />
          </PlanProvider>
        </SessionProvider>
      ),
      index: PeopleCount,
      results: () => <Text>Results screen</Text>,
      plans: () => <Text>Saved plans screen</Text>,
      'plan/[id]': SavedPlan,
      '(save)/_layout': SaveLayout,
      '(save)/save': SaveRoute,
      '(save)/login': LoginRoute,
      '(save)/code': CodeRoute,
      '(save)/finish-saving': FinishSavingRoute,
    },
    { initialUrl: '/' },
  );
  await act(() => router.push('/results'));
  await act(() => router.push(initialUrl as Href));
}

const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name }));
const field = (label: string) => screen.findByLabelText(label);
const type = async (label: string, text: string) => fireEvent.changeText(await field(label), text);
const goToCode = async (email = EMAIL) => {
  await type('Your name', 'Dea');
  await press('Continue');
  await type('Email', email);
  await press('Send code');
  await field('8-digit code');
};
const passSeconds = (seconds: number) => act(async () => jest.advanceTimersByTimeAsync(seconds * 1000));
let testsStarted = 0;

beforeEach(async () => {
  // `savePlan` gives the same plan the same answer for 5 seconds, also in the next test. The router's fake clock starts here.
  testsStarted += 1;
  const start = Date.now() + testsStarted * 60_000;
  jest.spyOn(Date, 'now').mockImplementation(() => start);
  mockItems.clear();
  backend = await startBackend({
    otp: () => ({ body: {} }),
    verify: ({ body }) => ({ body: loginOf(String(body.email)) }),
    list_plans: () => ({ body: [] }),
    create_plan: ({ body }) => ({ body: { ...openPlan, id: body.p_id } }),
  });
});

afterEach(() => {
  backend.expectNoLogsWith(/example\.com|made-up|01234567|Dea|Carlo/);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('after a pasted code that starts with 0, the plan saves by itself, once, and opens', async () => {
  await openApp('/save');
  await goToCode();
  expect(await readUnsavedPlan()).toMatchObject({ title: 'Mall, then cafe, then games', email: EMAIL });
  const id = (await readUnsavedPlan())?.id;

  await type('8-digit code', ' 0123 4567');

  expect(await screen.findByText(`Saved plan ${id}`)).toBeOnTheScreen();
  expect(backend.sentTo('verify')).toMatchObject([{ email: EMAIL, token: '01234567' }]);
  expect(backend.sentTo('create_plan')).toMatchObject([{ p_id: id, p_names: ['Dea', 'Ana', 'Ben', 'Carlo'] }]);
  expect(await readUnsavedPlan()).toBeNull();
  expect([...mockItems.values()].join()).not.toContain('01234567');

  await testRouter.back('/');
});

test('an email is checked only after the tap, and a corrected one gets the plan', async () => {
  await openApp('/save');
  await type('Your name', 'Dea');
  await press('Continue');
  await type('Email', 'ana@example');
  expect(screen.queryByText(/It should look like/)).toBeNull();
  await press('Send code');
  expect(screen.getByText('Check the address. It should look like name@example.com.')).toBeOnTheScreen();
  expect(backend.sentTo('otp')).toEqual([]);

  await type('Email', 'anna@example.com');
  await press('Send code');
  await press('Change the email');
  await type('Email', EMAIL);
  await press('Send code');
  await field('8-digit code');

  expect(await readUnsavedPlan()).toMatchObject({ email: EMAIL });
  expect(backend.sentTo('otp')).toMatchObject([{ email: 'anna@example.com' }, { email: EMAIL }]);
});

test('going back to the same email within a minute keeps the code that was sent', async () => {
  await openApp('/save');
  await goToCode();
  await press('Change the email');
  await press('Send code');

  expect(await field('8-digit code')).toBeOnTheScreen();
  expect(backend.sentTo('otp')).toHaveLength(1);
});

test('a code that was sent just before the app closed counts as sent', async () => {
  backend.answers.otp = () => ({
    status: 429,
    body: { code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 43 seconds.' },
  });
  await openApp('/save');
  await goToCode();

  expect(screen.getByText(/^New code in 0:4[23]$/)).toBeOnTheScreen();
});

test('a wrong code empties the field, and a new one can be sent after a minute', async () => {
  backend.answers.verify = () => refuse(403, 'otp_expired');
  await openApp('/save');
  await goToCode();

  await type('8-digit code', '11111111');

  expect(await screen.findByText('That code is wrong or has expired. Only the newest code works.')).toBeOnTheScreen();
  expect(await field('8-digit code')).toHaveDisplayValue('');
  expect(screen.queryByRole('button', { name: 'Send a new code' })).toBeNull();

  await passSeconds(60);
  await press('Send a new code');
  await waitFor(() => expect(backend.sentTo('otp')).toHaveLength(2));
  expect(await screen.findByText(/New code in/)).toBeOnTheScreen();
});

test('too many tries turn the field off for 5 minutes', async () => {
  backend.answers.verify = () => refuse(429, 'over_request_rate_limit');
  await openApp('/save');
  await goToCode();
  await type('8-digit code', '11111111');

  expect(await screen.findByText('Too many tries')).toBeOnTheScreen();
  expect(await field('8-digit code')).toBeDisabled();

  await passSeconds(300);
  expect(await field('8-digit code')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Send a new code' })).toBeOnTheScreen();
});

test('offline, the code stays in the field to try again', async () => {
  backend.answers.verify = () => 'offline';
  await openApp('/save');
  await goToCode();
  await type('8-digit code', '01234567');

  expect(await screen.findByText("You're offline")).toBeOnTheScreen();
  backend.answers.verify = () => ({ body: loginOf(EMAIL) });
  await press('Try again');

  expect(await screen.findByText(/^Saved plan/)).toBeOnTheScreen();
});

test('when saving fails after the login, the form tries again with the same plan', async () => {
  backend.answers.create_plan = () => 'lost';
  await openApp('/save');
  await goToCode();
  await type('8-digit code', '01234567');

  expect(await screen.findByText("Your plan isn't saved yet")).toBeOnTheScreen();
  expect(screen.getByText(`Saving as ${EMAIL}`)).toBeOnTheScreen();
  expect(await field('Your name')).toHaveDisplayValue('Dea');

  backend.answers.create_plan = ({ body }) => ({ body: { ...openPlan, id: body.p_id } });
  await press('Try again');

  expect(await screen.findByText(/^Saved plan/)).toBeOnTheScreen();
  const ids = backend.sentTo('create_plan').map(({ p_id }) => p_id);
  expect(ids).toEqual([ids[0], ids[0]]);
});

test('logged in, two quick taps save once and open the plan once', async () => {
  await storeLogin(EMAIL);
  backend.answers.list_plans = () => ({ body: planSummaries });
  backend.answers.get_plan = ({ body }) => ({ body: { ...openPlan, id: body.p_plan_id, names: ['Dea', 'Ana', 'Ben', 'Carlo'] } });
  await openApp('/save');
  await waitFor(() => expect(screen.getByLabelText('Your name')).toHaveDisplayValue('Dea'));

  const save = screen.getByRole('button', { name: 'Save plan' });
  await act(async () => {
    fireEvent.press(save);
    fireEvent.press(save);
  });

  expect(await screen.findByText(/^Saved plan/)).toBeOnTheScreen();
  expect(backend.sentTo('create_plan')).toHaveLength(1);
  await testRouter.back('/');
});

test('somebody who goes back while it saves is not moved again', async () => {
  await storeLogin(EMAIL);
  let answer = () => {};
  backend.answers.create_plan = ({ body }) =>
    new Promise((resolve) => {
      answer = () => resolve({ body: { ...openPlan, id: body.p_id } });
    });
  await openApp('/save');
  await type('Your name', 'Dea');
  await press('Save plan');
  await waitFor(() => expect(backend.sentTo('create_plan')).toHaveLength(1));

  await testRouter.back('/results');
  await act(async () => answer());

  expect(screen).toHavePathname('/results');
});

test('only friends with the same name get a field, until every name is different', async () => {
  const [you, ana, ben, carlo] = samplePlan.travellers;
  if (!you || !ana || !ben || !carlo) throw new Error('The sample plan needs 4 people');
  await openApp('/save', { ...madePlan, travellers: [you, { ...ana, name: ' ben' }, ben, carlo] });
  await type('Your name', 'Dea');
  await press('Continue');

  expect(await screen.findByText('Two friends are called ben')).toBeOnTheScreen();
  // Also true for three people, where two of them must change.
  expect(screen.getByText('Each needs a different name, such as ben R.')).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Carlo, from/)).toBeNull();
  await type('ben, from Coconut', 'Bea');
  await press('Continue');

  await field('Email');
  expect((await readUnsavedPlan())?.plan.travellers.map(({ name }) => name)).toEqual(['You', 'Bea', 'Ben', 'Carlo']);
});

test('every message at the top is scrolled into view, also when the same one comes back', async () => {
  const scrollTo = jest.mocked(ScrollView.prototype.scrollTo);
  const toTop = () => scrollTo.mock.calls.filter((args: unknown[]) => JSON.stringify(args) === '[{"y":0,"animated":false}]').length;
  const [you, ana, ben] = samplePlan.travellers;
  if (!you || !ana || !ben) throw new Error('The sample plan needs 3 people');
  scrollTo.mockClear();
  await storeLogin(EMAIL);
  await openApp('/save', { ...madePlan, travellers: [you, { ...ana, name: 'Ben' }, ben] });
  await type('Your name', 'Dea');
  expect(toTop()).toBe(0);

  await press('Save plan');
  await screen.findByText('Two friends are called Ben');
  expect(toTop()).toBe(1);
  // A field that opens the keyboard would scroll the message away again.
  expect(screen.getByLabelText('Ben, from Coconut').props.autoFocus).toBeFalsy();
  await press('Save plan');
  expect(toTop()).toBe(2);

  await type('Ben, from Coconut', 'Bea');
  backend.answers.create_plan = () => 'lost';
  await press('Save plan');
  await screen.findByText("Your plan isn't saved yet");
  expect(toTop()).toBe(3);
});

test.each([
  ['right after the code was sent, the code screen', 60_000, '8-digit code'],
  ['when the code no longer works, the form', 11 * 60_000, 'Your name'],
])('finishing after iOS closed the app opens, %s', async (_case, ago, label) => {
  await keepUnsavedPlan({ ...kept, codeSentAt: Date.now() - ago });
  await openApp('/finish-saving', { travellers: [{ id: 'you', name: 'You', area: null }] });

  expect(await field(label)).toBeOnTheScreen();
  if (label !== '8-digit code') return expect(await field(label)).toHaveDisplayValue('Dea');
  await type(label, '01234567');
  expect(await screen.findByText(/^Saved plan/)).toBeOnTheScreen();
  expect(backend.sentTo('create_plan')).toMatchObject([{ p_title: 'Sample trip', p_names: ['Dea', 'Ana', 'Ben', 'Carlo'] }]);
});

test('a link to finish saving never replaces another plan without asking', async () => {
  await keepUnsavedPlan(kept);
  await openApp('/finish-saving', { ...madePlan, travellers: madePlan.travellers.slice(0, 2) });
  expect(await screen.findByText("Replace the plan you're making?")).toBeOnTheScreen();
  await press('Keep it');
  expect(await screen.findByText('2 in the form')).toBeOnTheScreen();

  await act(() => router.push('/finish-saving'));
  await press('Replace it');
  expect(await field('Plan title')).toHaveDisplayValue('Sample trip');
});

test('somebody else who logs in never sees or saves the plan of the account before', async () => {
  await keepUnsavedPlan({ ...kept, codeSentAt: Date.now(), plan: { ...kept.plan, owner: 'gia@example.com' } });
  await openApp('/finish-saving');
  await type('8-digit code', '01234567');

  expect(await screen.findByText('1 in the form')).toBeOnTheScreen();
  expect(screen).toHavePathname('/');
  expect(backend.sentTo('create_plan')).toEqual([]);
  expect(await readUnsavedPlan()).toBeNull();
});

test.each([
  ['/login', '/results'],
  ['/login?next=plans', '/plans'],
])('%s only logs in, and then shows %s', async (url, path) => {
  await openApp(url);
  await type('Email', 'anna@example.com');
  await press('Send code');
  await press('Change the email');
  await type('Email', EMAIL);
  await press('Send code');
  await type('8-digit code', '01234567');

  await waitFor(() => expect(screen).toHavePathname(path));
  expect(backend.sentTo('create_plan')).toEqual([]);
});

test("the keyboard's send key uses the field's own text, also when the screen is behind", async () => {
  await openApp('/login');
  await type('Email', 'ana@example.co');

  await fireEvent(await field('Email'), 'submitEditing', { nativeEvent: { text: EMAIL } });

  await field('8-digit code');
  expect(backend.sentTo('otp')).toEqual([expect.objectContaining({ email: EMAIL })]);
});
