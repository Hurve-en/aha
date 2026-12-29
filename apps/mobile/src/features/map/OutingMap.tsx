import type { Outing } from '@aha/api';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, useAnimatedValue, View } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Credit, IconButton, Text, usePhoneLayout } from '../../components';
import type { Person } from '../../outing';
import { color, motion, radius, size, space } from '../../theme';
import { arrange, type Box } from './arrange';
import { insideSafeArea, pointsPerDegree, regionToFit, toNorthing, type MapSize, type Spot } from './camera';
import { personLabels } from './labels';
import { CREDIT_PADDING, creditBox, mapLayout, OPENED_BUTTON, type MapPlace } from './mapLayout';
import { NumberPinMarker } from './NumberPinMarker';
import { MAX_PIN_TEXT_SCALE, numberPins } from './numberPins';
import { PersonMarker } from './PersonMarker';

export type OutingMapProps = {
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** All results, best first, or the opened one. */
  shown: Outing[] | Outing;
  /** The bigger map fills the screen, and shows everyone's time to an opened outing. */
  isBig: boolean;
  onToggleSize: () => void;
};

/** Fills the space it is given. The cards and the opened outing say everything the pins say. */
export function OutingMap({ people, shown, isBig, onToggleSize }: OutingMapProps) {
  const insets = useSafeAreaInsets();
  const { isStacked, isCompact } = usePhoneLayout();
  const [mapSize, setMapSize] = useState<MapSize | null>(null);
  const canFit = mapSize && mapSize.width > 0 && mapSize.height > 0;
  const isOpened = !Array.isArray(shown);
  const hasTimes = isBig && isOpened;
  const place: MapPlace = isBig ? 'big' : isOpened ? 'opened' : 'results';
  const notes = (
    <>
      {hasTimes ? <Text variant="label">Minutes without traffic</Text> : null}
      <Credit />
    </>
  );

  return (
    <View style={styles.whole}>
      <View testID="outing-map-space" style={styles.space} onLayout={({ nativeEvent }) => setMapSize(nativeEvent.layout)}>
        {canFit ? <PinnedMap people={people} shown={shown} place={place} mapSize={mapSize} /> : null}
        {/* Without this, Apple Maps takes the back swipe as a drag. */}
        {isBig ? null : <View testID="back-swipe-edge" collapsable={false} style={styles.backSwipeEdge} />}
        {canFit && !isStacked ? (
          <View testID="credit" pointerEvents="box-none" style={[styles.over, mapLayout(place, mapSize, insets, isCompact).credit]}>
            {notes}
          </View>
        ) : null}
        {isBig ? (
          <View pointerEvents="box-none" style={[styles.topButtons, { top: insets.top + space.xs }]}>
            <IconButton icon="chevron-left" label="Back" background="ground" onPress={onToggleSize} />
            <IconButton icon="arrow-collapse" label={isOpened ? 'Back to the outing' : 'Back to the list'} background="ground" onPress={onToggleSize} />
          </View>
        ) : (
          <View style={isOpened ? styles.openedButton : styles.resultsButton}>
            <IconButton small icon="arrow-expand" label="Show a bigger map" background="ground" onPress={onToggleSize} />
          </View>
        )}
      </View>
      {/* Very large text would cover the pins. */}
      {isStacked ? <View style={[styles.under, { paddingBottom: insets.bottom + space.sm }]}>{notes}</View> : null}
    </View>
  );
}

/** Smaller changes come from moving the map, not from zooming. */
const ZOOM_TOLERANCE = 0.01;
const CREDIT_LINES = 2;

type PinnedMapProps = Pick<OutingMapProps, 'people' | 'shown'> & { place: MapPlace; mapSize: MapSize };

function PinnedMap({ people, shown, place, mapSize }: PinnedMapProps) {
  const insets = useSafeAreaInsets();
  const { fontScale, isStacked, isCompact } = usePhoneLayout();
  const { edge, safeArea, covered, credit, legalRight } = mapLayout(place, mapSize, insets, isCompact);
  const opened = Array.isArray(shown) ? null : shown;
  const isBig = place === 'big';
  const stops = opened ? opened.stops : (shown as Outing[]).flatMap((outing) => outing.stops.slice(0, 1));
  const target = regionToFit([...people.map(({ origin }) => origin), ...stops], mapSize, edge);
  /** Changes only when the map should show something else. */
  const shot = JSON.stringify(target);

  const asked = Platform.OS === 'ios' ? insideSafeArea(target, mapSize, safeArea) : target;
  const [initialRegion] = useState(asked);
  const [isReady, setIsReady] = useState(false);
  const map = useCamera(asked, shot, isReady);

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

  const creditLines = CREDIT_LINES + (isBig && opened ? 1 : 0);
  const creditArea = isStacked ? null : creditBox(credit, mapSize, creditLines, fontScale);
  // After zooming, nobody knows where the buttons are on the map.
  const isAtTarget = zoom === targetZoom;
  const faceSize = isBig ? size.faceMapBig : size.faceMap;
  const allLabels = personLabels(people, opened, zoom).map((label) => (isBig ? label : { ...label, time: null }));
  const { labels, pins } = arrange(allLabels, numberPins(shown, zoom), {
    toPoint: toPointIn(target, zoom),
    covered: isAtTarget ? [...covered, ...(creditArea ? [creditArea] : [])] : [],
    bounds: isAtTarget ? edgesOf(mapSize) : null,
    faceSize,
    textScale: Math.min(Math.max(fontScale, 1), MAX_PIN_TEXT_SCALE),
  });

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
        // In an opened outing, a drag scrolls the page.
        scrollEnabled={place !== 'opened'}
        appleLogoInsets={{ top: 0, right: 0, left: credit.left, bottom: creditArea ? mapSize.height - creditArea.top + space.xs : space.xs }}
        legalLabelInsets={{ top: 0, right: legalRight, left: 0, bottom: isStacked ? space.xs : credit.bottom }}
        onMapReady={() => setIsReady(true)}
        onRegionChangeComplete={updateZoom}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {labels.map((label, index) => (
          <PersonMarker key={label.key} label={label} index={index} faceSize={faceSize} />
        ))}
        {pins.map((pin) => (
          <NumberPinMarker key={pin.key} pin={pin} />
        ))}
      </MapView>
      <PlainCover isGone={isReady} />
    </>
  );
}

/** Points from the top left corner of a region. */
function toPointIn({ latitude, longitude, latitudeDelta, longitudeDelta }: Region, zoom: number) {
  const top = toNorthing(latitude + latitudeDelta / 2);
  const left = longitude - longitudeDelta / 2;
  return ({ lat, lon }: Spot) => ({ x: (lon - left) * zoom, y: (top - toNorthing(lat)) * zoom });
}

const edgesOf = ({ width, height }: MapSize): Box => ({ left: 0, right: width, top: 0, bottom: height });

/** Moves the map only when the shot changes, so it never pulls back a map the user moved. */
function useCamera(asked: Region, shot: string, isReady: boolean) {
  const map = useRef<MapView>(null);
  const shown = useRef(shot);

  useEffect(() => {
    if (!isReady || shown.current === shot) return;
    let isLatest = true;
    AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      if (!isLatest) return;
      shown.current = shot;
      map.current?.animateToRegion(asked, isReduced ? 0 : motion.mapCamera);
    });
    return () => {
      isLatest = false;
    };
  }, [isReady, shot, asked]);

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

const styles = StyleSheet.create({
  whole: { flex: 1 },
  space: { flex: 1, backgroundColor: color.mapSea },
  fill: StyleSheet.absoluteFill,
  plain: { backgroundColor: color.mapSea },
  backSwipeEdge: { position: 'absolute', top: 0, bottom: 0, left: 0, width: space.xl },
  // White, because a map that is dragged can bring a pin under it.
  over: {
    position: 'absolute',
    paddingHorizontal: CREDIT_PADDING.side,
    paddingVertical: CREDIT_PADDING.top,
    borderRadius: radius.badge,
    backgroundColor: color.ground,
  },
  under: { gap: space.xs, paddingHorizontal: space.edge, paddingTop: space.sm, backgroundColor: color.ground },
  topButtons: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between' },
  resultsButton: { position: 'absolute', right: space.lg, bottom: size.sheetOverlap + space.sm },
  openedButton: { position: 'absolute', top: OPENED_BUTTON, right: OPENED_BUTTON },
});
