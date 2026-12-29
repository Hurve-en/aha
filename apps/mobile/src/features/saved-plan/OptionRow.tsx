import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PressScale, Text } from '../../components';
import { color, space } from '../../theme';

type OptionRowProps = { label: string; detail: string; isDelete?: boolean; busy?: boolean; disabled: boolean; onPress: () => void };

/** One choice in the options sheet, with what it does. */
export function OptionRow({ label, detail, isDelete = false, busy = false, disabled, onPress }: OptionRowProps) {
  return (
    <PressScale
      fades
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.words}>
        <Text variant="name" color={isDelete ? 'danger' : 'ink'}>
          {label}
        </Text>
        <Text variant="support" color="inkMuted">
          {detail}
        </Text>
      </View>
      {busy ? <ActivityIndicator color={color.ink} /> : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  words: { flex: 1 },
});
