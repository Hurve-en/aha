import { useEffect, useState } from 'react';
import { AccessibilityInfo, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { IconButton, pesos, Text } from '../../components';
import { MAX_PRICE_PESOS, usePlan } from '../../plan';
import { color, radius, size, space, type } from '../../theme';

const LOW_PRICE_BELOW = 100;
const OVER_MOST = `${pesos(MAX_PRICE_PESOS)} is the most you can type.`;

/** `onHintResize` is called while typing, when the line under the field may have grown out of view. */
export function PriceField({ onHintResize }: { onHintResize: () => void }) {
  const { priceText, pricePesos, isPriceOverMost, setPrice, finishPrice } = usePlan();
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (isPriceOverMost) AccessibilityInfo.announceForAccessibility(OVER_MOST);
  }, [isPriceOverMost]);

  return (
    <View>
      <View style={styles.top}>
        <Text variant="name" style={styles.label}>
          Most per person, in total{' '}
          <Text variant="support" color="inkMuted">
            optional
          </Text>
        </Text>
        {isTyping ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              finishPrice();
              Keyboard.dismiss();
            }}
            style={styles.done}
          >
            {({ pressed }) => (
              <Text variant="button" color={pressed ? 'greenPressed' : 'green'}>
                Done
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.field, isTyping && styles.fieldTyping, isPriceOverMost && styles.fieldOver]}>
        <Text variant="name" accessibilityElementsHidden importantForAccessibility="no">
          ₱
        </Text>
        <TextInput
          accessibilityLabel="Most per person, in total, in pesos, optional"
          value={priceText}
          onChangeText={setPrice}
          onFocus={() => setIsTyping(true)}
          onBlur={() => {
            setIsTyping(false);
            finishPrice();
          }}
          placeholder="Any price"
          placeholderTextColor={color.inkMuted}
          keyboardType="number-pad"
          autoComplete="off"
          style={styles.input}
        />
        {priceText ? <IconButton icon="close" label="Clear price" onPress={() => setPrice('')} /> : null}
      </View>
      <Text
        variant="support"
        color={isPriceOverMost ? 'danger' : 'inkMuted'}
        onLayout={isTyping ? onHintResize : undefined}
        style={styles.hint}
      >
        {isPriceOverMost ? OVER_MOST : hintFor(pricePesos, isTyping)}
      </Text>
    </View>
  );
}

function hintFor(price: number | null, isTyping: boolean): string {
  if (price === null) {
    return "The most each person pays for the whole outing, not each stop. Fares, ferries and shopping aren't included.";
  }
  if (price === 0) return '₱0 shows only free outings.';
  // Every price starts low: 500 is 5, then 50.
  if (price < LOW_PRICE_BELOW && !isTyping) return `${pesos(price)} for the whole outing is low, so few or none may fit.`;
  return "For the whole outing, not each stop. Fares, ferries and shopping aren't included. Unknown prices are left out.";
}

const styles = StyleSheet.create({
  // As tall as "Done", so the field doesn't move when it appears.
  top: { minHeight: size.minTouch, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  label: { flex: 1 },
  done: { minWidth: size.minTouch, minHeight: size.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  field: {
    minHeight: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: space.md,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: color.lineStrong,
  },
  fieldTyping: { borderColor: color.green },
  fieldOver: { borderColor: color.danger },
  // No line height: iOS moves the text in a one-line field off centre when it has one.
  input: {
    flex: 1,
    minHeight: size.touch,
    fontFamily: type.name.fontFamily,
    fontSize: type.name.fontSize,
    color: color.ink,
  },
  hint: { marginTop: space.sm },
});
