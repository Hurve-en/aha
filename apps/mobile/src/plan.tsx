import type { Area, CategoryId, SuggestRequest } from '@aha/api';
import { createContext, use, useMemo, useReducer, type ReactNode } from 'react';

export const MAX_PEOPLE = 10;
export const ORGANIZER_ID = 'you';
/** The most each person pays, in pesos. `null` means any price. */
export const BUDGETS = [null, 200, 500, 1000] as const;

export type Budget = (typeof BUDGETS)[number];
/** The organizer or a friend. */
export type Traveller = { id: string; name: string; area: Area | null };
/** `travellers` always starts with the organizer. */
export type PlanState = { travellers: Traveller[]; category: CategoryId | null; budget: Budget };
export type GroupProblem = { travellerId: string; missing: 'name' | 'area' };

export type Plan = PlanState & {
  addFriend: (name: string) => void;
  rename: (id: string, name: string) => void;
  setArea: (id: string, area: Area) => void;
  removeFriend: (id: string) => void;
  setCategory: (category: CategoryId) => void;
  setBudget: (budget: Budget) => void;
  /** True at 10 people. `addFriend` then does nothing. */
  isFull: boolean;
  /** The first thing still missing from the group, or null. */
  groupProblem: GroupProblem | null;
  /** Null until the group and category are complete. Its areas, and so the trips, are in the order of `travellers`. */
  suggestRequest: SuggestRequest | null;
};

type Action =
  | { do: 'addFriend'; name: string }
  | { do: 'updateTraveller'; id: string; change: Partial<Omit<Traveller, 'id'>> }
  | { do: 'removeFriend'; id: string }
  | { do: 'choose'; change: Partial<Pick<PlanState, 'category' | 'budget'>> };

type State = PlanState & { friendsAdded: number };

const EMPTY_PLAN: PlanState = {
  travellers: [{ id: ORGANIZER_ID, name: 'You', area: null }],
  category: null,
  budget: null,
};

const PlanContext = createContext<Plan | null>(null);

/** `initialPlan` is for tests and previews. */
export function PlanProvider({ children, initialPlan = EMPTY_PLAN }: { children: ReactNode; initialPlan?: PlanState }) {
  const [{ travellers, category, budget }, dispatch] = useReducer(reduce, { ...initialPlan, friendsAdded: 0 });

  const plan = useMemo<Plan>(() => {
    const groupProblem = findGroupProblem(travellers);
    return {
      travellers,
      category,
      budget,
      addFriend: (name) => dispatch({ do: 'addFriend', name }),
      rename: (id, name) => dispatch({ do: 'updateTraveller', id, change: { name } }),
      setArea: (id, area) => dispatch({ do: 'updateTraveller', id, change: { area } }),
      removeFriend: (id) => dispatch({ do: 'removeFriend', id }),
      setCategory: (newCategory) => dispatch({ do: 'choose', change: { category: newCategory } }),
      setBudget: (newBudget) => dispatch({ do: 'choose', change: { budget: newBudget } }),
      isFull: travellers.length >= MAX_PEOPLE,
      groupProblem,
      suggestRequest:
        groupProblem || !category
          ? null
          : {
              p_area_ids: travellers.flatMap(({ area }) => area?.id ?? []),
              p_category: category,
              p_budget_pesos: budget,
            },
    };
  }, [travellers, category, budget]);

  return <PlanContext value={plan}>{children}</PlanContext>;
}

export function usePlan(): Plan {
  const plan = use(PlanContext);
  if (!plan) throw new Error('usePlan needs a PlanProvider above it.');
  return plan;
}

function reduce(state: State, action: Action): State {
  const { travellers, friendsAdded } = state;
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
    case 'choose':
      return { ...state, ...action.change };
  }
}

function findGroupProblem(travellers: Traveller[]): GroupProblem | null {
  for (const { id, name, area } of travellers) {
    if (!name.trim()) return { travellerId: id, missing: 'name' };
    if (!area) return { travellerId: id, missing: 'area' };
  }
  return null;
}
