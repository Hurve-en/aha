import { Pressable, StyleSheet, View } from 'react-native';

import { pesos, Text } from '../../components';
import { BUDGETS, type Budget } from '../../plan';
import { color, radius, size, space } from '../../theme';

export function PriceLimit({ chosen, onChoose }: { chosen: Budget; onChoose: (budget: Budget) => void }) {
  return (
    <View style={styles.section}>
      <Text variant="name" accessibilityRole="header">
        Most you&apos;d each pay{' '}
        <Text variant="support" color="inkMuted">
          optional
        </Text>
      </Text>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {BUDGETS.map((budget) => {
          const isChosen = budget === chosen;
          return (
            <Pressable
              key={budget}
              accessibilityRole="radio"
              accessibilityLabel={budget === null ? 'Any price' : pesos(budget)}
              accessibilityState={{ checked: isChosen }}
              onPress={() => onChoose(budget)}
              style={({ pressed }) => [styles.chip, pressed && styles.chipPressed, isChosen && styles.chipChosen]}
            >
              <Text variant="support" weight="bold" color={isChosen ? 'onGreen' : 'ink'}>
                {budget === null ? 'Any' : pesos(budget)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {chosen === null ? null : (
        <Text variant="support" color="inkMuted">
          Places with no known price are left out.
        </Text>
      )}
    </View>
  );
}

const MIN_CHIP_WIDTH = 72;

const styles = StyleSheet.create({
  section: { gap: space.sm },
  // Wraps when large text no longer fits on one line.
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexGrow: 1,
    minWidth: MIN_CHIP_WIDTH,
    minHeight: size.touch,
    paddingHorizontal: space.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipPressed: { backgroundColor: color.greenTint },
  chipChosen: { backgroundColor: color.green, borderColor: color.green },
});
