import { createContext } from 'react';

/** `loading` lasts only until the phone's storage is read, never for the network. */
export type Session = { status: 'loading' } | { status: 'signed_out' } | { status: 'signed_in'; email: string };

/** Exported for tests, previews and other hooks. Screens use `useSession`. */
export const SessionContext = createContext<Session | null>(null);

export const isSameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
