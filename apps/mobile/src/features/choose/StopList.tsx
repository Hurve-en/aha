import type { CategoryId } from '@aha/api';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CATEGORIES, Icon, Text } from '../../components';
import { MAX_STOPS, usePlan } from '../../plan';
import { color, radius, size, space } from '../../theme';

const DESCRIPTIONS: Record<CategoryId, string> = {
  mall: 'Shops and food in one building',
  restaurant: 'From street food to steak',
  cafe: 'Coffee and something sweet',
  games: 'Bowling, karting, arcades, karaoke',
  beach: 'Some need a ferry',
  attraction: 'Parks, views and sights',
};

const ORDINALS = ['1st', '2nd', '3rd'];
/** From this text size, "Make 1st" moves under the words, where it has room. */
const LARGE_TEXT = 1.3;

export function StopList({ offered }: { offered: CategoryId[] }) {
  const { stops } = usePlan();
  // A picked stop stays in the list when it is no longer offered, so that only the person removes it.
  const listed = (Object.keys(CATEGORIES) as CategoryId[]).filter(
    (category) => offered.includes(category) || stops.includes(category),
  );

  return (
    <View style={styles.list}>
      <Text variant="support" color="inkMuted">
        {stops.length < MAX_STOPS
          ? `Pick up to ${MAX_STOPS}, in the order you'll go.`
          : `That's ${MAX_STOPS}, the most. Tap one to remove it.`}
      </Text>
      {listed.map((category) => (
        <StopRow key={category} category={category} isOffered={offered.includes(category)} />
      ))}
    </View>
  );
}

function StopRow({ category, isOffered }: { category: CategoryId; isOffered: boolean }) {
  const { stops, toggleStop, moveStopEarlier } = usePlan();
  const { fontScale } = useWindowDimensions();
  const { label, icon } = CATEGORIES[category];
  const position = stops.indexOf(category);
  const isPicked = position >= 0;
  const isOff = !isPicked && stops.length >= MAX_STOPS;
  const support = isPicked
    ? `${ORDINALS[position]} stop${isOffered ? '' : ', not available anymore'}`
    : DESCRIPTIONS[category];

  const earlier = position > 0 ? ORDINALS[position - 1] : null;
  const isLargeText = fontScale >= LARGE_TEXT;
  const makeEarlier = earlier ? (
    <View style={[styles.moveSpace, isLargeText && styles.moveSpaceUnder]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Make ${earlier}, ${label}`}
        hitSlop={space.sm}
        onPress={() => {
          moveStopEarlier(category);
          AccessibilityInfo.announceForAccessibility(`${label} is now the ${earlier} stop`);
        }}
        style={({ pressed }) => [styles.move, pressed && styles.movePressed]}
      >
        <Text variant="support" weight="bold" color="green">
          Make {earlier}
        </Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <View style={[styles.row, isPicked && styles.picked, isOff && styles.off]}>
      {/* Lies under the whole row, because VoiceOver can't reach a button inside another button. */}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${label}, ${support}`}
        accessibilityHint={isOff ? `${MAX_STOPS} stops is the most. Remove one first` : undefined}
        accessibilityState={{ checked: isPicked, disabled: isOff }}
        disabled={isOff}
        onPress={() => toggleStop(category)}
        style={({ pressed }) => [styles.touch, pressed && styles.touchPressed]}
      />
      <View pointerEvents="none">
        <Icon name={icon} color={isPicked ? 'green' : isOff ? 'inkMuted' : 'ink'} />
      </View>
      <View pointerEvents="box-none" style={styles.words}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="name" color={isOff ? 'inkMuted' : 'ink'}>
            {label}
          </Text>
          <Text variant="support" color="inkMuted">
            {support}
          </Text>
        </View>
        {isLargeText ? makeEarlier : null}
      </View>
      {isLargeText ? null : makeEarlier}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.badge, isPicked && styles.badgePicked, isOff && styles.badgeOff]}
      >
        {isPicked ? (
          <Text variant="support" weight="bold" color="onGreen" maxFontSizeMultiplier={1.2}>
            {position + 1}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// The same in every state, so the words don't move when a row is picked.
const BORDER = 2;

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: {
    minHeight: size.choiceRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: BORDER,
    borderColor: color.line,
  },
  picked: { backgroundColor: color.greenTint, borderColor: color.green },
  off: { backgroundColor: color.surfaceMuted, borderColor: color.surfaceMuted },
  touch: { ...StyleSheet.absoluteFill, borderRadius: radius.control - BORDER },
  touchPressed: { backgroundColor: color.greenTint },
  words: { flex: 1, paddingVertical: space.sm, paddingLeft: space.sm },
  // Room for the button's `hitSlop`, so a tap that just misses it doesn't remove the stop.
  moveSpace: { padding: space.sm },
  moveSpaceUnder: { paddingLeft: 0 },
  move: {
    alignSelf: 'flex-start',
    minHeight: size.minTouch,
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
  },
  movePressed: { backgroundColor: color.greenTint },
  badge: {
    width: size.icon,
    height: size.icon,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: color.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePicked: { backgroundColor: color.green, borderColor: color.green },
  badgeOff: { opacity: 0 },
});
