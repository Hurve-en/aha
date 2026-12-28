import type { CategoryId } from '@aha/api';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, CATEGORIES, Icon, Text } from '../../components';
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
      <Button
        small
        kind="second"
        label={`Make ${earlier}`}
        accessibilityLabel={`Make ${earlier}, ${label}`}
        onPress={() => {
          moveStopEarlier(category);
          AccessibilityInfo.announceForAccessibility(`${label} is now the ${earlier} stop`);
        }}
      />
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
        <Icon name={icon} color={isOff ? 'inkMuted' : 'ink'} />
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
          <Text variant="support" weight="bold" color="onInk" maxFontSizeMultiplier={1.2}>
            {position + 1}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// The same in every state, so the words don't move when a row is picked.
const BORDER = 2;
export const ROW_HEIGHT = 64;

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.field,
    borderWidth: BORDER,
    borderColor: color.divider,
  },
  picked: { backgroundColor: color.paper, borderColor: color.ink },
  off: { backgroundColor: color.off, borderColor: color.off },
  touch: { ...StyleSheet.absoluteFill, borderRadius: radius.field - BORDER },
  touchPressed: { backgroundColor: color.paper },
  words: { flex: 1, paddingVertical: space.sm, paddingLeft: space.sm },
  // Room around the button, so a tap that just misses it doesn't remove the stop.
  moveSpace: { padding: space.sm },
  moveSpaceUnder: { alignSelf: 'flex-start', paddingLeft: 0 },
  badge: {
    width: size.icon,
    height: size.icon,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: color.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePicked: { backgroundColor: color.ink, borderColor: color.ink },
  badgeOff: { opacity: 0 },
});
