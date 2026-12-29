import type { CreatePlanRequest } from '@aha/api';
import { uuid } from 'expo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { ApiResult } from './api';
import { makeQueue, readStoredLogin, secureStorage, UNSAVED_PLAN_KEY } from './client';
import { ORGANIZER_ID, readPrice, type Plan } from './plan';
import { useSession } from './session';
import { isSameEmail } from './sessionContext';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TITLE = 80;
const MAX_NAME = 40;

/** So logging out, which removes the plan, waits for one that is being kept. */
const inTurn = makeQueue();

type DraftPlan = Pick<Plan, 'travellers' | 'stops' | 'priceText' | 'owner'>;
/** What the person typed on the way to saving. Never the login code. `plan` can be what `usePlan` returns. */
export type PlanDraft = {
  title: string;
  organizerName: string;
  email: string;
  plan: DraftPlan;
  /** When the newest login code was sent to `email`. Left out when none was, or when it is used up. */
  codeSentAt?: number;
};
/** `id` becomes the saved plan's id. `savedAt` is when it was last kept on this phone. */
export type UnsavedPlan = PlanDraft & { id: string; savedAt: number };

/** Keeps it through login, also if iOS closes the app. The id changes only when something that will be saved changes. */
export const keepUnsavedPlan = (draft: PlanDraft) => inTurn(() => keep(draft));

async function keep({ title, organizerName, email, codeSentAt, plan }: PlanDraft): Promise<ApiResult<UnsavedPlan>> {
  const { travellers, stops, priceText } = plan;
  try {
    const login = await readStoredLogin();
    const owner = plan.owner ?? login?.email ?? null;
    if (owner && login && !isSameEmail(owner, login.email)) return { ok: false, error: { kind: 'refused', code: 'not_found' } };
    const draft: PlanDraft = { title, organizerName, email, codeSentAt, plan: { travellers, stops, priceText, owner } };
    const old = await readKept();
    const id = old && contentOf(old) === contentOf(draft) ? old.id : uuid.v4();
    return { ok: true, data: await write({ ...draft, id, savedAt: Date.now() }) };
  } catch {
    return { ok: false, error: { kind: 'phone_storage' } };
  }
}

/**
 * Null when there is none. One older than a day is removed. So is one that isn't from the person who is logged in: then
 * its owner is another account, or it has no owner and another email was typed.
 */
export const readUnsavedPlan = () => inTurn(readKept);

async function readKept(): Promise<UnsavedPlan | null> {
  const text = await secureStorage.getItem(UNSAVED_PLAN_KEY);
  if (text === null) return null;
  const unsaved = parse(text);
  // A phone's clock can also move back.
  const isRecent = unsaved && Math.abs(Date.now() - unsaved.savedAt) < ONE_DAY_MS;
  const login = await readStoredLogin();
  if (isRecent && (!login || isSameEmail(unsaved.plan.owner ?? unsaved.email, login.email))) return unsaved;
  await remove();
  return null;
}

const remove = () => secureStorage.removeItem(UNSAVED_PLAN_KEY);
export const removeUnsavedPlan = () => inTurn(remove);

/** For when another plan already has the id. Null when this one is no longer kept, such as after logging out. */
export const renewId = (usedId: string): Promise<UnsavedPlan | null> =>
  inTurn(async () => {
    const unsaved = await readKept();
    return unsaved?.id === usedId ? write({ ...unsaved, id: uuid.v4() }) : null;
  });

/**
 * Removes a plan older than a day whenever the app is opened, and somebody else's on every login, so neither waits for
 * a screen that reads it. Belongs once inside `SessionProvider`.
 */
export function DropUnsavedPlan() {
  const session = useSession();
  const email = session.status === 'signed_in' ? session.email : null;
  useEffect(() => {
    // If the phone's storage fails now, `readUnsavedPlan` still refuses it, and the next time tries again.
    const drop = () => void readUnsavedPlan().catch(() => {});
    drop();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') drop();
    });
    return () => listener.remove();
  }, [email]);
  return null;
}

export function toPlanRequest({ id, title, organizerName, plan }: Omit<UnsavedPlan, 'savedAt' | 'email'>): CreatePlanRequest {
  const { travellers, stops, priceText } = plan;
  return {
    p_id: id,
    p_title: cleanText(title),
    p_names: namesToSave(organizerName, plan).map(({ name }) => name),
    p_area_ids: travellers.flatMap(({ area }) => area?.id ?? []),
    p_categories: stops,
    p_budget_pesos: readPrice(priceText).pesos,
  };
}

export type SaveProblem =
  | { field: 'title'; problem: 'missing' | 'too_long' }
  /** The organizer's own name has `ORGANIZER_ID`. For `repeated`, it is the later of the two people. */
  | { field: 'name'; travellerId: string; problem: 'missing' | 'too_long' | 'repeated' };

/** The first thing to fix before saving, or null. The backend checks the same. */
export function findSaveProblem({ title, organizerName, plan }: Pick<PlanDraft, 'title' | 'organizerName' | 'plan'>): SaveProblem | null {
  const titleLength = countCharacters(cleanText(title));
  if (titleLength === 0) return { field: 'title', problem: 'missing' };
  if (titleLength > MAX_TITLE) return { field: 'title', problem: 'too_long' };

  const seen = new Set<string>();
  for (const { travellerId, name } of namesToSave(organizerName, plan)) {
    const length = countCharacters(name);
    const key = nameKey(name);
    if (length === 0) return { field: 'name', travellerId, problem: 'missing' };
    if (length > MAX_NAME) return { field: 'name', travellerId, problem: 'too_long' };
    if (seen.has(key)) return { field: 'name', travellerId, problem: 'repeated' };
    seen.add(key);
  }
  return null;
}

const namesToSave = (organizerName: string, { travellers }: DraftPlan) =>
  travellers.map(({ id, name }) => ({ travellerId: id, name: cleanText(id === ORGANIZER_ID ? organizerName : name) }));

/** The database counts an emoji as one character too. */
const countCharacters = (text: string) => [...text].length;

/** Two names with the same key look the same. The same rule as `private.name_key`. */
const nameKey = (name: string) => name.replace(/[\u200D\uFE0F]/g, '').normalize('NFKC').toLowerCase();

/** For showing everyone who has a repeated name. */
export const isSameName = (a: string, b: string) => nameKey(cleanText(a)) === nameKey(cleanText(b));

const ODD_SPACES = /[\t-\r\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/g;
/** The same characters as `private.is_readable`: first the emoji that keep their invisible parts, then what can't be seen. */
const EMOJI_OR_INVISIBLE =
  /([0-9#*]\uFE0F\u20E3|[\u00A9\u00AE\u203C\u2049\u2122\u2139\u2190-\u27BF\u2900-\u2BFF\u3030\u303D\u3297\u3299\u{1F000}-\u{1FAFF}](?:\uFE0F?\u200D(?=[\u2190-\u27BF\u2900-\u2BFF\u{1F000}-\u{1FAFF}])|\uFE0F))|[\0-\x1F\x7F-\xA0\xAD\u034F\u061C\u115F\u1160\u1680\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFC\u{1BCA0}-\u{1BCA3}\u{1D173}-\u{1D17A}\u{13430}-\u{1343F}\u{E0000}-\u{E0FFF}\p{Cs}]/gu;

/** Pasted text without what nobody can see. Line breaks and odd spaces become a normal space, and emoji stay whole. */
export function cleanText(text: string): string {
  return text.replace(ODD_SPACES, ' ').replace(EMOJI_OR_INVISIBLE, '$1').trim();
}

/** Two drafts with the same text here are the same plan. */
export const contentOf = (draft: PlanDraft) => JSON.stringify(toPlanRequest({ ...draft, id: '' }));

/** Whether the form holds this plan. Its title and the organizer's name are typed later. */
export const isInForm = ({ plan }: UnsavedPlan, form: DraftPlan) =>
  contentOf({ title: '', organizerName: '', email: '', plan }) === contentOf({ title: '', organizerName: '', email: '', plan: form });

async function write(unsaved: UnsavedPlan): Promise<UnsavedPlan> {
  await secureStorage.setItem(UNSAVED_PLAN_KEY, JSON.stringify(unsaved));
  return unsaved;
}

/** Null for damage, or for what another version of the app kept in another shape. */
function parse(text: string): UnsavedPlan | null {
  try {
    const saved = JSON.parse(text) as UnsavedPlan;
    const { id, savedAt, title, organizerName, email, codeSentAt, plan } = saved;
    const isWhole =
      [id, title, organizerName, email].every((value) => typeof value === 'string') &&
      typeof savedAt === 'number' &&
      ['number', 'undefined'].includes(typeof codeSentAt) &&
      (plan.owner === null || typeof plan.owner === 'string') &&
      plan.travellers.every(({ id: travellerId, name, area }) =>
        [travellerId, name, area ? area.id : ''].every((value) => typeof value === 'string'),
      );
    return isWhole ? saved : null;
  } catch {
    return null;
  }
}
