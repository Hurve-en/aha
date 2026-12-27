import { useEffect } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View, type ViewStyle } from 'react-native';

import { color, motion, radius, size, space } from '../../theme';
import { ListTop } from './ListTop';
import { RowShape } from './RowShape';
import { useMapHeight } from './useMapHeight';
import { useReduceMotion } from './useReduceMotion';

const FAINTEST = 0.55;
const ROWS = [1, 2, 3, 4, 5];

/** The shapes of the rows and the map, without numbers, because nobody knows yet how many will fit. */
export function LoadingRows({ stopCount }: { stopCount: number }) {
  const opacity = useAnimatedValue(1);
  const reduceMotion = useReduceMotion();
  const mapHeight = useMapHeight();

  useEffect(() => {
    if (reduceMotion) return;
    const fadeTo = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: motion.pulse / 2,
        easing: Easing.bezier(...motion.easeOut),
        useNativeDriver: true,
      });
    const pulse = Animated.loop(Animated.sequence([fadeTo(FAINTEST), fadeTo(1)]));
    pulse.start();
    return () => {
      pulse.stop();
      opacity.setValue(1);
    };
  }, [opacity, reduceMotion]);

  const shape = (style: ViewStyle, key?: number) => (
    <Animated.View key={key} style={[styles.shape, style, { opacity }]} />
  );

  return (
    <>
      <ListTop why="Checking how far everyone travels" stopCount={stopCount} />
      <View style={styles.rows} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {ROWS.map((row) => (
          <RowShape
            key={row}
            stopCount={stopCount}
            number={shape(styles.number)}
            time={
              <View style={styles.time}>
                {shape(styles.bigNumber)}
                {shape(styles.owner)}
              </View>
            }
          >
            {ROWS.slice(0, stopCount).map((stop) => shape(styles.name, stop))}
            {shape(styles.price)}
          </RowShape>
        ))}
      </View>
      {mapHeight ? <View style={[styles.map, { height: mapHeight }]} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  rows: { flex: 1, overflow: 'hidden' },
  shape: { backgroundColor: color.line, borderRadius: radius.tag },
  number: { width: size.placePin, height: size.placePin },
  name: { width: '85%', height: 14, marginTop: space.xs },
  price: { width: '60%', height: 12, marginTop: space.xs },
  time: { alignItems: 'flex-end', gap: space.sm },
  bigNumber: { width: 72, height: 28 },
  owner: { width: 56, height: 12 },
  map: { backgroundColor: color.mapSea },
});
