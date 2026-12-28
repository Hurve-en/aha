import type { EdgeInsets } from 'react-native-safe-area-context';

import { size, space } from '../../theme';
import type { Box } from './arrange';
import type { Edge, MapSize } from './camera';

/** `results` is behind the results sheet, `opened` is in an opened outing, and `big` fills the screen. */
export type MapPlace = 'results' | 'opened' | 'big';

type Layout = {
  edge: Edge;
  /** Where the credit starts, from the map's bottom left corner. */
  credit: { left: number; bottom: number };
  /** From the right side to the Legal link, clear of a button in the same corner. */
  legalRight: number;
  /** What lies over the map, apart from the credit. */
  covered: Box[];
};

const CREDIT_WIDTH = 195;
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
        edge: { top: insets.top + 26, bottom: size.sheetOverlap + (isCompact ? 52 : 64), side: isCompact ? 96 : 72 },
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
        edge: { top: 40, bottom: 62, side: 56 },
        credit: { left: space.md, bottom: space.sm },
        legalRight: space.md,
        covered: [{ left: width - OPENED_BUTTON - size.minTouch, right: width, top: 0, bottom: OPENED_BUTTON + size.minTouch }],
      };
    case 'big':
      return {
        edge: { top: insets.top + 96, bottom: insets.bottom + 86, side: 60 },
        credit: { left: space.edge, bottom: Math.max(insets.bottom, space.sm) },
        legalRight: space.edge,
        covered: topButtons,
      };
  }
}

/** The size button's distance from the top right corner of the map in an opened outing. */
export const OPENED_BUTTON = 10;

/** The credit's box, with a line above it when the map shows times. */
export const creditBox = ({ left, bottom }: Layout['credit'], { height }: MapSize, lines: number, textScale: number): Box => ({
  left,
  right: left + CREDIT_WIDTH * textScale,
  top: height - bottom - lines * 16 * textScale,
  bottom: height - bottom,
});
