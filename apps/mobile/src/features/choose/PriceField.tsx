import { useState } from 'react';
import { Keyboard, View } from 'react-native';

import { Link, pesos, Text, TextField } from '../../components';
import { MAX_PRICE_PESOS, usePlan } from '../../plan';

const LOW_PRICE_BELOW = 100;
const OVER_MOST = `${pesos(MAX_PRICE_PESOS)} is the most you can type.`;

/** `onHintResize` is called while typing, when the line under the field may have grown out of view. */
export function PriceField({ onHintResize }: { onHintResize: () => void }) {
  const { priceText, pricePesos, isPriceOverMost, setPrice, finishPrice } = usePlan();
  const [isTyping, setIsTyping] = useState(false);

  return (
    <View onLayout={isTyping ? onHintResize : undefined}>
      <TextField
        label="Most per person, in total"
        isOptional
        accessibilityLabel="Most per person for the whole outing, in pesos, optional"
        prefix={
          <Text variant="name" accessibilityElementsHidden importantForAccessibility="no">
            ₱
          </Text>
        }
        action={
          isTyping ? (
            <Link
              label="Done"
              onPress={() => {
                finishPrice();
                Keyboard.dismiss();
              }}
            />
          ) : null
        }
        clearLabel="Clear price"
        value={priceText}
        onChangeText={setPrice}
        onFocus={() => setIsTyping(true)}
        onBlur={() => {
          setIsTyping(false);
          finishPrice();
        }}
        hint={hintFor(pricePesos, isTyping)}
        error={isPriceOverMost ? OVER_MOST : null}
        placeholder="Any price"
        keyboardType="number-pad"
        autoComplete="off"
      />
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
