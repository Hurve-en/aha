import type { TextStyle } from 'react-native';

// Copied from design/tokens.json, because Metro doesn't read files outside the workspaces. theme.test.ts keeps them equal.

export const color = {
  surface: '#FFFFFF',
  surfaceMuted: '#F3F6F4',
  line: '#DCE3DF',
  lineStrong: '#74817A',
  ink: '#14201B',
  inkMuted: '#4E5A54',
  green: '#0E5E3F',
  greenPressed: '#0A4730',
  greenTint: '#E6F2EB',
  onGreen: '#FFFFFF',
  person: '#8F3213',
  personTint: '#FFE4D6',
  ferry: '#184F70',
  ferryTint: '#E2EFF6',
  danger: '#A3261F',
  dangerTint: '#FBE9E7',
  mapLand: '#F6F7F2',
  mapSea: '#D9E8EC',
  mapCoast: '#B4CAD0',
} as const;

export type Color = keyof typeof color;

export const font = { medium: 'PlusJakartaSans_500Medium', bold: 'PlusJakartaSans_700Bold' } as const;

export const type = {
  display: { fontFamily: font.bold, fontSize: 32, lineHeight: 38 },
  bigNumber: { fontFamily: font.bold, fontSize: 32, lineHeight: 34, fontVariant: ['tabular-nums'] },
  bigUnit: { fontFamily: font.bold, fontSize: 15, lineHeight: 34 },
  title: { fontFamily: font.bold, fontSize: 22, lineHeight: 28 },
  tileNumber: { fontFamily: font.bold, fontSize: 18, lineHeight: 22, fontVariant: ['tabular-nums'] },
  name: { fontFamily: font.bold, fontSize: 16, lineHeight: 20 },
  button: { fontFamily: font.bold, fontSize: 16, lineHeight: 20 },
  evidenceTitle: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
  pinNumber: { fontFamily: font.bold, fontSize: 15, lineHeight: 15 },
  body: { fontFamily: font.medium, fontSize: 15, lineHeight: 22 },
  support: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.bold, fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { tag: 6, small: 8, control: 14, sheet: 20, full: 999 } as const;

export const size = {
  touch: 48,
  button: 52,
  appBar: 48,
  minTouch: 44,
  columnHeader: 24,
  placeRow: 96,
  placeRowCompact: 88,
  compactBelow: 700,
  timeColumn: 104,
  listRow: 56,
  choiceRow: 64,
  personTile: 54,
  placePin: 28,
  placePinSmall: 22,
  personPin: 24,
  outingRow: 108,
  resultsMap: 248,
  resultsMapCompact: 200,
  iconSmall: 16,
  icon: 24,
} as const;

export const map = { mergeDistance: 22, mergeDistanceChosen: 26, initialsFromAreas: 7, gap: 3 } as const;

export const motion = {
  press: 100,
  fade: 150,
  evidenceIn: 240,
  evidenceOut: 180,
  mapCamera: 300,
  reorder: 300,
  pulse: 1200,
  easeOut: [0.2, 0, 0, 1],
} as const;
