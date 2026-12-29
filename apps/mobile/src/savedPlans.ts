import type {
  CreatePlanRequest,
  PlanRequest,
  PlanSummary,
  PlanView,
  RestorePlacesRequest,
  SetAttendanceRequest,
  ShareLink,
  ShareLinkRequest,
} from '@aha/api';

import { fitGroup, send, type ApiResult } from './api';
import { forgetLogin, getClient } from './client';
import { usePlan } from './plan';
import { contentOf, keepUnsavedPlan, readUnsavedPlan, removeUnsavedPlan, renewId, toPlanRequest, type PlanDraft } from './unsavedPlan';

// Every call here needs a login. When it is refused, the app logs out by itself and answers `signed_out`.

/** The last changed first. */
export function listPlans(): Promise<ApiResult<PlanSummary[]>> {
  return call('list_plans', {}, Array.isArray);
}

export function getPlan(planId: string): Promise<ApiResult<PlanView>> {
  return changePlan('get_plan', { p_plan_id: planId });
}

/** "See more": send the first place of every shown outing. */
export function declinePlaces(planId: string, placeIds: string[]): Promise<ApiResult<PlanView>> {
  return changePlan('decline_places', { p_plan_id: planId, p_place_ids: placeIds });
}

/** Undoes one decline. An empty list changes nothing. */
export function restorePlaces(planId: string, placeIds: string[]): Promise<ApiResult<PlanView>> {
  return changePlan('restore_places', { p_plan_id: planId, p_place_ids: placeIds });
}

/** "Start again from the fairest": every declined place comes back. */
export function restoreAllPlaces(planId: string): Promise<ApiResult<PlanView>> {
  return changePlan('restore_places', { p_plan_id: planId });
}

/** Send every stop of one shown outing, in order. */
export function finalizePlan(planId: string, placeIds: string[]): Promise<ApiResult<PlanView>> {
  return changePlan('finalize_plan', { p_plan_id: planId, p_place_ids: placeIds });
}

export function undoFinal(planId: string): Promise<ApiResult<PlanView>> {
  return changePlan('undo_final', { p_plan_id: planId });
}

/** 30 more days from now. */
export function keepPlan(planId: string): Promise<ApiResult<PlanSummary>> {
  return call('keep_plan', { p_plan_id: planId } satisfies PlanRequest, (data) => (data as PlanSummary | null)?.id === planId);
}

/** Also fine when the plan was already gone. */
export function deletePlan(planId: string): Promise<ApiResult<null>> {
  return call('delete_plan', { p_plan_id: planId } satisfies PlanRequest, isNothing);
}

/** Without a change, the same link again. A plan that isn't shared yet needs a start time. */
export function createShareLink(planId: string, change: Omit<ShareLinkRequest, 'p_plan_id'> = {}): Promise<ApiResult<ShareLink>> {
  return call('create_share_link', { p_plan_id: planId, ...change } satisfies ShareLinkRequest, isShareLink);
}

/** For a friend, in both directions. The places are worked out again for the people who can come. */
export function setAttendance(planId: string, friendId: string, cannotCome: boolean): Promise<ApiResult<PlanView>> {
  return changePlan('set_attendance', { p_plan_id: planId, p_friend_id: friendId, p_cannot_come: cannotCome });
}

/** Longer than the screen needs to close after saving, and shorter than making the same plan again on purpose. */
const SAME_TAP_MS = 5_000;

type Save = { key: string; answer: Promise<ApiResult<PlanView>>; savedAt?: number };
let lastSave: Save | undefined;

/**
 * Keeps the plan on the phone, then saves it. Trying again after any failure can't make a second plan.
 * Another tap for the same account and plan gets the same answer, while it is saving and for 5 seconds after.
 */
export function savePlan(draft: PlanDraft): Promise<ApiResult<PlanView>> {
  const key = JSON.stringify([draft.plan.owner, contentOf(draft)]);
  if (lastSave?.key === key && (!lastSave.savedAt || Date.now() - lastSave.savedAt < SAME_TAP_MS)) return lastSave.answer;

  const current: Save = {
    key,
    answer: save(draft)
      .then((result) => {
        if (result.ok) current.savedAt = Date.now();
        return result;
      })
      .finally(() => {
        if (lastSave === current && !current.savedAt) lastSave = undefined;
      }),
  };
  lastSave = current;
  return current.answer;
}

async function save(draft: PlanDraft): Promise<ApiResult<PlanView>> {
  const kept = await keepUnsavedPlan(draft);
  if (!kept.ok) return kept;
  const { owner } = kept.data.plan;
  const result = await createPlan(toPlanRequest(kept.data), owner);
  if (result.ok) await forgetSaved(result.data.id);
  if (result.ok || result.error.kind !== 'refused' || result.error.code !== 'id_already_used') return result;

  const renewed = await renewId(kept.data.id).catch(() => null);
  if (!renewed) return result;
  const second = await createPlan(toPlanRequest(renewed), owner);
  if (second.ok) await forgetSaved(second.data.id);
  return second;
}

const createPlan = (request: CreatePlanRequest, account: string | null): Promise<ApiResult<PlanView>> =>
  call('create_plan', request, isPlan(request.p_id), account);

/** If this fails, nothing is lost: saving again gives the same plan, and what is left goes after a day. */
async function forgetSaved(planId: string) {
  try {
    if ((await readUnsavedPlan())?.id === planId) await removeUnsavedPlan();
  } catch {}
}

/** What the person chooses. It clears the form and the unsaved plan too, because someone else may use the phone next. */
export function useAccountActions() {
  const { startOver } = usePlan();

  async function logOut(): Promise<ApiResult<null>> {
    try {
      await removeUnsavedPlan();
      await forgetLogin();
    } catch {
      return { ok: false, error: { kind: 'phone_storage' } };
    }
    startOver();
    return { ok: true, data: null };
  }

  /** Deletes the account with all its plans. */
  async function deleteAccount(): Promise<ApiResult<null>> {
    const deleted = await call<null>('delete_account', {}, isNothing);
    return deleted.ok ? logOut() : deleted;
  }

  return { logOut, deleteAccount };
}

function call<T>(name: string, request: object, isValid: (data: unknown) => boolean, account?: string | null): Promise<ApiResult<T>> {
  const client = getClient();
  return send(() => client.rpc(name, request), { isValid, account });
}

const changePlan = (name: string, request: RestorePlacesRequest | SetAttendanceRequest): Promise<ApiResult<PlanView>> =>
  call(name, request, isPlan(request.p_plan_id));

const isNothing = (data: unknown) => data === null;

/** The token goes into an address, so nothing else may be in it. */
const isShareLink = (data: unknown) => {
  const { token = '', starts_at: startsAt, deletes_at: deletesAt } = (data ?? {}) as Partial<ShareLink>;
  return /^[\w-]{32}$/.test(token) && Boolean(startsAt && deletesAt);
};

const isPlan = (planId: string) => (data: unknown) => {
  const { id, names, friends, origins, categories, outings, final_outing: final, closed_place_ids: closed } = (data ?? {}) as Partial<PlanView>;
  return (
    id === planId &&
    Array.isArray(names) &&
    Array.isArray(friends) &&
    Array.isArray(categories) &&
    Array.isArray(closed) &&
    origins?.length === names.length &&
    fitGroup(outings, names.length, categories) &&
    fitGroup(final ? [final] : [], names.length, categories)
  );
};
