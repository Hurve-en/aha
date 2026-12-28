import { size } from '../../theme';
import { usePhoneLayout } from '../../components';

/** The least the small map takes, home indicator included. Null with very large text, where a button opens the map instead. */
export function useMapHeight(): number | null {
  const { isCompact, isStacked } = usePhoneLayout();
  if (isStacked) return null;
  return isCompact ? size.resultsMapCompact : size.resultsMap;
}
