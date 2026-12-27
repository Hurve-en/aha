import { useWindowDimensions } from 'react-native';

import { size } from '../../theme';

const STACKED_FROM = 1.4;

/** How the screen adapts to the phone's height and its text size setting. */
export function usePhoneLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  return {
    width,
    fontScale,
    isCompact: height < size.compactBelow,
    /** The page scrolls, and nothing is cut to a number of lines. */
    isLargeText: fontScale > 1,
    /** The time no longer fits beside the name. */
    isStacked: fontScale > STACKED_FROM,
  };
}
