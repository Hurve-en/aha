import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { color, HELPER_MAX_SCALE, radius, size, space, type Color } from '../theme';
import { Icon, type IconName } from './Icon';
import { PressScale } from './PressScale';
import { Text } from './Text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `startDelete` leads to a question, and `delete` is the button that does it. */
  kind?: 'main' | 'second' | 'startDelete' | 'delete';
  /** Before the words. */
  icon?: IconName;
  loading?: boolean;
  /** Turns the button off and is shown above it, so a button is never off without a reason. */
  disabledReason?: string | null;
  /** For use inside a row. A tap that just misses it still counts. */
  small?: boolean;
  /** Only when VoiceOver needs more words than `label`, such as "Decline Coffee Bear". */
  accessibilityLabel?: string;
};

const TEXT_COLORS: Record<NonNullable<ButtonProps['kind']>, Color> = {
  main: 'onInk',
  second: 'ink',
  startDelete: 'danger',
  delete: 'onInk',
};

export function Button({
  label,
  onPress,
  kind = 'main',
  icon,
  loading = false,
  disabledReason,
  small = false,
  accessibilityLabel = label,
}: ButtonProps) {
  const isOff = Boolean(disabledReason);
  const textColor = isOff ? 'inkMuted' : TEXT_COLORS[kind];

  return (
    <View style={styles.group}>
      {disabledReason ? (
        <Text variant="support" weight="bold" maxFontSizeMultiplier={HELPER_MAX_SCALE} style={styles.centred}>
          {disabledReason}
        </Text>
      ) : null}
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={disabledReason ?? undefined}
        accessibilityState={{ disabled: isOff || loading, busy: loading }}
        disabled={isOff || loading}
        hitSlop={small ? space.sm : undefined}
        onPress={onPress}
        style={[styles.button, small && styles.small, styles[kind], isOff && styles.off]}
        pressedStyle={pressedStyles[kind]}
      >
        {loading ? <ActivityIndicator color={color[textColor]} /> : icon ? <Icon name={icon} color={textColor} /> : null}
        <Text variant={small ? 'support' : 'button'} weight="bold" color={textColor} style={styles.label}>
          {label}
        </Text>
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  centred: { textAlign: 'center' },
  button: {
    minHeight: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.edge,
    paddingVertical: space.sm,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  small: { minHeight: size.minTouch, paddingHorizontal: space.lg, paddingVertical: space.xs },
  main: { backgroundColor: color.ink, borderColor: color.ink },
  second: { backgroundColor: color.ground, borderColor: color.ink },
  startDelete: { backgroundColor: color.ground, borderColor: color.danger },
  delete: { backgroundColor: color.danger, borderColor: color.danger },
  off: { backgroundColor: color.off, borderColor: color.off },
  label: { flexShrink: 1, textAlign: 'center' },
});

const pressedStyles = StyleSheet.create({
  main: { backgroundColor: color.inkPressed, borderColor: color.inkPressed },
  second: { backgroundColor: color.paper },
  startDelete: { backgroundColor: color.dangerTint },
  delete: {},
});
