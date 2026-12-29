import type { RespondRequest, SharedPlan } from '@aha/api';

import type { Failure, FriendApi } from './api.ts';
import type { Answers, Choice, SavedAnswers } from './savedAnswers.ts';

type Friend = SharedPlan['friends'][number];
/** One tap: about a place, or about coming at all. */
export type Change = { p_answer: Choice | 'clear'; p_place_id: string } | { p_answer: 'cannot_come' | 'can_come' };

export type Save = { state: 'idle' | 'saving' | 'saved' } | { state: 'failed'; why: Failure; unsaved: Change[] };
export type Question = { about: 'cannot_come' | 'delete'; friend: Friend; isBusy: boolean; failure: Failure | null };

export type View = {
  /** `whose` asks whose data to delete, on a closed plan. */
  screen: 'loading' | 'failed' | 'expired' | 'names' | 'answers' | 'closed' | 'whose' | 'deleted';
  /** Null before loading and after expiry. */
  plan: SharedPlan | null;
  /** Why the plan didn't open. */
  failure: Failure | null;
  notice: 'name_gone' | 'place_gone' | 'too_late' | null;
  friend: Friend | null;
  /** With the taps that aren't saved yet. */
  answers: Answers;
  /** This browser had no answers for the name, so there may be earlier ones that the page can't know. */
  mayHaveAnswered: boolean;
  save: Save;
  question: Question | null;
};

/** From picking a name until another name is picked. Its taps are still sent after that. */
type Visit = {
  friend: Friend;
  saved: Answers;
  mayHaveAnswered: boolean;
  /** The newest tap for each place, and for coming at all, in the order they are sent. */
  unsent: Map<string, Change>;
  sending: Change | null;
  save: 'idle' | 'saving' | 'saved' | { why: Failure };
  /** Nothing about it may be sent, kept or shown anymore. */
  isOver: boolean;
};

const NOTHING: Answers = { places: {}, cannotCome: false };
const keyOf = (change: Change) => ('p_place_id' in change ? change.p_place_id : 'coming');

type Settings = { token: string; api: FriendApi; saved: SavedAnswers; onChange: () => void };

/** Everything the friend's page does, without drawing it. `onChange` is called when `view()` has something new. */
export function createFriendPage({ token, api, saved, onChange }: Settings) {
  let state: Pick<View, 'screen' | 'plan' | 'failure' | 'notice' | 'question'> = {
    screen: 'loading',
    plan: null,
    failure: null,
    notice: null,
    question: null,
  };
  let visit: Visit | null = null;

  function show(changes: Partial<typeof state> = {}) {
    state = { ...state, ...changes };
    onChange();
  }

  /** The end of answering, on any screen. */
  function leave(screen: View['screen'], changes: Partial<typeof state> = {}) {
    if (visit) visit.isOver = true;
    visit = null;
    show({ notice: null, question: null, ...changes, screen });
  }

  function expire() {
    saved.forget(token);
    leave('expired', { plan: null });
  }

  async function open() {
    if (!token) return leave('expired');
    show({ screen: 'loading', failure: null });
    const result = await api.load({ p_token: token });
    if (result.ok) return show({ screen: result.data.status === 'closed' ? 'closed' : 'names', plan: result.data });
    if (result.why === 'link_expired') return expire();
    show({ screen: 'failed', failure: result.why });
  }

  function pickName(id: string) {
    const friend = state.plan?.friends.find((one) => one.id === id);
    if (!friend) return;
    if (state.screen === 'whose') return show({ question: { about: 'delete', friend, isBusy: false, failure: null } });
    const known = saved.read(token, id);
    visit = {
      friend,
      saved: known ?? NOTHING,
      mayHaveAnswered: known === null,
      unsent: new Map(),
      sending: null,
      save: 'idle',
      isOver: false,
    };
    show({ screen: 'answers', notice: null });
  }

  function change(tap: Change) {
    if (!visit) return;
    const key = keyOf(tap);
    visit.unsent.delete(key);
    visit.unsent.set(key, tap);
    state = { ...state, notice: null };
    void send(visit);
  }

  /** Sends the waiting taps one after the other, until one fails. */
  async function send(current: Visit) {
    if (current.save === 'saving') return onChange();
    current.save = 'saving';
    for (let next = first(current.unsent); next; next = first(current.unsent)) {
      const key = keyOf(next);
      current.unsent.delete(key);
      current.sending = next;
      onChange();
      const request: RespondRequest = { p_token: token, p_friend_id: current.friend.id, ...next };
      const result = await api.respond(request);
      current.sending = null;
      if (current.isOver) return;
      const why = result.ok ? accept(current, next, result.data) : await recover(current, next, result.why);
      if (current.isOver) return;
      if (why) {
        if (!current.unsent.has(key)) current.unsent.set(key, next);
        current.save = { why };
        return onChange();
      }
    }
    current.save = 'saved';
    onChange();
  }

  function accept(current: Visit, sent: Change, plan: SharedPlan) {
    state = { ...state, plan };
    if ('p_place_id' in sent && !hasPlace(plan, sent.p_place_id)) {
      state.notice = 'place_gone';
      return null;
    }
    current.saved = withChange(current.saved, sent);
    saved.write(token, current.friend.id, current.saved);
    return null;
  }

  /** What a refused tap needs. Returns why it is still unsaved, or null when it needn't be sent again. */
  async function recover(current: Visit, refused: Change, why: Failure): Promise<Failure | null> {
    if (why === 'link_expired') expire();
    if (why !== 'responses_closed' && why !== 'invalid_answer') return why;

    const result = await api.load({ p_token: token });
    if (current.isOver) return null;
    if (!result.ok) {
      if (result.why === 'link_expired') expire();
      return result.why;
    }
    const plan = result.data;
    state = { ...state, plan };
    if (plan.status === 'closed') {
      current.isOver = true;
      leave('closed', { notice: 'too_late' });
    } else if (!plan.friends.some(({ id }) => id === current.friend.id)) {
      saved.forget(token);
      current.isOver = true;
      leave('names', { notice: 'name_gone' });
    } else if (why === 'invalid_answer' && 'p_place_id' in refused) {
      state.notice = 'place_gone';
      return null;
    }
    return 'unsure';
  }

  async function confirmDelete() {
    const { question } = state;
    if (question?.about !== 'delete' || question.isBusy) return;
    show({ question: { ...question, isBusy: true, failure: null } });
    const result = await api.deleteData({ p_token: token, p_friend_id: question.friend.id });
    if (state.question?.friend !== question.friend) return;
    if (result.ok) {
      saved.forget(token);
      return leave('deleted', { plan: null });
    }
    if (result.why === 'link_expired') return expire();
    show({ question: { ...question, isBusy: false, failure: result.why } });
  }

  return {
    view(): View {
      return {
        ...state,
        friend: visit?.friend ?? null,
        answers: visit ? shownAnswers(visit) : NOTHING,
        mayHaveAnswered: visit?.mayHaveAnswered ?? false,
        save: visit ? shownSave(visit) : { state: 'idle' },
      };
    },
    open,
    pickName,
    changeName() {
      visit = null;
      show({ screen: 'names', notice: null });
    },
    answer: (placeId: string, answer: Choice | 'clear') => change({ p_answer: answer, p_place_id: placeId }),
    canCome: () => change({ p_answer: 'can_come' }),
    sendAgain() {
      if (visit) void send(visit);
    },
    /** Opens the question. Deleting on a closed plan first asks for the name. */
    ask(about: Question['about']) {
      if (visit) show({ question: { about, friend: visit.friend, isBusy: false, failure: null } });
      else if (about === 'delete') show({ screen: 'whose', notice: null });
    },
    /** Too late while it is being deleted. */
    closeQuestion() {
      if (state.question && !state.question.isBusy) show({ question: null });
    },
    confirmCannotCome() {
      state = { ...state, question: null };
      change({ p_answer: 'cannot_come' });
    },
    confirmDelete,
    /** From `whose`, without deleting. */
    backToPlan: () => show({ screen: 'closed' }),
  };
}

const first = (unsent: Visit['unsent']): Change | undefined => unsent.values().next().value;

const hasPlace = (plan: SharedPlan, placeId: string) => plan.outings.some(({ stops }) => stops.some(({ id }) => id === placeId));

function withChange({ places, cannotCome }: Answers, change: Change): Answers {
  if (!('p_place_id' in change)) return { places, cannotCome: change.p_answer === 'cannot_come' };
  const { [change.p_place_id]: _old, ...others } = places;
  return { cannotCome, places: change.p_answer === 'clear' ? others : { ...others, [change.p_place_id]: change.p_answer } };
}

const shownAnswers = ({ saved, sending, unsent }: Visit) => [...(sending ? [sending] : []), ...unsent.values()].reduce(withChange, saved);

const shownSave = ({ save, unsent }: Visit): Save =>
  typeof save === 'string' ? { state: save } : { state: 'failed', why: save.why, unsaved: [...unsent.values()] };
