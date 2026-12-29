import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View } from 'react-native';

import { Face, inTurn, shortTime, Text, tripTime, usePhoneLayout, useReduceMotion } from '../../components';
import type { PersonTravel } from '../../outing';
import { color, motion, radius, size, space } from '../../theme';
import { spokenTravel, sumWords } from './words';

type TravelBarProps = {
  travel: PersonTravel;
  /** The longest total of the group, which fills the line. */
  longest: number;
  /** The same on every bar, so that they start in one line. */
  nameWidth: number;
  isAlone: boolean;
  /** Its place in the row of bars that grow one after another. Null when it doesn't grow. */
  growsAs: number | null;
};

const NAME_WIDTH = { min: 74, max: 120, perLetter: 9 };

/** Wide enough for the longest word, so an ordinary name only breaks between words. */
export function nameWidthFor(travels: PersonTravel[]): number {
  const words = travels.flatMap(({ person }) => `${person.name} ${person.sharesName ? person.origin.name : ''}`.split(/\s+/));
  const widest = Math.max(...words.map((word) => word.length)) * NAME_WIDTH.perLetter;
  return Math.min(NAME_WIDTH.max, Math.max(NAME_WIDTH.min, widest));
}

const MINUTES_WIDTH = 30;
const HOURS_WIDTH = 62;

/** The outing is still opening before this. */
const GROW_AFTER_MS = 120;
const GROW_MS = 300;

/** Slides the bar out from the left, face first. The part that is still out of the line is cut off. */
function useGrowth(growsAs: number | null) {
  const { width } = usePhoneLayout();
  const isReduced = useReduceMotion();
  const isStill = growsAs === null || isReduced;
  const [length, setLength] = useState(width);
  const growth = useAnimatedValue(isStill ? 1 : 0);

  useEffect(() => {
    if (isStill) {
      growth.setValue(1);
      return;
    }
    const growing = Animated.timing(growth, {
      toValue: 1,
      ...inTurn(GROW_AFTER_MS + growsAs * motion.barStagger, GROW_MS, Easing.bezier(...motion.easeOut)),
      useNativeDriver: true,
    });
    growing.start();
    return () => growing.stop();
  }, [growsAs, growth, isStill]);

  return { setLength, slide: { transform: [{ translateX: growth.interpolate({ inputRange: [0, 1], outputRange: [-length, 0] }) }] } };
}

/** How far one person travels. The solid part is their own trip, and the outlined part is shared between stops. */
export function TravelBar({ travel, longest, nameWidth, isAlone, growsAs }: TravelBarProps) {
  const { setLength, slide } = useGrowth(growsAs);
  const { fontScale, isStacked } = usePhoneLayout();
  const { person, toFirstStop, betweenMinutes, totalMinutes } = travel;
  const scale = Math.max(fontScale, 1);
  const hasHours = longest >= 60;
  const name = `${person.name}${toFirstStop.needs_ferry ? ' · ferry' : ''}`;
  // The bar and its solid part start as wide as a face, and share the rest by these amounts.
  const shareOfLongest = longest > 0 ? totalMinutes / longest : 1;
  const shareBetween = totalMinutes > 0 ? betweenMinutes / totalMinutes : 0;

  return (
    <View accessible accessibilityLabel={spokenTravel(travel, isAlone)} style={isStacked ? styles.stacked : styles.row}>
      <View style={!isStacked && { width: nameWidth * scale }}>
        <Text variant="support" weight="bold">
          {isStacked ? `${name}, ${tripTime(totalMinutes)}` : name}
        </Text>
        {person.sharesName ? (
          <Text variant="label" weight="medium">
            {person.origin.name}
          </Text>
        ) : null}
        {betweenMinutes > 0 ? (
          <Text variant="label" weight="medium">
            {sumWords(travel)}
          </Text>
        ) : null}
      </View>
      <View style={[styles.track, !isStacked && styles.fill]}>
        <View
          testID="bar"
          onLayout={({ nativeEvent }) => setLength(nativeEvent.layout.width)}
          style={[styles.line, { flexGrow: shareOfLongest }]}
        >
          <Animated.View testID="bar-slide" style={[styles.bar, slide]}>
            <View testID="own-trip" style={[styles.ownTrip, { flexGrow: 1 - shareBetween }]}>
              <Face index={person.position} size={size.faceBar} on="ink" />
            </View>
            <View style={{ flexGrow: shareBetween }} />
          </Animated.View>
        </View>
        <View style={{ flexGrow: 1 - shareOfLongest }} />
      </View>
      {isStacked ? null : (
        <Text variant="name" style={[styles.minutes, { width: (hasHours ? HOURS_WIDTH : MINUTES_WIDTH) * scale }]}>
          {hasHours ? tripTime(totalMinutes) : shortTime(totalMinutes)}
        </Text>
      )}
    </View>
  );
}

const FACE_END = size.bar + 2;

const styles = StyleSheet.create({
  row: { minHeight: size.barRow, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stacked: { gap: space.xs, paddingBottom: space.md },
  fill: { flex: 1 },
  track: { flexDirection: 'row' },
  line: { flexBasis: FACE_END, borderRadius: radius.full, overflow: 'hidden' },
  bar: {
    height: size.bar,
    flexDirection: 'row',
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: color.ink,
    backgroundColor: color.ground,
  },
  // Covers the bar's own outline.
  ownTrip: {
    flexBasis: FACE_END,
    height: size.bar,
    margin: -2,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 3,
    borderRadius: radius.full,
    backgroundColor: color.ink,
  },
  minutes: { textAlign: 'right', fontVariant: ['tabular-nums'] },
});
