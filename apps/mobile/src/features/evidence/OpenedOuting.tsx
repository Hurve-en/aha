import type { Outing } from '@aha/api';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Credit, Icon, IconButton, Link, Tag, Text, usePhoneLayout } from '../../components';
import { personTravels, priceWords, type Person } from '../../outing';
import { color, radius, size, space } from '../../theme';
import { OutingMap } from '../map/OutingMap';
import type { RouteLines } from '../map/routeLines';
import { TripTime } from '../results/TripTime';
import { changeMapApp, useMapApp } from './directions';
import { StopCard } from './StopCard';
import { nameWidthFor, TravelBar } from './TravelBar';
import { fairnessWords, ferryWords } from './words';

type OpenedOutingProps = {
  /** All results, best first, because the words compare this one with the others. */
  outings: Outing[];
  /** Which of `outings` is open. */
  index: number;
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** From `useRouteLines`, for the map. */
  lines: RouteLines | null;
  /** Its bars then grow. */
  isFirstTime: boolean;
  /** The row at the top, such as `CloseBar`. */
  top: ReactNode;
  /** The buttons that stay at the bottom. */
  buttons: ReactNode;
  onShowMap: () => void;
};

/** Everything about one outing, in the colour of its first stop. It fills the space it is given. */
export function OpenedOuting({ outings, index, people, lines, isFirstTime, top, buttons, onShowMap }: OpenedOutingProps) {
  const insets = useSafeAreaInsets();
  const { isStacked } = usePhoneLayout();
  const words = useRef<ComponentRef<typeof View>>(null);
  const outing = outings[index];
  const [firstStop] = outing?.stops ?? [];

  useEffect(() => {
    if (words.current) AccessibilityInfo.sendAccessibilityEvent(words.current, 'focus');
  }, []);

  if (!outing || !firstStop) return null;

  const { stops, longest_total_minutes: longest } = outing;
  const { sentence, details, spoken } = fairnessWords(outings, index, people);
  const travels = personTravels(outing, people);
  const ferry = ferryWords(outing, travels);
  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.xs, backgroundColor: color[firstStop.category] }]}>
      <View style={styles.top}>{top}</View>
      <ScrollView contentContainerStyle={styles.content}>
        <View ref={words} accessible accessibilityLabel={spoken} style={styles.words}>
          <View style={[styles.hero, isStacked && styles.stacked]}>
            <View style={styles.minutes}>
              <TripTime minutes={longest} variant="hero" />
            </View>
            <Text variant="name" style={!isStacked && styles.sentence}>
              {sentence}
            </Text>
          </View>
          {details.map((detail) => (
            <Text key={detail} variant="support">
              {detail}
            </Text>
          ))}
        </View>
        <View style={styles.bars}>
          {travels.map((travel, position) => (
            <TravelBar
              key={travel.person.position}
              travel={travel}
              longest={longest}
              nameWidth={nameWidthFor(travels)}
              isAlone={travels.length === 1}
              growsAs={isFirstTime ? position : null}
            />
          ))}
        </View>
        <Text variant="support" style={styles.traffic}>
          Without traffic. Daytime often takes about twice as long.
        </Text>
        <View style={styles.sheet}>
          {ferry ? (
            <View style={styles.ferry}>
              <Icon name="ferry" small />
              <Text variant="support" weight="bold" style={styles.fill}>
                {ferry}
              </Text>
            </View>
          ) : null}
          {stops.map((stop, position) => (
            <StopCard key={stop.id} outing={outing} index={position} />
          ))}
          <MapAppLine />
          <View style={styles.price}>
            <Text variant="support" color="inkMuted">
              Fares not included
            </Text>
            <Text variant="name" accessibilityLabel={priceWords(outing).spoken}>
              {priceWords(outing).text}
            </Text>
          </View>
          {isStacked ? (
            <>
              <Button label="Show the map" kind="second" onPress={onShowMap} />
              <Credit />
            </>
          ) : (
            <View style={styles.map}>
              <OutingMap people={people} shown={outing} lines={lines} isBig={false} onToggleSize={onShowMap} />
            </View>
          )}
        </View>
      </ScrollView>
      <View style={[styles.buttons, { paddingBottom: insets.bottom + space.sm }]}>{buttons}</View>
    </View>
  );
}

/** Which app Directions opens, once for all the stops. Nothing until an app is chosen. */
function MapAppLine() {
  const mapApp = useMapApp();
  if (!mapApp) return null;
  return (
    <View style={styles.mapApp}>
      <Text variant="support" color="inkMuted">
        Opens in {mapApp}
      </Text>
      <Link label="Change" accessibilityLabel="Change the map app" onPress={changeMapApp} />
    </View>
  );
}

/** Closes the outing, and says which one it is: "1 Fairest", "Outing 4". */
export function CloseBar({ tag, onClose }: { tag: string; onClose: () => void }) {
  return (
    <>
      <IconButton icon="close" label="Close" background="ink" onPress={onClose} />
      <Tag text={tag} look="ink" />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xs,
  },
  content: { flexGrow: 1 },
  words: { gap: space.xs, paddingHorizontal: space.edge },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: space.xs },
  minutes: { flexShrink: 1, maxWidth: '68%' },
  sentence: { flex: 1, minWidth: '30%', paddingBottom: space.sm },
  bars: { gap: space.xs, paddingHorizontal: space.edge, paddingTop: space.sm },
  traffic: { paddingHorizontal: space.edge, paddingTop: space.sm, paddingBottom: space.lg },
  sheet: {
    flexGrow: 1,
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: color.ground,
  },
  ferry: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.xs, paddingBottom: space.xs },
  fill: { flex: 1 },
  mapApp: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, paddingHorizontal: space.xs },
  price: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
  },
  map: { height: size.openedMap, borderRadius: radius.map, overflow: 'hidden' },
  buttons: { gap: space.sm, paddingHorizontal: space.edge, paddingTop: space.sm, backgroundColor: color.ground },
});
