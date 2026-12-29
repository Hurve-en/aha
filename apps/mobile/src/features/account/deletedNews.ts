/** "maybe" when no clear answer ever came. */
export type DeletedNews = 'deleted' | 'maybe';

let news: DeletedNews | null = null;

/** For Home to say once. Not in the address, because then any link could claim it. */
export function leaveDeletedNews(told: DeletedNews) {
  news = told;
}

export function takeDeletedNews(): DeletedNews | null {
  const taken = news;
  news = null;
  return taken;
}
