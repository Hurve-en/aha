import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { failureText, type ConnectionFailure } from './api';
import { getClient, readStoredLogin, TIMED_OUT } from './client';

/** `loading` lasts only until the phone's storage is read, never for the network. */
export type Session = { status: 'loading' } | { status: 'signed_out' } | { status: 'signed_in'; email: string };

export type LoginFailure =
  | ConnectionFailure
  | { kind: 'invalid_email' | 'wrong_code' | 'too_many_tries' }
  /** A code was sent less than 60 seconds ago. */
  | { kind: 'code_just_sent'; waitSeconds: number };

export type LoginResult = { ok: true } | { ok: false; error: LoginFailure };

/** Exported for tests and previews only. Screens use `useSession`. */
export const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'loading' });

  useEffect(() => {
    const { auth } = getClient();
    let isCurrent = true;
    const { data } = auth.onAuthStateChange((event, login) => {
      // The first event says "no login" when an old one can't be renewed offline. The phone's storage knows better.
      if (event !== 'INITIAL_SESSION') setSession(toSession(login?.user.email));
    });
    readStoredLogin()
      .catch(() => null)
      .then((stored) => {
        if (isCurrent) setSession((now) => (now.status === 'loading' ? toSession(stored?.email) : now));
      });
    return () => {
      isCurrent = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const { auth } = getClient();
    const renewWhileOpen = (state: string | null | undefined) => void (state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh());
    renewWhileOpen(AppState.currentState);
    const listener = AppState.addEventListener('change', renewWhileOpen);
    return () => {
      listener.remove();
      void auth.stopAutoRefresh();
    };
  }, []);

  return <SessionContext value={session}>{children}</SessionContext>;
}

const toSession = (email: string | undefined): Session => (email ? { status: 'signed_in', email } : { status: 'signed_out' });

export const isSameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider above it.');
  return session;
}

/** Emails a 6-digit code. The answer is the same whether or not the email has an account. */
export function requestCode(email: string): Promise<LoginResult> {
  return attempt(() => getClient().auth.signInWithOtp({ email: email.trim() }));
}

/** Logs in. Spaces in a pasted code are fine. `useSession` changes by itself. */
export async function enterCode(email: string, code: string): Promise<LoginResult> {
  const token = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(token)) return { ok: false, error: { kind: 'wrong_code' } };
  return attempt(() => getClient().auth.verifyOtp({ email: email.trim(), token, type: 'email' }));
}

/** The library returns the errors of requests, and throws those of the phone's storage. */
async function attempt(request: () => Promise<{ error: unknown }>): Promise<LoginResult> {
  try {
    const { error } = await request();
    return error ? { ok: false, error: toFailure(error) } : { ok: true };
  } catch {
    return { ok: false, error: { kind: 'phone_storage' } };
  }
}

function toFailure(error: unknown): LoginFailure {
  if (isAuthRetryableFetchError(error) && error.status === 0) {
    if (error.message === TIMED_OUT) return { kind: 'timeout' };
    // iOS explains why only in this message, in the phone's language.
    return { kind: /appears to be offline/i.test(error.message) ? 'offline' : 'unreachable' };
  }
  if (!isAuthApiError(error)) return { kind: 'server' };
  if (error.code === 'otp_expired') return { kind: 'wrong_code' };
  if (error.code === 'validation_failed' || error.code === 'email_address_invalid') return { kind: 'invalid_email' };
  if (error.status !== 429) return { kind: 'server' };
  // The same code also means that the whole project sent too many emails. Only the 60 second wait names the seconds.
  const seconds = /after (\d+) second/.exec(error.message)?.[1];
  return error.code === 'over_email_send_rate_limit' && seconds
    ? { kind: 'code_just_sent', waitSeconds: Number(seconds) }
    : { kind: 'too_many_tries' };
}

/** Text to show for a failure. `whatFailed` is the title when nothing more exact is known. */
export function loginFailureText(failure: LoginFailure, whatFailed: string): { title: string; body: string } {
  switch (failure.kind) {
    case 'invalid_email':
      return { title: "That email doesn't look right", body: 'Check it, then try again.' };
    case 'wrong_code':
      return { title: 'That code is wrong or has expired', body: 'Try again, or ask for a new code. Only the newest one works.' };
    case 'code_just_sent':
      return {
        title: 'We just sent you a code',
        body: `You can ask for a new one in ${failure.waitSeconds} ${failure.waitSeconds === 1 ? 'second' : 'seconds'}.`,
      };
    case 'too_many_tries':
      return { title: 'Too many tries', body: 'Wait a few minutes, then try again.' };
    default:
      return failureText(failure, whatFailed);
  }
}
