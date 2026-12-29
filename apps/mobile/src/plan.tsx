import type { Area, CategoryId, SuggestOutingsRequest } from '@aha/api';
import { createContext, use, useMemo, useReducer, type ReactNode } from 'react';

import { groupDigits, isAnything, pickedKinds, type Stops } from './components/format';
import { isSameEmail, SessionContext } from './sessionContext';

export const MAX_PEOPLE = 10;
export const MAX_STOPS = 3;
export const MAX_PRICE_PESOS = 99_999;
export const ORGANIZER_ID = 'you';

/** The organizer or a friend. */
export type Traveller = { id: string; name: string; area: Area | null };
/** `travellers` always starts with the organizer. */
export type PlanState = {
  travellers: Traveller[];
  /** 1 to 3 different kinds in visiting order, or only "anything". Empty when left out. */
  stops?: Stops;
  /** The price field as it is shown, such as "1,500". Empty means any price. */
  priceText?: string;
  /** The account whose plan this is, by email. Null when nobody was logged in while it was open. */
  owner?: string | null;
  /** The saved plan that this one was copied from. Null for a new plan. */
  copyOf?: { title: string; organizerName: string; stops: Stops } | null;
  /** The saved plan that this form became just now. Never from a link, because it empties the form. */
  savedAs?: string | null;
};
export type GroupProblem = { travellerId: string; missing: 'name' | 'area' };

export type Plan = Required<PlanState> & {
  /** Fills the form with another plan, such as an unsaved one. */
  open: (plan: PlanState) => void;
  /** Empties the form. */
  startOver: () => void;
  /** The form is saved as this plan. It stays filled in until that plan is shown. */
  markSaved: (planId: string) => void;
  addFriend: (name: string) => void;
  rename: (id: string, name: string) => void;
  setArea: (id: string, area: Area) => void;
  removeFriend: (id: string) => void;
  /** Adds a stop at the end, or removes it. At 3 stops, adding does nothing. "anything" and kinds replace each other. */
  toggleStop: (stop: Stops[number]) => void;
  /** Swaps a stop with the one before it: "Make 1st" on the 2nd stop, "Make 2nd" on the 3rd. */
  moveStopEarlier: (stop: CategoryId) => void;
  /** Takes whatever is typed or pasted, except a range or a price below 0, such as "50-99" and "-50". */
  setPrice: (text: string) => void;
  /** Call when typing ends. Drops centavos, which are kept until then so that "350.50" can't become 35050. */
  finishPrice: () => void;
  /** The most each person pays for the whole outing. `null` is any price, 0 is free only. */
  pricePesos: number | null;
  /** The last change was over 99,999 and was ignored. False again when typing ends. */
  isPriceOverMost: boolean;
  /** True at 10 people. `addFriend` then does nothing. */
  isFull: boolean;
  /** The first thing still missing from the group, or null. */
  groupProblem: GroupProblem | null;
  /** Null until the group is complete and has a stop. Its areas, and so the trips, are in the order of `travellers`. */
  outingsRequest: SuggestOutingsRequest | null;
};

type Action =
  | { do: 'open'; plan: PlanState }
  | { do: 'logIn'; email: string }
  | { do: 'markSaved'; planId: string }
  | { do: 'addFriend'; name: string }
  | { do: 'updateTraveller'; id: string; change: Partial<Omit<Traveller, 'id'>> }
  | { do: 'removeFriend'; id: string }
  | { do: 'toggleStop'; stop: Stops[number] }
  | { do: 'moveStopEarlier'; stop: CategoryId }
  | { do: 'setPrice'; text: string }
  | { do: 'finishPrice' };

type State = Required<PlanState> & { friendsAdded: number; isPriceOverMost: boolean };

const EMPTY_PLAN: PlanState = {
  travellers: [{ id: ORGANIZER_ID, name: 'You', area: null }],
};

const PlanContext = createContext<Plan | null>(null);

/** `initialPlan` is for tests and previews. */
export function PlanProvider({ children, initialPlan = EMPTY_PLAN }: { children: ReactNode; initialPlan?: PlanState }) {
  const [state, dispatch] = useReducer(reduce, initialPlan, startWith);
  const { travellers, stops, priceText, owner, copyOf, savedAs, isPriceOverMost } = state;
  const session = use(SessionContext);
  // While rendering, so somebody else's plan isn't shown even for a moment.
  if (session?.status === 'signed_in' && owner !== session.email) dispatch({ do: 'logIn', email: session.email });
  const { pesos: pricePesos } = readPrice(priceText);

  const outingsRequest = useMemo<SuggestOutingsRequest | null>(
    () =>
      findGroupProblem(travellers) || stops.length === 0
        ? null
        : { p_area_ids: travellers.flatMap(({ area }) => area?.id ?? []), p_categories: stops, p_budget_pesos: pricePesos },
    [travellers, stops, pricePesos],
  );

  const plan = useMemo<Plan>(
    () => ({
      travellers,
      stops,
      priceText,
      owner,
      copyOf,
      savedAs,
      pricePesos,
      isPriceOverMost,
      open: (opened) => dispatch({ do: 'open', plan: opened }),
      startOver: () => dispatch({ do: 'open', plan: EMPTY_PLAN }),
      markSaved: (planId) => dispatch({ do: 'markSaved', planId }),
      addFriend: (name) => dispatch({ do: 'addFriend', name }),
      rename: (id, name) => dispatch({ do: 'updateTraveller', id, change: { name } }),
      setArea: (id, area) => dispatch({ do: 'updateTraveller', id, change: { area } }),
      removeFriend: (id) => dispatch({ do: 'removeFriend', id }),
      toggleStop: (stop) => dispatch({ do: 'toggleStop', stop }),
      moveStopEarlier: (stop) => dispatch({ do: 'moveStopEarlier', stop }),
      setPrice: (text) => dispatch({ do: 'setPrice', text }),
      finishPrice: () => dispatch({ do: 'finishPrice' }),
      isFull: travellers.length >= MAX_PEOPLE,
      groupProblem: findGroupProblem(travellers),
      outingsRequest,
    }),
    [travellers, stops, priceText, owner, copyOf, savedAs, pricePesos, isPriceOverMost, outingsRequest],
  );

  return <PlanContext value={plan}>{children}</PlanContext>;
}

export function usePlan(): Plan {
  const plan = use(PlanContext);
  if (!plan) throw new Error('usePlan needs a PlanProvider above it.');
  return plan;
}

const startWith = (plan: PlanState): State => ({ stops: [], priceText: '', owner: null, copyOf: null, savedAs: null, ...plan, friendsAdded: 0, isPriceOverMost: false });

function reduce(state: State, action: Action): State {
  const { travellers, friendsAdded } = state;
  const kinds = pickedKinds(state.stops);
  switch (action.do) {
    case 'open': {
      // Numbered again, so a friend added later can't get an id that is already used.
      const opened = action.plan.travellers.map((traveller, index) => (index === 0 ? traveller : { ...traveller, id: `added-${index}` }));
      return { ...startWith({ ...action.plan, travellers: opened }), friendsAdded: opened.length - 1 };
    }
    case 'logIn': {
      const isTheirs = state.owner === null || isSameEmail(state.owner, action.email);
      return { ...(isTheirs ? state : startWith(EMPTY_PLAN)), owner: action.email };
    }
    case 'markSaved':
      return { ...state, savedAs: action.planId };
    case 'addFriend':
      if (travellers.length >= MAX_PEOPLE) return state;
      return {
        ...state,
        travellers: [...travellers, { id: `added-${friendsAdded + 1}`, name: action.name, area: null }],
        friendsAdded: friendsAdded + 1,
      };
    case 'updateTraveller':
      return {
        ...state,
        travellers: travellers.map((traveller) =>
          traveller.id === action.id ? { ...traveller, ...action.change } : traveller,
        ),
      };
    case 'removeFriend':
      if (action.id === ORGANIZER_ID) return state;
      return { ...state, travellers: travellers.filter(({ id }) => id !== action.id) };
    case 'toggleStop':
      if (action.stop === 'anything') return { ...state, stops: isAnything(state.stops) ? [] : ['anything'] };
      if (kinds.includes(action.stop)) return { ...state, stops: kinds.filter((kind) => kind !== action.stop) };
      return kinds.length < MAX_STOPS ? { ...state, stops: [...kinds, action.stop] } : state;
    case 'moveStopEarlier': {
      const index = kinds.indexOf(action.stop);
      const before = kinds[index - 1];
      if (!before) return state;
      return { ...state, stops: [...kinds.slice(0, index - 1), action.stop, before, ...kinds.slice(index + 1)] };
    }
    case 'setPrice': {
      if (A_DASH.test(action.text)) return state;
      const { pesos, centavos } = readPrice(action.text);
      if (pesos !== null && pesos > MAX_PRICE_PESOS) return { ...state, isPriceOverMost: true };
      return { ...state, priceText: showPesos(pesos) + centavos, isPriceOverMost: false };
    }
    case 'finishPrice':
      return { ...state, priceText: showPesos(readPrice(state.priceText).pesos), isPriceOverMost: false };
  }
}

/** The only place a typed price becomes a number. It is cut at the first "." before anything else is removed. */
export function readPrice(text: string): { pesos: number | null; centavos: string } {
  const [whole = '', ...rest] = text.split('.');
  const digits = onlyDigits(whole);
  return {
    pesos: digits === '' ? null : Number(digits),
    centavos: rest.length > 0 ? `.${onlyDigits(rest.join(''))}` : '',
  };
}

/** Any kind: "300-500", "300–500". */
const A_DASH = /[-\u2010-\u2015\u2212]/;
const onlyDigits = (text: string) => text.replace(/\D/g, '');
const showPesos = (pesos: number | null) => (pesos === null ? '' : groupDigits(pesos));

function findGroupProblem(travellers: Traveller[]): GroupProblem | null {
  for (const { id, name, area } of travellers) {
    if (!name.trim()) return { travellerId: id, missing: 'name' };
    if (!area) return { travellerId: id, missing: 'area' };
  }
  return null;
}
