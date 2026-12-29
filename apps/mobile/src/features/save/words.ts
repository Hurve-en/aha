import { failureText, type ApiFailure } from '../../api';
import type { Stops } from '../../components';
import type { SaveProblem } from '../../unsavedPlan';

/** "Mall, then cafe". The ids are already the words. */
export function titleFromStops(stops: Stops): string {
  const title = stops.join(', then ');
  return title.charAt(0).toUpperCase() + title.slice(1);
}

const MAX_COPIED = 73;
/** Cut so that " (copy)" still fits in the 80 characters of a title. */
const addCopy = (title: string) => `${[...title].slice(0, MAX_COPIED).join('')} (copy)`;

/** The title that was filled in, or a copy's, so it says nothing but the stops. */
export function isTitleOfStops({ title, stops }: { title: string; stops: Stops }): boolean {
  const filledIn = titleFromStops(stops);
  return title === filledIn || title === addCopy(filledIn);
}

/** A title that only named the old stops would be wrong for new ones. */
export function copyTitle(original: { title: string; stops: Stops }, stops: Stops): string {
  const newStops = titleFromStops(stops);
  return isTitleOfStops(original) && newStops !== titleFromStops(original.stops) ? newStops : addCopy(original.title);
}

export function saveFailureText(failure: ApiFailure): { title: string; body: string } {
  const title = "Your plan isn't saved yet";
  switch (failure.kind) {
    case 'offline':
    case 'unreachable':
    case 'timeout':
      return { title, body: "Check your internet, then try again. Trying again won't make two plans." };
    case 'server':
      return { title, body: "Something went wrong on our side. Trying again won't make two plans." };
    default:
      return failureText(failure, title);
  }
}

/** Under the field. A repeated name is explained above the fields instead, because it is about two people. */
export function fieldErrorText({ field, problem }: SaveProblem): string | null {
  if (problem === 'repeated') return null;
  if (field === 'title') return problem === 'missing' ? 'Give the plan a title.' : 'Use 80 characters or fewer.';
  return problem === 'missing' ? 'Type a name.' : 'Use 40 characters or fewer.';
}
