// The shapes the website uses, copied from design/shapes.barkada.json (on build/s2, not on dev yet).
// Don't redraw or edit them here. Every drawing uses viewBox 0 0 80 80.

// In order: the person's place in the plan.
export const faces = [
  {
    path: 'M40 4a36 36 0 1 1 0 72 36 36 0 0 1 0-72z',
    eyeY: 36,
  },
  {
    path: 'M24 5h32a19 19 0 0 1 19 19v32a19 19 0 0 1-19 19H24A19 19 0 0 1 5 56V24A19 19 0 0 1 24 5z',
    eyeY: 36,
  },
  {
    path: 'M40 4c7 0 9 6 13 8s11 0 15 5 2 11 4 15 6 6 6 12-5 8-7 12-1 11-6 15-10 1-14 3-6 4-11 4-7-3-11-4-10 1-14-3-4-11-6-15-7-6-7-12 4-8 6-12 0-10 4-15 11-3 15-5 6-8 13-8z',
    eyeY: 36,
  },
  {
    path: 'M40 4a32 32 0 0 1 32 32v34q0 7-7 5l-9-6-9 6q-7 4-14 0l-9-6-9 6q-7 2-7-5V36A32 32 0 0 1 40 4z',
    eyeY: 34,
  },
  {
    path: 'M31 10q9-12 18 0l26 46q7 16-10 18H15Q-2 72 5 56z',
    eyeY: 46,
  },
] as const;

export const kinds = {
  mall: '<rect x="12" y="32" width="56" height="38" rx="4" fill="#fff"/><rect x="33" y="46" width="14" height="24" rx="2" fill="#1D1330"/><rect x="18" y="46" width="10" height="11" rx="2" fill="#4B86E8"/><rect x="52" y="46" width="10" height="11" rx="2" fill="#4B86E8"/><path d="M8 14h12.8v19a6.4 6.4 0 0 1-12.8 0z" fill="#4B86E8"/><path d="M20.8 14h12.8v19a6.4 6.4 0 0 1-12.8 0z" fill="#fff"/><path d="M33.6 14h12.8v19a6.4 6.4 0 0 1-12.8 0z" fill="#4B86E8"/><path d="M46.400000000000006 14h12.8v19a6.4 6.4 0 0 1-12.8 0z" fill="#fff"/><path d="M59.2 14h12.8v19a6.4 6.4 0 0 1-12.8 0z" fill="#4B86E8"/><rect x="8" y="11" width="64" height="6" rx="3" fill="#1D1330"/>',
  restaurant: '<path d="M46 8l7 2-10 34h-7zM60 13l6 4-17 28h-7z" fill="#1D1330"/><circle cx="29" cy="37" r="12" fill="#fff"/><circle cx="29" cy="37" r="5.5" fill="#F07A2B"/><path d="M8 40h64a32 30 0 0 1-20 28v3H28v-3A32 30 0 0 1 8 40z" fill="#F07A2B"/><rect x="6" y="37" width="68" height="7" rx="3.5" fill="#1D1330"/>',
  cafe: '<circle cx="57" cy="42" r="11" fill="none" stroke="#1D1330" stroke-width="6"/><path d="M14 28h44v20a18 18 0 0 1-18 18h-8a18 18 0 0 1-18-18z" fill="#C77F00"/><rect x="14" y="24" width="44" height="9" rx="4.5" fill="#1D1330"/><rect x="8" y="67" width="58" height="6" rx="3" fill="#fff"/><path d="M28 18c-4-4 4-6 0-11M43 18c-4-4 4-6 0-11" stroke="#1D1330" stroke-width="4" stroke-linecap="round" fill="none"/>',
  games: '<path d="M47 12a8 8 0 0 1 16 0c0 8-3 10-3 16s8 13 8 25c0 9-4 18-7 18H49c-3 0-7-9-7-18 0-12 8-19 8-25s-3-8-3-16z" fill="#fff" stroke="#1D1330" stroke-width="3"/><path d="M50 27h10v6H49z" fill="#D9468F"/><circle cx="28" cy="50" r="22" fill="#1D1330"/><circle cx="24" cy="41" r="3" fill="#fff"/><circle cx="33" cy="40" r="3" fill="#fff"/><circle cx="29" cy="49" r="3" fill="#fff"/>',
  beach: '<circle cx="62" cy="17" r="10" fill="#fff"/><path d="M4 56h72v9a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill="#fff"/><path d="M36 28l5 32" stroke="#1D1330" stroke-width="5" stroke-linecap="round"/><path d="M8 38a27 27 0 0 1 53-8z" fill="#118F87"/><path d="M25 35c-1-12 3-20 9-23 7 1 12 8 14 19z" fill="#fff"/>',
  attraction: '<circle cx="24" cy="21" r="11" fill="#fff"/><path d="M3 70l24-34q4-5 8 0l24 34z" fill="#94733A"/><path d="M28 70l22-41q4-6 8 0l20 41z" fill="#1D1330"/><path d="M46 37l4-8q4-6 8 0l4 8-5 5-4-4-3 4z" fill="#fff"/>',
} as const;
