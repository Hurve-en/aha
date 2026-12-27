import type { CategoryId } from '@aha/api';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORIES, Icon, Text } from '../../components';
import { color, radius, size, space } from '../../theme';

const DESCRIPTIONS: Record<CategoryId, string> = {
  restaurant: 'From street food to steak',
  cafe: 'Coffee and something sweet',
  games: 'Bowling, karting, arcades, karaoke',
  beach: 'Some need a ferry',
  attraction: 'Parks, views and sights',
};

type ChoiceListProps = { offered: CategoryId[]; chosen: CategoryId | null; onChoose: (category: CategoryId) => void };

export function ChoiceList({ offered, chosen, onChoose }: ChoiceListProps) {
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {offered.map((category) => {
        const { label, icon } = CATEGORIES[category];
        const isChosen = category === chosen;
        return (
          <Pressable
            key={category}
            accessibilityRole="radio"
            accessibilityLabel={`${label}, ${DESCRIPTIONS[category]}`}
            accessibilityState={{ checked: isChosen }}
            onPress={() => onChoose(category)}
            style={({ pressed }) => [styles.choice, pressed && styles.tinted, isChosen && [styles.tinted, styles.chosen]]}
          >
            <Icon name={icon} color={isChosen ? 'green' : 'ink'} />
            <View style={styles.words}>
              <Text variant="name">{label}</Text>
              <Text variant="support" color="inkMuted">
                {DESCRIPTIONS[category]}
              </Text>
            </View>
            <View style={[styles.mark, isChosen && styles.markChosen]}>
              {isChosen ? <Icon name="check" color="onGreen" small /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  choice: {
    minHeight: size.choiceRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    // The same width in every state, so the words don't move when a row is chosen.
    borderWidth: 2,
    borderColor: color.line,
  },
  tinted: { backgroundColor: color.greenTint },
  chosen: { borderColor: color.green },
  words: { flex: 1 },
  mark: {
    width: size.icon,
    height: size.icon,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: color.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markChosen: { backgroundColor: color.green, borderColor: color.green },
});
