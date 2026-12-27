import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { color, radius, size, space, type Color } from '../theme';
import { Text } from './Text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'second';
  loading?: boolean;
  /** Turns the button off and is shown above it, so a button is never off without a reason. */
  disabledReason?: string | null;
  /** Use `person` when the reason is about a person, such as "Dea still needs an area". */
  reasonColor?: Extract<Color, 'inkMuted' | 'person'>;
  /** As wide as its text, for use inside a row. */
  compact?: boolean;
};

export function Button({
  label,
  onPress,
  kind = 'main',
  loading = false,
  disabledReason,
  reasonColor = 'inkMuted',
  compact = false,
}: ButtonProps) {
  const isOff = Boolean(disabledReason);
  const textColor = isOff ? 'inkMuted' : kind === 'main' ? 'onGreen' : 'green';

  return (
    <View style={styles.group}>
      {disabledReason ? (
        <Text variant="support" weight="bold" color={reasonColor} style={styles.reason}>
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
    borderRadius: radius.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: size.touch, paddingHorizontal: space.md },
  main: { backgroundColor: color.green, borderColor: color.green },
  mainPressed: { backgroundColor: color.greenPressed, borderColor: color.greenPressed },
  second: { backgroundColor: color.surface, borderColor: color.lineStrong },
  secondPressed: { backgroundColor: color.greenTint },
  off: { backgroundColor: color.line, borderColor: color.line },
  label: { textAlign: 'center' },
  hidden: { opacity: 0 },
});
