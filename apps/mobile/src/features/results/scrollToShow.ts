/** All from the top of the list's content. `bottom` is where the evidence ends. */
export type OpenRow = { top: number; evidenceTop: number; bottom: number };

/** Where to scroll so that an open row and its evidence show, moving as little as possible. The evidence matters most. */
export function scrollToShow({ top, evidenceTop, bottom }: OpenRow, list: { offset: number; height: number }): number {
  const showsTheEnd = bottom - list.height;
  if (showsTheEnd > top) return Math.min(showsTheEnd, evidenceTop);
  return Math.min(Math.max(list.offset, showsTheEnd), top);
}
