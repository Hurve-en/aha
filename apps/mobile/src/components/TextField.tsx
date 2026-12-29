import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { color, maxScale, radius, size, space, type } from '../theme';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { useAnnouncement } from './useAnnouncement';

export type TextFieldProps = Omit<TextInputProps, 'editable' | 'placeholderTextColor'> & {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** For a field that explains itself, such as a search. VoiceOver still reads the label. */
  isLabelHidden?: boolean;
  isOptional?: boolean;
  hint?: string;
  /** Takes the place of the hint, and VoiceOver goes to the field. */
  error?: string | null;
  /** When a box above the fields says what is wrong. */
  isOutlinedAsWrong?: boolean;
  disabled?: boolean;
  /** Inside the field, before the text, such as "₱" or an icon. */
  prefix?: ReactNode;
  /** Beside the label, such as "Done". */
  action?: ReactNode;
  /** VoiceOver's name for the X, which only appears when this is set and there is text to clear. */
  clearLabel?: string;
};

export function TextField({
  label,
  value,
  onChangeText,
  isLabelHidden = false,
  isOptional = false,
  hint,
  error,
  isOutlinedAsWrong = false,
  disabled = false,
  prefix,
  action,
  clearLabel,
  onFocus,
  onBlur,
  style,
  ...input
}: TextFieldProps) {
  const [isTyping, setIsTyping] = useState(false);
  const field = useErrorFocus(error);
  useAnnouncement(error);
  const help = error || hint;

  return (
    <View style={styles.group}>
      {isLabelHidden ? null : (
        <View style={styles.top}>
          <Text variant="name" style={styles.fill}>
            {label}
            {isOptional ? (
              <Text variant="support" color="inkMuted">
                {' optional'}
              </Text>
            ) : null}
          </Text>
          {action}
        </View>
      )}
      <View style={[styles.field, disabled && styles.off]}>
        {prefix}
        <TextInput
          accessibilityLabel={isOptional ? `${label}, optional` : label}
          accessibilityHint={help}
          accessibilityState={{ disabled }}
          maxFontSizeMultiplier={maxScale.name}
          {...input}
          ref={field}
          value={value}
          onChangeText={onChangeText}
          editable={!disabled}
          onFocus={(event) => {
            setIsTyping(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsTyping(false);
            onBlur?.(event);
          }}
          placeholderTextColor={color.inkMuted}
          style={[styles.input, !value && styles.placeholder, style]}
        />
        {clearLabel && value && !disabled ? (
          <IconButton icon="close" label={clearLabel} background="ground" onPress={() => onChangeText('')} />
        ) : null}
        {/* Drawn over the field, so a thicker outline doesn't move the text. */}
        <View
          pointerEvents="none"
          style={[styles.outline, isTyping && styles.typing, (Boolean(error) || isOutlinedAsWrong) && styles.error, disabled && styles.noOutline]}
        />
      </View>
      {help ? (
        <Text variant="support" weight={error ? 'bold' : 'medium'} color={error ? 'danger' : 'inkMuted'}>
          {help}
        </Text>
      ) : null}
    </View>
  );
}

/** Moves VoiceOver to the field when an error appears, unless the person is already typing in it. */
function useErrorFocus(error: string | null | undefined) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (error && field.current && !field.current.isFocused()) {
      AccessibilityInfo.sendAccessibilityEvent(field.current, 'focus');
    }
  }, [error]);
  return field;
}

const THICK_OUTLINE = 2.5;

const styles = StyleSheet.create({
  group: { gap: space.sm },
  // Always tall enough for an action, so the field doesn't move when one appears.
  top: { minHeight: size.minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  field: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderRadius: radius.field,
    backgroundColor: color.ground,
  },
  off: { backgroundColor: color.off },
  outline: { ...StyleSheet.absoluteFill, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.outline },
  typing: { borderWidth: THICK_OUTLINE, borderColor: color.ink },
  error: { borderWidth: THICK_OUTLINE, borderColor: color.danger },
  noOutline: { borderWidth: 0 },
  // No line height: iOS moves the text in a one-line field off centre when it has one.
  input: {
    flex: 1,
    minHeight: size.field,
    fontFamily: type.name.fontFamily,
    fontSize: type.name.fontSize,
    color: color.ink,
  },
  placeholder: { fontFamily: type.body.fontFamily },
});
