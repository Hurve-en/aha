import { failureText, type ApiFailure } from '../../api';
import type { DeletedNews } from './deletedNews';

/** What is known about the account after the tries so far. It is "maybe" once any try had no clear answer. */
export type Certainty = 'kept' | DeletedNews;

/** `planCount` is null while it isn't known. */
export function deleteBody(planCount: number | null): string {
  const end = "deleted right away. This can't be undone.";
  if (planCount === 0) return `Your login is ${end}`;
  if (planCount === 1) return `Your login, 1 saved plan, and the names and areas in it are ${end}`;
  return `Your login, ${planCount === null ? '' : `${planCount} `}saved plans, and the names and areas in them are ${end}`;
}

/** "Nothing was deleted" only when that is sure. */
export function deleteFailureText(failure: ApiFailure, certainty: Certainty): { title: string; body: string } {
  const { title } = failureText(failure, '');
  if (failure.kind === 'phone_storage') {
    return { title: "This phone couldn't finish", body: `Your account ${certainty === 'maybe' ? 'may be' : 'is'} deleted, but its login is still on this phone. Try again.` };
  }
  if (certainty !== 'kept') return { title: "We couldn't tell if it was deleted", body: 'Check your internet, then try again.' };
  const whatToDo = failure.kind === 'offline' ? 'Connect to the internet' : 'Wait 5 minutes';
  return { title, body: `Nothing was deleted. ${whatToDo}, then try again.` };
}

/** Without a clear answer, the account may be gone already. */
export const mayBeDeleted = ({ kind }: ApiFailure) => kind !== 'offline' && kind !== 'rate_limited';
