import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { color, radius, size, space } from '../theme';
import { Text } from './Text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'second';
  loading?: boolean;
  /** Turns the button off and is shown above it, so a button is never off without a reason. */
  disabledReason?: string | null;
  /** As wide as its text, for use inside a row. */
  compact?: boolean;
};

export function Button({
  label,
  onPress,
  kind = 'main',
  loading = false,
  disabledReason,
  compact = false,
}: ButtonProps) {
  const isOff = Boolean(disabledReason);
  const textColor = isOff ? 'inkMuted' : kind === 'main' ? 'onInk' : 'ink';

  return (
    <View style={styles.group}>
      {disabledReason ? (
        <Text variant="support" weight="bold" style={styles.reason}>
          {disabledReason}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={disabledReason ?? undefined}
        accessibilityState={{ disabled: isOff || loading, busy: loading }}
        disabled={isOff || loading}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          compact && styles.compact,
          kind === 'main' ? styles.main : styles.second,
          pressed && (kind === 'main' ? styles.mainPressed : styles.secondPressed),
          isOff && styles.off,
        ]}
      >
        <Text
          variant={compact ? 'support' : 'button'}
          weight="bold"
          color={textColor}
          style={[styles.label, loading && styles.hidden]}
        >
          {label}
        </Text>
        {loading ? <ActivityIndicator color={color[textColor]} style={StyleSheet.absoluteFill} /> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  reason: { textAlign: 'center' },
  button: {
    minHeight: size.button,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.field,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: size.iconButton, paddingHorizontal: space.md },
  main: { backgroundColor: color.ink, borderColor: color.ink },
  mainPressed: { backgroundColor: color.inkPressed, borderColor: color.inkPressed },
  second: { backgroundColor: color.ground, borderColor: color.outline },
  secondPressed: { backgroundColor: color.paper },
  off: { backgroundColor: color.off, borderColor: color.off },
  label: { textAlign: 'center' },
  hidden: { opacity: 0 },
});
