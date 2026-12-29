import type { EdgeInsets } from 'react-native-safe-area-context';

import { size, space, type } from '../../theme';
import type { Box } from './arrange';
import type { Edge, MapSize } from './camera';

/** `results` is behind the results sheet, `opened` is in an opened outing, and `big` fills the screen. */
export type MapPlace = 'results' | 'opened' | 'big';

type Layout = {
  /** Wide or high enough that nobody's face stands on Apple's logo. */
  edge: Edge;
  /** The part of the phone's safe area that is over this map. */
  safeArea: { top: number; bottom: number };
  /** Where the credit starts, from the map's bottom left corner. */
  credit: { left: number; bottom: number };
  /** From the right side to the Legal link, clear of a button in the same corner. */
  legalRight: number;
  /** What lies over the map, apart from the credit. */
  covered: Box[];
};

const CREDIT_WIDTH = 195;
/** Between the credit's words and the edge of its white background. */
export const CREDIT_PADDING = { side: 6, top: 2 } as const;
/** Apple's logo stands just above the credit. The map library only says where it starts. */
const APPLE_LOGO = { width: 52, height: 18 } as const;
/** Room for "Save", which is wider than an icon button. */
const TOP_RIGHT = 96;

export function mapLayout(place: MapPlace, { width, height }: MapSize, insets: EdgeInsets, isCompact: boolean): Layout {
  const top = insets.top + space.xs;
  const topButtons: Box[] = [
    { left: 0, right: width, top: 0, bottom: insets.top },
    { left: 0, right: space.lg + size.iconButton, top, bottom: top + size.iconButton },
    { left: width - TOP_RIGHT, right: width, top, bottom: top + size.iconButton },
  ];
  switch (place) {
    case 'results': {
      const bottom = size.sheetOverlap + space.sm;
      return {
        safeArea: { top: insets.top, bottom: 0 },
        edge: { top: insets.top + (isCompact ? 22 : 26), bottom: size.sheetOverlap + (isCompact ? 56 : 64), side: isCompact ? 96 : 84 },
        credit: { left: space.edge, bottom },
        legalRight: space.lg + size.minTouch + space.md,
        covered: [
          ...topButtons,
          { left: width - space.lg - size.minTouch, right: width, top: height - bottom - size.minTouch, bottom: height },
          { left: 0, right: width, top: height - size.sheetOverlap, bottom: height },
        ],
      };
    }
    case 'opened':
      return {
        safeArea: { top: 0, bottom: 0 },
        edge: { top: 40, bottom: 62, side: 76 },
        credit: { left: space.md, bottom: space.sm },
        legalRight: space.md,
        covered: [{ left: width - OPENED_BUTTON - size.minTouch, right: width, top: 0, bottom: OPENED_BUTTON + size.minTouch }],
      };
    case 'big':
      return {
        safeArea: insets,
        edge: { top: insets.top + 96, bottom: Math.max(insets.bottom, space.sm) + 90, side: 60 },
        credit: { left: space.edge, bottom: Math.max(insets.bottom, space.sm) },
        legalRight: space.edge,
        covered: topButtons,
      };
  }
}

/** The size button's distance from the top right corner of the map in an opened outing. */
export const OPENED_BUTTON = 10;

export const logoBox = (left: number, bottom: number, { height }: MapSize): Box => ({
  left,
  right: left + APPLE_LOGO.width,
  top: height - bottom - APPLE_LOGO.height,
  bottom: height - bottom,
});

/** The credit's box, with a line above it when the map shows times. */
export const creditBox = ({ left, bottom }: Layout['credit'], { height }: MapSize, lines: number, textScale: number): Box => ({
  left,
  right: left + CREDIT_WIDTH * textScale + 2 * CREDIT_PADDING.side,
  top: height - bottom - lines * type.label.lineHeight * textScale - 2 * CREDIT_PADDING.top,
  bottom: height - bottom,
});
