import type { Area, PlanView } from '@aha/api';

import { groupDigits, isAnything, isCategory } from '../../components';
import { matchPeople, type Person } from '../../outing';
import { ORGANIZER_ID, type Plan, type PlanState, type Traveller } from '../../plan';

/** The organizer is "You" in the app, also when the plan has their real name. */
const travellersOf = ({ names }: PlanView, areaOf: (index: number) => Area | null): Traveller[] =>
  names.map((name, index) => ({
    id: index === 0 ? ORGANIZER_ID : `saved-${index}`,
    name: index === 0 ? 'You' : name,
    area: areaOf(index),
  }));

export const peopleOf = (plan: PlanView): Person[] => matchPeople(travellersOf(plan, () => null), plan.origins);

/** For the form. An area that is no longer on the list is empty, so the form asks for it. */
export function copyOf(plan: PlanView, areas: Area[]): PlanState {
  const { title, names, origins, categories, budget_pesos: budget } = plan;
  const stops = isAnything(categories) ? categories : categories.filter(isCategory);
  return {
    travellers: travellersOf(plan, (index) => areas.find(({ id }) => id === origins[index]?.area_id) ?? null),
    stops,
    priceText: budget === null ? '' : groupDigits(budget),
    copyOf: { title, organizerName: names[0] ?? '', stops },
  };
}

/** Something was typed or picked. */
export const isStarted = ({ travellers, stops }: Pick<Plan, 'travellers' | 'stops'>) =>
  travellers.length > 1 || stops.length > 0 || travellers.some(({ area }) => area !== null);

/** Without the friends' ids, because the form gives them new ones. */
const answersOf = ({ travellers, stops, priceText }: PlanState) =>
  JSON.stringify([travellers.map(({ name, area }) => [name, area?.id]), stops, priceText]);
/** Then nothing is lost when one replaces the other. */
export const hasSameAnswers = (a: PlanState, b: PlanState) => answersOf(a) === answersOf(b);
