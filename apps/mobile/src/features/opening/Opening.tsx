import { usePathname } from 'expo-router';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useAnimatedValue, useWindowDimensions, View } from 'react-native';

import { afterDrawing, inTurn, type FooterSheet } from '../../components';
import { color, motion } from '../../theme';
import { Friends, OPENING_MS } from './Friends';
import { track } from './track';

/** With Reduce Motion the still logo stays this long, so that it isn't only a flash. */
const STILL_MS = 300;

/** When Home's sheet starts to rise. */
const SHEET_MS = 540;

/** `moving` is the opening, and `fading` is what Reduce Motion gets instead. */
type Stage = 'still' | 'moving' | 'fading' | 'over';

const OpeningContext = createContext<{ isOver: boolean; sheet: FooterSheet }>({ isOver: true, sheet: {} });

/** For Home: whether its faces may rise, and what its white sheet needs to come up in time for the friends to dive behind. */
export const useOpening = () => use(OpeningContext);

/**
 * Covers the app with the logo until it is ready, then plays the opening once. The app is under it from the start, and
 * a tap goes there at once. It only plays over Home, so a link to another screen opens that screen.
 */
export function Opening({ isReady, children }: { isReady: boolean; children: ReactNode }) {
  const screen = useWindowDimensions();
  const isHome = usePathname() === '/';
  const clock = useAnimatedValue(0);
  const opacity = useAnimatedValue(1);
  const [stage, setStage] = useState<Stage>('still');
  const [sheetHeight, setSheetHeight] = useState<number | null>(null);

  if (isReady && !isHome && stage !== 'over') setStage('over');

  useEffect(() => {
    if (!isReady || stage !== 'still') return;
    let isCurrent = true;
    const cancel = afterDrawing(async () => {
      const isReduced = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (isCurrent) setStage(isReduced ? 'fading' : 'moving');
    });
    return () => {
      isCurrent = false;
      cancel();
    };
  }, [isReady, stage]);

  useEffect(() => {
    if (stage !== 'moving' && stage !== 'fading') return;
    const animation =
      stage === 'moving'
        ? Animated.timing(clock, { toValue: 1, duration: OPENING_MS, easing: Easing.linear, useNativeDriver: true })
        : Animated.timing(opacity, { toValue: 0, ...inTurn(STILL_MS, motion.fade, Easing.linear), useNativeDriver: true });
    // Also when something stops it, because the app must never stay covered.
    animation.start(() => setStage('over'));
    return () => animation.stop();
  }, [clock, opacity, stage]);

  const isSheetMoving = stage === 'still' || stage === 'moving';
  const opening = useMemo(() => {
    const hiddenBy = sheetHeight ?? screen.height;
    const translateY = track(clock, OPENING_MS, [[0, hiddenBy], [SHEET_MS, hiddenBy], [740, 0, Easing.bezier(...motion.easeOut)]]);
    // It can grow while it is hidden, for example when Saved plans appears, and would then peek up.
    const sheetOpacity = track(clock, OPENING_MS, [[0, 0], [SHEET_MS, 0], [SHEET_MS + 1, 1]]);
    const sheet: FooterSheet = {
      onLayout: ({ nativeEvent }) => setSheetHeight(nativeEvent.layout.height),
      style: isSheetMoving && { opacity: sheetOpacity, transform: [{ translateY }] },
    };
    return { isOver: stage === 'over', sheet };
  }, [clock, isSheetMoving, screen.height, sheetHeight, stage]);

  return (
    <OpeningContext value={opening}>
      {isReady ? children : null}
      {stage === 'over' ? null : (
        <View
          testID="opening"
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onStartShouldSetResponder={() => true}
          onResponderGrant={() => isReady && setStage('over')}
        >
          {/* While the friends move it ends where Home's sheet starts, so that they disappear behind it. */}
          <Animated.View
            style={[
              styles.cover,
              { bottom: stage === 'moving' ? (sheetHeight ?? 0) : 0 },
              { opacity: stage === 'fading' ? opacity : track(clock, OPENING_MS, [[0, 1], [860, 1], [OPENING_MS, 0]]) },
            ]}
          >
            <Friends clock={clock} screen={screen} />
          </Animated.View>
        </View>
      )}
    </OpeningContext>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', backgroundColor: color.lilac },
});
