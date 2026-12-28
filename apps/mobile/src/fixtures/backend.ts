import { expect, jest } from '@jest/globals';

import { forgetLogin, secureStorage } from '../client';

/** A made-up backend behind the real login and saving code. The test file itself has to mock `expo-secure-store`. */
export type Sent = { name: string; body: Record<string, unknown> };
export type Reply = { status?: number; body?: unknown } | 'offline' | 'lost';
type Answers = Record<string, (sent: Sent) => Reply | Promise<Reply>>;

export const refuse = (status: number, code: string) => ({ status, body: { code, message: '' } });

export const loginOf = (email: string) => ({
  access_token: `made-up-access-${email}`,
  refresh_token: `made-up-refresh-${email}`,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: `made-up-${email}`, email },
});

export const storeLogin = (email: string) => secureStorage.setItem('aha-login', JSON.stringify(loginOf(email)));

const nameOf = (url: unknown) => (String(url).split('?')[0] ?? '').split('/').pop() ?? '';

/** Answers each request by the last part of its address, such as "otp" or "create_plan". Anything else gets nothing back. */
export async function startBackend(answers: Answers) {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://backend.test';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test-key';
  const sent: Sent[] = [];
  const logs = (['log', 'info', 'warn', 'error'] as const).map((name) => jest.spyOn(console, name).mockImplementation(() => {}));
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const request = { name: nameOf(url), body: JSON.parse(String(init?.body ?? '{}')) as Sent['body'] };
    sent.push(request);
    const reply = (await answers[request.name]?.(request)) ?? { status: 204 };
    if (reply === 'offline') throw new Error('The Internet connection appears to be offline.');
    if (reply === 'lost') throw new Error('The network connection was lost.');
    const { status = 200, body } = reply;
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'X-Supabase-Api-Version': '2024-01-01' } });
  });
  await forgetLogin();
  sent.length = 0;
  return {
    answers,
    sentTo: (name: string) => sent.filter((request) => request.name === name).map(({ body }) => body),
    expectNoLogsWith: (secrets: RegExp) => {
      const logged = logs.flatMap(({ mock }) => mock.calls).map((call) => call.map(String).join(' ')).join('\n');
      expect(logged).not.toMatch(secrets);
    },
  };
}
