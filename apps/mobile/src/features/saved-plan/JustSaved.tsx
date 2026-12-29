import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Face, hopsOf, kick, useReduceMotion } from '../../components';
import { motion, size, space } from '../../theme';

const HOP_HEIGHT = 12;
const JOY_MS = 1200;

/** Everyone in the plan is glad for a moment, then they stand still. With Reduce Motion they only smile. */
export function JustSaved({ peopleCount }: { peopleCount: number }) {
  const isReduced = useReduceMotion();
  const [hops] = useState(() => Array.from({ length: peopleCount }, () => new Animated.Value(0)));
  const [isGlad, setIsGlad] = useState(true);

  useEffect(() => {
    const calmDown = setTimeout(() => setIsGlad(false), JOY_MS);
    return () => clearTimeout(calmDown);
  }, []);

  useEffect(() => {
    if (isReduced) return;
    hops.forEach((hop, index) => kick(hop, 1, index * motion.barStagger));
    return () => hops.forEach((hop) => hop.stopAnimation());
  }, [hops, isReduced]);

  return (
    <View testID="just-saved" style={styles.faces} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {hops.map((hop, index) => (
        <Animated.View key={index} style={{ transform: [{ translateY: hopsOf(hop, HOP_HEIGHT) }] }}>
          <Face index={index} size={size.faceRow} mood={isGlad ? 'joy' : undefined} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xs, paddingTop: space.md },
});
