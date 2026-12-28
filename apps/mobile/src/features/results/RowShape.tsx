import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '../../components';
import { color, radius, size, space } from '../../theme';
import { usePhoneLayout } from './usePhoneLayout';

const MAX_PIN_SCALE = 1.2;
const MAX_NUMBER_SCALE = 1.4;

type RowShapeProps = { stopCount: number; number: ReactNode; children: ReactNode; time: ReactNode };

/** Where the parts of a row sit. Loading rows use it too, so nothing jumps when the results arrive. */
export function RowShape({ stopCount, number, children, time }: RowShapeProps) {
  const { fontScale, isCompact, isStacked } = usePhoneLayout();
  const timeWidth = size.timeColumn * Math.min(Math.max(fontScale, 1), MAX_NUMBER_SCALE);
  const shortRow = isCompact ? size.placeRowCompact : size.placeRow;

  return (
    <View style={[styles.row, { minHeight: stopCount > 2 ? size.outingRow : shortRow }]}>
      {number}
      <View style={[styles.parts, isStacked && styles.stacked]}>
        <View style={[styles.details, !isStacked && styles.fill]}>{children}</View>
        <View style={isStacked ? styles.timeBelow : [styles.time, { width: timeWidth }]}>{time}</View>
      </View>
    </View>
  );
}

/** The same number as on its map pin. The chevron shows that the row opens. */
export function RowNumber({ number, isChosen, isOpen }: { number: number; isChosen: boolean; isOpen: boolean }) {
  return (
    <View style={styles.numberColumn}>
      <View style={[styles.number, isChosen && styles.numberChosen]}>
        <Text variant="pinNumber" color="onGreen" maxFontSizeMultiplier={MAX_PIN_SCALE}>
          {number}
        </Text>
      </View>
      <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} color="inkMuted" small />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  parts: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: space.xs },
  details: { gap: 2 },
  fill: { flex: 1 },
  time: { alignItems: 'flex-end' },
  timeBelow: { alignItems: 'flex-start' },
  numberColumn: { width: size.placePin, alignItems: 'center', gap: space.xs },
  number: {
    width: size.placePin,
    height: size.placePin,
    borderRadius: radius.small,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.ink,
  },
  numberChosen: { backgroundColor: color.green },
});
