import { useEffect } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View, type ViewStyle } from 'react-native';

import { Icon, Text } from '../../components';
import { color, motion, radius, space } from '../../theme';
import { ColumnTitles } from './ColumnTitles';
import { PlaceNumber, RowShape } from './RowShape';
import { useReduceMotion } from './useReduceMotion';

const FAINTEST = 0.55;

export function LoadingRows() {
  const opacity = useAnimatedValue(1);
  const reduceMotion = useReduceMotion();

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

  const shape = (style: ViewStyle) => <Animated.View style={[styles.shape, style, { opacity }]} />;

  return (
    <View style={styles.screen}>
      <ColumnTitles />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[1, 2, 3].map((number) => (
          <RowShape
            key={number}
            number={<PlaceNumber number={number} />}
            time={
              <View style={styles.time}>
                {shape(styles.bigNumber)}
                {shape(styles.owner)}
              </View>
            }
          >
            {shape(styles.name)}
            {shape(styles.support)}
          </RowShape>
        ))}
      </View>
      <View style={styles.mapSpace}>
        <Icon name="map-outline" color="inkMuted" />
        <Text color="inkMuted" accessibilityLiveRegion="polite">
          Checking how far everyone travels
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1 },
  shape: { backgroundColor: color.line, borderRadius: radius.tag },
  name: { width: '85%', height: 16 },
  support: { width: '60%', height: 12, marginTop: space.xs },
  time: { alignItems: 'flex-end', gap: space.sm },
  bigNumber: { width: 72, height: 28 },
  owner: { width: 56, height: 12 },
  mapSpace: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
    backgroundColor: color.surfaceMuted,
  },
});
