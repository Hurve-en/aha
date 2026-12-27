import type { Outing } from '@aha/api';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, useAnimatedValue, useWindowDimensions, View } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Credit, Icon } from '../../components';
import type { Person } from '../../outing';
import { color, motion, radius, size, space } from '../../theme';
import { AreaPin } from './AreaPin';
import { areaLabels, arrangeLabels, frameOf } from './areaLabels';
import { pointsPerDegree, regionToFit, type MapSize, type Spot } from './camera';
import { NumberPinMarker } from './NumberPinMarker';
import { MAX_PIN_TEXT_SCALE, numberPins } from './numberPins';

export type OutingMapProps = {
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** Best first. A square pin's number is its position, starting at 1. */
  outings: Outing[];
  /** The id of the chosen outing's first stop, which is different in every outing. */
  chosenId: string | null;
  /** The bigger map shows everyone's time, the small one only the longest. */
  isBig: boolean;
  onToggleSize: () => void;
};

/** Fills the space it is given, down to the screen's edge. The list and the evidence say everything the pins say. */
export function OutingMap(props: OutingMapProps) {
  const [mapSize, setMapSize] = useState<MapSize | null>(null);
  const isLargeText = useWindowDimensions().fontScale > 1;
  const canFit = mapSize && mapSize.width > 0 && mapSize.height > 0 && props.people.length + props.outings.length > 0;
  return (
    <View style={styles.whole}>
      {/* Larger text can wrap, and would then cover pins or run under the button. */}
      {isLargeText ? <View style={styles.creditAbove}><Credit /></View> : null}
      <View testID="outing-map-space" style={styles.space} onLayout={({ nativeEvent }) => setMapSize(nativeEvent.layout)}>
        {canFit ? <PinnedMap {...props} mapSize={mapSize} /> : null}
        {/* Without this, Apple Maps takes the back swipe as a drag. */}
        <View testID="back-swipe-edge" collapsable={false} style={styles.backSwipeEdge} />
        {isLargeText ? null : <View pointerEvents="box-none" style={styles.creditOver}><Credit /></View>}
        <SizeButton isBig={props.isBig} onPress={props.onToggleSize} />
      </View>
    </View>
  );
}

function SizeButton({ isBig, onPress }: { isBig: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isBig ? 'Back to the list' : 'Show a bigger map'}
      onPress={onPress}
      style={({ pressed }) => [styles.sizeButton, pressed && styles.pressed]}
    >
      <Icon name={isBig ? 'arrow-collapse' : 'arrow-expand'} />
    </Pressable>
  );
}

/** Smaller changes come from moving the map, not from zooming. */
const ZOOM_TOLERANCE = 0.01;

function PinnedMap({ people, outings, chosenId, isBig, mapSize }: OutingMapProps & { mapSize: MapSize }) {
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const chosen = outings.find(({ stops }) => stops[0]?.id === chosenId) ?? null;
  const stops = chosen ? chosen.stops : outings.flatMap((outing) => outing.stops.slice(0, 1));
  const target = fitBesideButton([...people.map(({ origin }) => origin), ...stops], mapSize, bottom);
  /** Changes only when the map should show something else. */
  const shot = JSON.stringify([chosenId, target]);

  const [initialRegion] = useState(target);
  const [isReady, setIsReady] = useState(false);
  const map = useCamera(target, shot, isReady);

  const targetZoom = pointsPerDegree(target, mapSize.width);
  const [userZoom, setUserZoom] = useState<{ shot: string; zoom: number } | null>(null);
  const zoom = userZoom?.shot === shot ? userZoom.zoom : targetZoom;
  const updateZoom = ({ longitudeDelta }: Region) => {
    if (!(longitudeDelta > 0)) return;
    const next = mapSize.width / longitudeDelta;
    const isAt = (other: number) => Math.abs(next / other - 1) < ZOOM_TOLERANCE;
    if (isAt(targetZoom)) setUserZoom(null);
    else if (!isAt(zoom)) setUserZoom({ shot, zoom: next });
  };

  const pins = numberPins(outings, chosen, zoom);
  const labels = arrangeLabels(areaLabels(people, chosen, isBig, zoom), pins, {
    pointsPerDegree: zoom,
    frame: zoom === targetZoom ? frameOf(target, zoom, bottom) : null,
    textScale: Math.min(Math.max(fontScale, 1), MAX_PIN_TEXT_SCALE),
  });
  const aboveHomeIndicator = { top: 0, right: 0, bottom: bottom + space.xs, left: 0 };

  return (
    <>
      <MapView
        ref={map}
        style={styles.fill}
        mapType="mutedStandard"
        initialRegion={initialRegion}
        showsPointsOfInterests={false}
        rotateEnabled={false}
        pitchEnabled={false}
        appleLogoInsets={aboveHomeIndicator}
        legalLabelInsets={aboveHomeIndicator}
        onMapReady={() => setIsReady(true)}
        onRegionChangeComplete={updateZoom}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {labels.map((label, index) => (
          <AreaPin key={label.key} label={label} index={index} />
        ))}
        {pins.map((pin) => (
          <NumberPinMarker key={pin.key} pin={pin} />
        ))}
      </MapView>
      <PlainCover isGone={isReady} />
    </>
  );
}

/** Extra space at both sides, so a number in the top corner is clear of the size button. */
const BESIDE_BUTTON = 20;

function fitBesideButton(spots: Spot[], { width, height }: MapSize, coveredBottom: number): Region {
  const innerWidth = width - 2 * BESIDE_BUTTON;
  const region = regionToFit(spots, { width: innerWidth, height }, coveredBottom);
  return { ...region, longitudeDelta: (region.longitudeDelta * width) / innerWidth };
}

/** Moves the map only when the shot changes, so it never pulls back a map the user moved. */
function useCamera(target: Region, shot: string, isReady: boolean) {
  const map = useRef<MapView>(null);
  const shown = useRef(shot);

  useEffect(() => {
    if (!isReady || shown.current === shot) return;
    let isLatest = true;
    AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      if (!isLatest) return;
      shown.current = shot;
      map.current?.animateToRegion(target, isReduced ? 0 : motion.mapCamera);
    });
    return () => {
      isLatest = false;
    };
  }, [isReady, shot, target]);

  return map;
}

/** A plain background until the map can draw, then it fades away. */
function PlainCover({ isGone }: { isGone: boolean }) {
  const opacity = useAnimatedValue(1);

  useEffect(() => {
    if (!isGone) return;
    const fade = Animated.timing(opacity, { toValue: 0, duration: motion.fade, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [isGone, opacity]);

  return <Animated.View pointerEvents="none" style={[styles.fill, styles.plain, { opacity }]} />;
}

const BUTTON_ROOM = size.minTouch + 2 * space.sm;

const styles = StyleSheet.create({
  whole: { flex: 1 },
  space: { flex: 1, backgroundColor: color.mapSea },
  fill: StyleSheet.absoluteFill,
  plain: { backgroundColor: color.mapSea },
  backSwipeEdge: { position: 'absolute', top: 0, bottom: 0, left: 0, width: space.xl },
  creditOver: { position: 'absolute', top: space.xs, left: space.sm, right: BUTTON_ROOM },
  creditAbove: { minHeight: size.minTouch, justifyContent: 'center', paddingHorizontal: space.sm, backgroundColor: color.surface },
  sizeButton: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: size.minTouch,
    height: size.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceMuted },
});
