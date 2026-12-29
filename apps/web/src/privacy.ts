const START = /<h2[^>]*>If a friend added you to a plan<\/h2>/;
const LAST_SECTION = 'Who is responsible</h2>';
const NOTES = 'Notes for the legal reviewer';

/**
 * The public part of PRIVACY.md, as HTML: from its first section to the --- line.
 * Throws when an edge is missing, so the build stops instead of publishing the wrong part.
 */
export function cutNotice(html: string): string {
  const start = html.search(START);
  if (start < 0) throw new Error('PRIVACY.md has no heading "If a friend added you to a plan"');
  const end = html.indexOf('<hr', start);
  if (end < 0) throw new Error('PRIVACY.md has no --- line after the notice');
  const notice = html.slice(start, end);
  if (!notice.includes(LAST_SECTION)) throw new Error('"Who is responsible" is not above the first --- line of PRIVACY.md');
  if (notice.includes(NOTES)) throw new Error(`"${NOTES}" is above the --- line of PRIVACY.md`);
  return notice;
}
