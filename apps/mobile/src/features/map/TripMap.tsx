import type { Origin, SuggestedPlace } from '@aha/api';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, useAnimatedValue, View } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Credit } from '../../components';
import { color, motion, space } from '../../theme';
import { pointsPerDegree, regionToFit, type MapSize } from './camera';
import { personLabels } from './labels';
import { PersonPin } from './PersonPin';
import { PlacePin } from './PlacePin';

export type MapPerson = { name: string; origin: Origin };

export type TripMapProps = {
  /** In the same order as each place's `trips`. */
  people: MapPerson[];
  /** Fairest first. A pin's number is its position, starting at 1. */
  places: SuggestedPlace[];
  chosenPlaceId: string | null;
  /** Height in points that the evidence covers at the bottom, or 0. Pins must fit above it. */
  coveredBottom: number;
};

/** Smaller changes come from moving the map, not from zooming. */
const ZOOM_TOLERANCE = 0.01;

/** Fills the space it is given. The list and the evidence say everything the pins say. */
export function TripMap(props: TripMapProps) {
  const [mapSize, setMapSize] = useState<MapSize | null>(null);
  const canFit = mapSize && mapSize.width > 0 && mapSize.height > 0 && props.people.length + props.places.length > 0;
  return (
    <View testID="map-space" style={styles.space} onLayout={({ nativeEvent }) => setMapSize(nativeEvent.layout)}>
      {canFit ? <PinnedMap {...props} mapSize={mapSize} /> : null}
      <View pointerEvents="box-none" style={styles.credit}>
        <Credit />
      </View>
    </View>
  );
}

function PinnedMap({ people, places, chosenPlaceId, coveredBottom, mapSize }: TripMapProps & { mapSize: MapSize }) {
  const insets = useSafeAreaInsets();
  const hiddenBottom = Math.max(coveredBottom, insets.bottom);
  const chosen = places.find(({ id }) => id === chosenPlaceId) ?? null;
  const spots = [...people.map(({ origin }) => origin), ...(chosen ? [chosen] : places)];
  const target = regionToFit(spots, mapSize, hiddenBottom);

  const [initialRegion] = useState(target);
  const [isReady, setIsReady] = useState(false);
  const map = useCamera({ region: target, chosenPlaceId }, isReady);
  const [zoom, setZoom] = useState(pointsPerDegree(target, mapSize.width));

  const updateZoom = (region: Region) => {
    if (!(region.longitudeDelta > 0)) return;
    const next = pointsPerDegree(region, mapSize.width);
    setZoom((current) => (Math.abs(next / current - 1) < ZOOM_TOLERANCE ? current : next));
  };
  const aboveCovered = { top: 0, right: 0, bottom: hiddenBottom + space.xs, left: 0 };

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
        appleLogoInsets={aboveCovered}
        legalLabelInsets={aboveCovered}
        onMapReady={() => setIsReady(true)}
        onRegionChangeComplete={updateZoom}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {personLabels(people, chosen, zoom).map((label) => (
          <PersonPin key={label.key} label={label} />
        ))}
        {places.map((place, index) => (
          <PlacePin
            key={place.id}
            place={place}
            number={index + 1}
            look={!chosen ? 'normal' : place === chosen ? 'chosen' : 'other'}
          />
        ))}
      </MapView>
      <PlainCover isGone={isReady} />
    </>
  );
}

type Shot = { region: Region; chosenPlaceId: string | null };

/** Moves the map only when what it should show changes, so it never pulls back a map the user moved. */
function useCamera(target: Shot, isReady: boolean) {
  const map = useRef<MapView>(null);
  const shown = useRef(target);

  useEffect(() => {
    if (!isReady || isSameShot(shown.current, target)) return;
    let isLatest = true;
    AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      if (!isLatest) return;
      shown.current = target;
      map.current?.animateToRegion(target.region, isReduced ? 0 : motion.mapCamera);
    });
    return () => {
      isLatest = false;
    };
  }, [isReady, target]);

  return map;
}

const isSameShot = (a: Shot, b: Shot) =>
  a.chosenPlaceId === b.chosenPlaceId &&
  a.region.latitude === b.region.latitude &&
  a.region.longitude === b.region.longitude &&
  a.region.latitudeDelta === b.region.latitudeDelta &&
  a.region.longitudeDelta === b.region.longitudeDelta;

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
  space: { flex: 1, backgroundColor: color.mapSea },
  fill: StyleSheet.absoluteFill,
  plain: { backgroundColor: color.mapSea },
  credit: { position: 'absolute', top: 0, left: 0, right: 0, padding: space.sm },
});
