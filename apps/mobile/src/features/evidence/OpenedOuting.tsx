import type { Outing } from '@aha/api';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Credit, Icon, IconButton, Tag, Text, tripTime, usePhoneLayout } from '../../components';
import { personTravels, priceWords, type Person } from '../../outing';
import { color, radius, size, space } from '../../theme';
import { OutingMap } from '../map/OutingMap';
import { TripTime } from '../results/TripTime';
import { StopCard } from './StopCard';
import { TravelBar } from './TravelBar';
import { fairnessWords, ferryWords } from './words';

type OpenedOutingProps = {
  /** All results, best first, because the words compare this one with the others. */
  outings: Outing[];
  /** Which of `outings` is open. */
  index: number;
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** The row at the top, such as `CloseBar`. */
  top: ReactNode;
  /** The buttons that stay at the bottom. */
  buttons: ReactNode;
  onShowMap: () => void;
};

/** Everything about one outing, in the colour of its first stop. It fills the space it is given. */
export function OpenedOuting({ outings, index, people, top, buttons, onShowMap }: OpenedOutingProps) {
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
  const between = travels[0]?.betweenMinutes ?? 0;
  const ferry = ferryWords(outing, travels);
  const hasStops = stops.length > 1;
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
          {travels.map((travel) => (
            <TravelBar key={travel.person.position} travel={travel} longest={longest} isAlone={travels.length === 1} />
          ))}
        </View>
        <Text variant="support" style={styles.traffic}>
          {hasStops ? `Outlined part: ${tripTime(between)} between stops, the same for everyone. ` : ''}
          By car, on empty roads. Daytime trips often take about twice as long, and rush hour longer.
          {hasStops ? " The trip home isn't counted." : ''}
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
          <View style={styles.price}>
            <Text variant="support" color="inkMuted">
              {hasStops ? `${stops.length === 2 ? 'Both stops' : `All ${stops.length} stops`}, fares not included` : 'Fares not included'}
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
              <OutingMap people={people} shown={outing} isBig={false} onToggleSize={onShowMap} />
            </View>
          )}
        </View>
      </ScrollView>
      <View style={[styles.buttons, { paddingBottom: insets.bottom + space.sm }]}>{buttons}</View>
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
