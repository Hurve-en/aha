import { ORGANIZER_ID, type GroupProblem, type Traveller } from '../../plan';

export const isOrganizer = ({ id }: Traveller) => id === ORGANIZER_ID;

/** For use inside a sentence: "you", "Dea", or "this friend" before a name is typed. */
export function nameInSentence(traveller: Traveller): string {
  return isOrganizer(traveller) ? 'you' : traveller.name.trim() || 'this friend';
}

/** Why the group isn't ready yet, or null. */
export function groupProblemText(problem: GroupProblem | null, travellers: Traveller[]): string | null {
  const traveller = travellers.find(({ id }) => id === problem?.travellerId);
  if (!problem || !traveller) return null;
  if (problem.missing === 'name') {
    return traveller.area ? 'Every friend needs a name' : 'Your new friend still needs a name and an area';
  }
  return isOrganizer(traveller) ? 'You still need an area' : `${nameInSentence(traveller)} still needs an area`;
}
