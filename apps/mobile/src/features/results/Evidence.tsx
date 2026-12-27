import type { SuggestedPlace } from '@aha/api';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  useAnimatedValue,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, Text } from '../../components';
import { color, motion, radius, size, space } from '../../theme';
import { TripTime } from './TripTime';
import { usePhoneLayout } from './usePhoneLayout';
import { useReduceMotion } from './useReduceMotion';
import { fairnessWords, personTrips, spokenPersonTrip, type Person, type PersonTrip } from './words';

const PER_LINE = 5;
const SCROLLING_TILE = 61;
/** Taller than the panel can be, so it starts out of sight before its real height is known. */
const HEIGHT_BEFORE_LAYOUT = 400;

type EvidenceProps = {
  places: SuggestedPlace[];
  people: Person[];
  /** Null slides the panel away. */
  chosenPlaceId: string | null;
  /** The last height it reported, or 0. */
  height: number;
  onHeightChange: (height: number) => void;
  onClose: () => void;
};

/** Everyone's trip to the chosen place. Covers the bottom of the map, or sits in the page when text is large. */
export function Evidence({ places, people, chosenPlaceId, height, onHeightChange, onClose }: EvidenceProps) {
  const isOpen = chosenPlaceId !== null;
  // Keeps the last place on screen while the panel slides away.
  const [shownId, setShownId] = useState(chosenPlaceId);
  if (isOpen && shownId !== chosenPlaceId) setShownId(chosenPlaceId);

  const progress = useAnimatedValue(0);
  const words = useRef<ComponentRef<typeof View>>(null);
  const { isLargeText: isInPage } = usePhoneLayout();
  const slides = !useReduceMotion() && !isInPage;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: isOpen ? 1 : 0,
      duration: slides ? (isOpen ? motion.evidenceIn : motion.evidenceOut) : motion.fade,
      easing: Easing.bezier(...motion.easeOut),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (!isOpen) setShownId(null);
      else if (words.current) AccessibilityInfo.sendAccessibilityEvent(words.current, 'focus');
    });
    return () => animation.stop();
  }, [chosenPlaceId, isOpen, progress, slides]);

  const index = places.findIndex(({ id }) => id === shownId);
  const place = places[index];
  if (!place) return null;

  const trips = personTrips(place, people);
  const hiddenOffset = height || HEIGHT_BEFORE_LAYOUT;
  const movement = slides
    ? { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [hiddenOffset, 0] }) }] }
    : { opacity: progress };

  return (
    <Animated.View
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
      pointerEvents={isOpen ? 'auto' : 'none'}
      onLayout={({ nativeEvent }) => onHeightChange(nativeEvent.layout.height)}
      style={[isInPage ? styles.inPage : [styles.overMap, { paddingBottom: insets.bottom + space.sm }], movement]}
    >
      <View style={styles.top}>
        <View ref={words} accessible style={styles.words}>
          <FairnessWords {...fairnessWords(places, index, trips)} />
        </View>
        <IconButton icon="close" label="Close trip times" onPress={onClose} />
      </View>
      <Tiles trips={trips} longest={place.longest_trip_minutes} />
    </Animated.View>
  );
}

function FairnessWords({ title, detail, ferry }: ReturnType<typeof fairnessWords>) {
  const { isCompact } = usePhoneLayout();
  const second = isCompact ? null : (ferry ?? detail);
  return (
    <>
      <Text variant="evidenceTitle">{isCompact ? (ferry ?? title) : title}</Text>
      {second ? (
        <Text variant="support" color="inkMuted">
          {second}
        </Text>
      ) : null}
    </>
  );
}

function Tiles({ trips, longest }: { trips: PersonTrip[]; longest: number }) {
  const { width, isCompact, isLargeText } = usePhoneLayout();
  const scrolls = isCompact && !isLargeText && trips.length > PER_LINE;
  const lineWidth = width - 2 * space.md;
  const tileWidth = isLargeText
    ? lineWidth
    : scrolls
      ? SCROLLING_TILE
      : Math.floor((lineWidth - (PER_LINE - 1) * space.xs) / PER_LINE);
  const perLine = isLargeText ? 1 : scrolls ? trips.length : PER_LINE;
  // A whole line of tiles gets the extra text line, so its bars stay level.
  const hasAreaLine = (index: number) => {
    const start = index - (index % perLine);
    return trips.slice(start, start + perLine).some(({ person }) => person.sharesName);
  };

  const tiles = trips.map((trip, index) => (
    <PersonTile key={index} trip={trip} longest={longest} width={tileWidth} hasAreaLine={hasAreaLine(index)} />
  ));
  return scrolls ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
      {tiles}
    </ScrollView>
  ) : (
    <View style={[styles.tiles, styles.wraps]}>{tiles}</View>
  );
}

type PersonTileProps = { trip: PersonTrip; longest: number; width: number; hasAreaLine: boolean };

function PersonTile({ trip, longest, width, hasAreaLine }: PersonTileProps) {
  const { person, minutes, isLongest, needs_ferry } = trip;
  const share = longest > 0 ? minutes / longest : 0;
  return (
    <View
      accessible
      accessibilityLabel={spokenPersonTrip(trip)}
      style={[styles.tile, { width }, isLongest && styles.tileLongest]}
    >
      <View style={styles.name}>
        {needs_ferry ? <Icon name="ferry" color="ferry" small /> : null}
        <Text variant="label" color={isLongest ? 'person' : 'inkMuted'} numberOfLines={1} style={styles.nameText}>
          {person.name}
        </Text>
      </View>
      {hasAreaLine ? (
        <Text variant="label" weight="medium" color="inkMuted" numberOfLines={1}>
          {person.sharesName ? person.origin.name : ''}
        </Text>
      ) : null}
      <TripTime minutes={minutes} size="tile" color={isLongest ? 'person' : 'ink'} />
      <View style={styles.track}>
        <View style={[styles.bar, isLongest && styles.barLongest, { width: `${share * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overMap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    boxShadow: '0 -2px 12px rgba(20, 32, 27, 0.14)',
  },
  inPage: { paddingBottom: space.md, backgroundColor: color.surface },
  top: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.lg, paddingBottom: space.xs },
  words: { flex: 1, paddingTop: space.md },
  tiles: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.md },
  wraps: { flexWrap: 'wrap' },
  tile: { minHeight: size.personTile, paddingHorizontal: 6, paddingVertical: space.xs, borderRadius: radius.small },
  tileLongest: { backgroundColor: color.personTint },
  name: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  nameText: { flexShrink: 1 },
  track: { height: 4, marginTop: 3, borderRadius: radius.full, backgroundColor: color.line, overflow: 'hidden' },
  bar: { height: 4, borderRadius: radius.full, backgroundColor: color.inkMuted },
  barLongest: { backgroundColor: color.person },
});
