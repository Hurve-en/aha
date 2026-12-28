import { useEffect } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Face, IconButton, Text, usePhoneLayout, useReduceMotion } from '../../components';
import { color, motion, radius, size, space } from '../../theme';

const CARDS = [150, 88, 88, 88];
const MOST_BIG_FACES = 5;
const BIG_FACE = 58;

/** The group on lilac, and the shapes of the cards without numbers, because nobody knows yet how many will fit. */
export function Loading({ title, peopleCount, onBack }: { title: string; peopleCount: number; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { isCompact, isStacked } = usePhoneLayout();
  const mapHeight = isCompact ? size.resultsMapCompact : size.resultsMap;
  return (
    <View style={styles.screen}>
      <View style={[styles.group, { paddingTop: insets.top + space.xs }, !isStacked && { minHeight: mapHeight }]}>
        <IconButton icon="chevron-left" label="Back" background="ground" onPress={onBack} />
        {isStacked ? null : <HoppingFaces count={peopleCount} />}
      </View>
      <View style={styles.sheet}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="support" weight="bold" accessibilityLiveRegion="polite">
          Checking how far everyone travels
        </Text>
        <View style={styles.cards} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {CARDS.map((height, index) => (
            <View key={index} style={[styles.card, { height }]}>
              <View style={styles.line}>
                <View style={[styles.shape, styles.name]} />
                <View style={[styles.shape, styles.time, { height: index === 0 ? size.minTouch : size.badge }]} />
              </View>
              <View style={[styles.shape, styles.price]} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const HOP = motion.hop / motion.hopLoop;
const HOP_HEIGHT = 12;
/** Up and down like a jump: quick at the ground, slow at the top. */
const JUMP = [0, 0.75, 1, 0.75, 0];

/** The faces take turns. With Reduce Motion on, they stand still. */
function HoppingFaces({ count }: { count: number }) {
  const isReduced = useReduceMotion();
  const loop = useAnimatedValue(0);

  useEffect(() => {
    if (isReduced) return;
    const hops = Animated.loop(
      Animated.timing(loop, { toValue: 1, duration: motion.hopLoop, easing: Easing.linear, useNativeDriver: true }),
    );
    hops.start();
    return () => {
      hops.stop();
      loop.setValue(0);
    };
  }, [isReduced, loop]);

  const hopOf = (index: number) => {
    const start = count > 1 ? (index * (1 - HOP)) / (count - 1) : 0;
    return loop.interpolate({
      inputRange: JUMP.map((_height, step) => start + (step / (JUMP.length - 1)) * HOP),
      outputRange: JUMP.map((height) => -HOP_HEIGHT * height),
      extrapolate: 'clamp',
    });
  };
  return (
    <View style={styles.faces}>
      {Array.from({ length: count }, (_, index) => (
        <Animated.View key={index} style={{ transform: [{ translateY: hopOf(index) }] }}>
          <Face index={index} size={count > MOST_BIG_FACES ? size.faceLine : BIG_FACE} on="lilac" />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.lilac },
  group: { justifyContent: 'space-between', gap: space.lg, paddingHorizontal: space.lg, paddingBottom: size.sheetOverlap + space.edge },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  sheet: {
    flex: 1,
    overflow: 'hidden',
    marginTop: -size.sheetOverlap,
    paddingHorizontal: space.edge,
    paddingTop: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: color.paper,
  },
  cards: { gap: 7, marginHorizontal: -space.sm, paddingTop: space.md },
  card: { gap: 10, padding: 14, borderRadius: radius.card, backgroundColor: color.ground },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shape: { borderRadius: radius.badge, backgroundColor: color.off },
  name: { width: '52%', height: 18 },
  time: { width: 64 },
  price: { width: '40%', height: 14 },
});
