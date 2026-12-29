export type Choice = 'works' | 'not_this';
export type Answers = { places: Record<string, Choice>; cannotCome: boolean };
export type SavedAnswers = ReturnType<typeof createSavedAnswers>;

/**
 * What friends answered in this browser, for each link and name. Some browsers block storage, and then every call
 * throws. The page works without it, and only can't show the answers the next time.
 */
export function createSavedAnswers(getStorage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const keyOf = (token: string) => `aha:${token}`;

  function readLink(token: string): Record<string, Answers> {
    try {
      return JSON.parse(getStorage().getItem(keyOf(token)) ?? '{}');
    } catch {
      return {};
    }
  }
  return {
    read: (token: string, friendId: string): Answers | null => readLink(token)[friendId] ?? null,
    write(token: string, friendId: string, answers: Answers) {
      try {
        getStorage().setItem(keyOf(token), JSON.stringify({ ...readLink(token), [friendId]: answers }));
      } catch {
        // Blocked or full. See above.
      }
    },
    forget(token: string) {
      try {
        getStorage().removeItem(keyOf(token));
      } catch {
        // Blocked, so nothing was kept.
      }
    },
  };
}
