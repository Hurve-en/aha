import type { Area, CategoryId, StopCategory, SuggestOutingsRequest, SuggestRequest } from '@aha/api';
import { createContext, use, useMemo, useReducer, type ReactNode } from 'react';

import { groupDigits } from './components/format';

export const MAX_PEOPLE = 10;
export const MAX_STOPS = 3;
export const MAX_PRICE_PESOS = 99_999;
export const ORGANIZER_ID = 'you';
/** The most each person pays, in pesos. `null` means any price. */
export const BUDGETS = [null, 200, 500, 1000] as const;

export type Budget = (typeof BUDGETS)[number];
/** The organizer or a friend. */
export type Traveller = { id: string; name: string; area: Area | null };
/** `travellers` always starts with the organizer. */
export type PlanState = {
  travellers: Traveller[];
  category: CategoryId | null;
  budget: Budget;
  /** 1 to 3 different ones, in visiting order. Empty when left out. */
  stops?: StopCategory[];
  /** The price field as it is shown, such as "1,500". Empty means any price. */
  priceText?: string;
};
export type GroupProblem = { travellerId: string; missing: 'name' | 'area' };

export type Plan = Required<PlanState> & {
  addFriend: (name: string) => void;
  rename: (id: string, name: string) => void;
  setArea: (id: string, area: Area) => void;
  removeFriend: (id: string) => void;
  setCategory: (category: CategoryId) => void;
  setBudget: (budget: Budget) => void;
  /** Adds a stop at the end, or removes it. At 3 stops, adding does nothing. */
  toggleStop: (stop: StopCategory) => void;
  /** Swaps a stop with the one before it: "Make 1st" on the 2nd stop, "Make 2nd" on the 3rd. */
  moveStopEarlier: (stop: StopCategory) => void;
  /** Takes whatever is typed or pasted. */
  setPrice: (text: string) => void;
  /** Call when typing ends. Drops centavos, which are kept until then so that "350.50" can't become 35050. */
  finishPrice: () => void;
  /** The most each person pays for the whole outing. `null` is any price, 0 is free only. */
  pricePesos: number | null;
  /** The last change was over 99,999 and was ignored. */
  isPriceOverMost: boolean;
  /** True at 10 people. `addFriend` then does nothing. */
  isFull: boolean;
  /** The first thing still missing from the group, or null. */
  groupProblem: GroupProblem | null;
  /** Null until the group and category are complete. Its areas, and so the trips, are in the order of `travellers`. */
  suggestRequest: SuggestRequest | null;
  /** The same for outings: null until the group and at least one stop are complete. */
  outingsRequest: SuggestOutingsRequest | null;
};

type Action =
  | { do: 'addFriend'; name: string }
  | { do: 'updateTraveller'; id: string; change: Partial<Omit<Traveller, 'id'>> }
  | { do: 'removeFriend'; id: string }
  | { do: 'toggleStop' | 'moveStopEarlier'; stop: StopCategory }
  | { do: 'setPrice'; text: string }
  | { do: 'finishPrice' }
  | { do: 'choose'; change: Partial<Pick<PlanState, 'category' | 'budget'>> };

type State = Required<PlanState> & { friendsAdded: number; isPriceOverMost: boolean };

const EMPTY_PLAN: PlanState = {
  travellers: [{ id: ORGANIZER_ID, name: 'You', area: null }],
  category: null,
  budget: null,
};

const PlanContext = createContext<Plan | null>(null);

/** `initialPlan` is for tests and previews. */
export function PlanProvider({ children, initialPlan = EMPTY_PLAN }: { children: ReactNode; initialPlan?: PlanState }) {
  const [state, dispatch] = useReducer(reduce, {
    stops: [],
    priceText: '',
    ...initialPlan,
    friendsAdded: 0,
    isPriceOverMost: false,
  });
  const { travellers, category, budget, stops, priceText, isPriceOverMost } = state;
  const { pesos: pricePesos } = readPrice(priceText);

  const outingsRequest = useMemo<SuggestOutingsRequest | null>(
    () =>
      findGroupProblem(travellers) || stops.length === 0
        ? null
        : { p_area_ids: areaIdsOf(travellers), p_categories: stops, p_budget_pesos: pricePesos },
    [travellers, stops, pricePesos],
  );
  const suggestRequest = useMemo<SuggestRequest | null>(
    () =>
      findGroupProblem(travellers) || !category
        ? null
        : { p_area_ids: areaIdsOf(travellers), p_category: category, p_budget_pesos: budget },
    [travellers, category, budget],
  );

  const plan = useMemo<Plan>(
    () => ({
      travellers,
      category,
      budget,
      stops,
      priceText,
      pricePesos,
      isPriceOverMost,
      addFriend: (name) => dispatch({ do: 'addFriend', name }),
      rename: (id, name) => dispatch({ do: 'updateTraveller', id, change: { name } }),
      setArea: (id, area) => dispatch({ do: 'updateTraveller', id, change: { area } }),
      removeFriend: (id) => dispatch({ do: 'removeFriend', id }),
      setCategory: (newCategory) => dispatch({ do: 'choose', change: { category: newCategory } }),
      setBudget: (newBudget) => dispatch({ do: 'choose', change: { budget: newBudget } }),
      toggleStop: (stop) => dispatch({ do: 'toggleStop', stop }),
      moveStopEarlier: (stop) => dispatch({ do: 'moveStopEarlier', stop }),
      setPrice: (text) => dispatch({ do: 'setPrice', text }),
      finishPrice: () => dispatch({ do: 'finishPrice' }),
      isFull: travellers.length >= MAX_PEOPLE,
      groupProblem: findGroupProblem(travellers),
      suggestRequest,
      outingsRequest,
    }),
    [travellers, category, budget, stops, priceText, pricePesos, isPriceOverMost, suggestRequest, outingsRequest],
  );

  return <PlanContext value={plan}>{children}</PlanContext>;
}

export function usePlan(): Plan {
  const plan = use(PlanContext);
  if (!plan) throw new Error('usePlan needs a PlanProvider above it.');
  return plan;
}

function reduce(state: State, action: Action): State {
  const { travellers, friendsAdded, stops } = state;
  switch (action.do) {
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
      if (stops.includes(action.stop)) return { ...state, stops: stops.filter((stop) => stop !== action.stop) };
      return stops.length < MAX_STOPS ? { ...state, stops: [...stops, action.stop] } : state;
    case 'moveStopEarlier': {
      const index = stops.indexOf(action.stop);
      const before = stops[index - 1];
      if (!before) return state;
      return { ...state, stops: [...stops.slice(0, index - 1), action.stop, before, ...stops.slice(index + 1)] };
    }
    case 'setPrice': {
      const { pesos, centavos } = readPrice(action.text);
      if (pesos !== null && pesos > MAX_PRICE_PESOS) return { ...state, isPriceOverMost: true };
      return { ...state, priceText: showPesos(pesos) + centavos, isPriceOverMost: false };
    }
    case 'finishPrice':
      return { ...state, priceText: showPesos(readPrice(state.priceText).pesos) };
    case 'choose':
      return { ...state, ...action.change };
  }
}

/** The only place a typed price becomes a number. It is cut at the first "." before anything else is removed. */
function readPrice(text: string): { pesos: number | null; centavos: string } {
  const [whole = '', ...rest] = text.split('.');
  const digits = onlyDigits(whole);
  return {
    pesos: digits === '' ? null : Number(digits),
    centavos: rest.length > 0 ? `.${onlyDigits(rest.join(''))}` : '',
  };
}

const onlyDigits = (text: string) => text.replace(/\D/g, '');
const showPesos = (pesos: number | null) => (pesos === null ? '' : groupDigits(pesos));

const areaIdsOf = (travellers: Traveller[]) => travellers.flatMap(({ area }) => area?.id ?? []);

function findGroupProblem(travellers: Traveller[]): GroupProblem | null {
  for (const { id, name, area } of travellers) {
    if (!name.trim()) return { travellerId: id, missing: 'name' };
    if (!area) return { travellerId: id, missing: 'area' };
  }
  return null;
}
