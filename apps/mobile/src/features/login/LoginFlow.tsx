import { createContext, use, useState, type ReactNode } from 'react';

import type { ApiFailure, ApiResult } from '../../api';
import { usePlan } from '../../plan';
import { requestCode, type LoginFailure } from '../../session';
import { isSameEmail } from '../../sessionContext';
import { keepUnsavedPlan, type PlanDraft, type UnsavedPlan } from '../../unsavedPlan';
import { CODE_WAIT_SECONDS, secondsUntilNewCode } from './codeTimes';

type Draft = Pick<PlanDraft, 'title' | 'organizerName'>;
type SentCode = { email: string; sentAt: number };

type LoginFlow = {
  /** What is saved right after the login. Null when somebody only logs in. */
  draft: Draft | null;
  email: string;
  code: SentCode | null;
  saveError: ApiFailure | null;
  setSaveError: (error: ApiFailure | null) => void;
  /** Keeps the plan on the phone, for saving it after the login. */
  startSaving: (draft: Draft) => Promise<ApiResult<UnsavedPlan>>;
  /** Goes on with a plan that was kept earlier. */
  resume: (unsaved: UnsavedPlan) => void;
  /** Null when a code is on its way to this email. */
  sendCode: (email: string) => Promise<LoginFailure | null>;
  /** The code worked, but the plan isn't saved. */
  savingFailed: (error: ApiFailure) => void;
};

const LoginFlowContext = createContext<LoginFlow | null>(null);

/** What the save form, email and code screens share. It is gone when they close. The code itself is never in here. */
export function LoginFlowProvider({ children }: { children: ReactNode }) {
  const plan = usePlan();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState<SentCode | null>(null);
  const [saveError, setSaveError] = useState<ApiFailure | null>(null);

  async function startSaving(started: Draft) {
    const kept = await keepUnsavedPlan({ ...started, email, codeSentAt: code?.sentAt, plan });
    if (kept.ok) setDraft(started);
    return kept;
  }

  function resume(unsaved: UnsavedPlan) {
    plan.open(unsaved.plan);
    setDraft({ title: unsaved.title, organizerName: unsaved.organizerName });
    setEmail(unsaved.email);
    setCode(unsaved.codeSentAt === undefined ? null : { email: unsaved.email, sentAt: unsaved.codeSentAt });
  }

  async function sendCode(typed: string): Promise<LoginFailure | null> {
    const address = typed.trim();
    setEmail(address);
    if (code && isSameEmail(code.email, address) && secondsUntilNewCode(code.sentAt, Date.now()) > 0) return null;

    // Before sending, so the plan goes with this email and not with one that was typed wrong.
    if (draft && !(await keepUnsavedPlan({ ...draft, email: address, plan })).ok) return { kind: 'phone_storage' };
    const result = await requestCode(address);
    let secondsAgo = 0;
    if (!result.ok) {
      if (result.error.kind !== 'code_just_sent') return result.error;
      // That code still works, so this is as good as sending one.
      secondsAgo = CODE_WAIT_SECONDS - result.error.waitSeconds;
    }
    const sentAt = Date.now() - secondsAgo * 1000;
    setCode({ email: address, sentAt });
    // The plan is already kept. If this fails, "Finish saving" only opens the form instead of the code screen.
    if (draft) await keepUnsavedPlan({ ...draft, email: address, codeSentAt: sentAt, plan });
    return null;
  }

  function savingFailed(error: ApiFailure) {
    setSaveError(error);
    setCode({ email, sentAt: 0 });
  }

  return (
    <LoginFlowContext value={{ draft, email, code, saveError, setSaveError, startSaving, resume, sendCode, savingFailed }}>
      {children}
    </LoginFlowContext>
  );
}

export function useLoginFlow(): LoginFlow {
  const flow = use(LoginFlowContext);
  if (!flow) throw new Error('useLoginFlow needs a LoginFlowProvider above it.');
  return flow;
}
