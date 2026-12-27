import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '../../components';
import { color, radius, size, space } from '../../theme';
import { usePhoneLayout } from './usePhoneLayout';

const MAX_PIN_SCALE = 1.2;
const MAX_NUMBER_SCALE = 1.4;

/** Where the parts of a row sit. Loading rows use it too, so nothing jumps when the places arrive. */
export function RowShape({ number, children, time }: { number: ReactNode; children: ReactNode; time: ReactNode }) {
  const { fontScale, isCompact, isStacked } = usePhoneLayout();
  const timeWidth = size.timeColumn * Math.min(Math.max(fontScale, 1), MAX_NUMBER_SCALE);

  return (
    <View style={[styles.row, { minHeight: isCompact ? size.placeRowCompact : size.placeRow }]}>
      {number}
      <View style={[styles.parts, isStacked && styles.stacked]}>
        <View style={[styles.details, !isStacked && styles.fill]}>{children}</View>
        <View style={isStacked ? styles.timeBelow : [styles.time, { width: timeWidth }]}>{time}</View>
      </View>
    </View>
  );
}

export function PlaceNumber({ number, isChosen = false }: { number: number; isChosen?: boolean }) {
  return (
    <View style={[styles.number, isChosen && styles.numberChosen]}>
      <Text variant="pinNumber" color="onGreen" maxFontSizeMultiplier={MAX_PIN_SCALE}>
        {number}
      </Text>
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
