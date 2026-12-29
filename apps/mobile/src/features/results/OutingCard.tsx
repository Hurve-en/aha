import type { Outing } from '@aha/api';
import type { ComponentRef, Ref } from 'react';
import { StyleSheet, View, type Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Face, NumberBadge, PressScale, shortTime, Tag, Text, usePhoneLayout } from '../../components';
import { personTravels, type Person } from '../../outing';
import { color, radius, size, space } from '../../theme';
import { TripTime } from './TripTime';
import { cardWords, type CardWords } from './words';

type OutingCardProps = {
  /** All results, best first, because a card is compared with the first. */
  outings: Outing[];
  index: number;
  people: Person[];
  isAfterDecline?: boolean;
  isForAnything?: boolean;
  onPress: () => void;
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** One coloured band for each stop, in order. The whole card is one button. */
export function OutingCard({ outings, index, people, isAfterDecline, isForAnything, onPress, ref }: OutingCardProps) {
  const { isStacked } = usePhoneLayout();
  const outing = outings[index];
  const words = cardWords(outings, index, people, isAfterDecline, isForAnything);
  if (!outing || !words) return null;

  const Bands = isStacked ? StackedBands : words.fairestTag ? FairestBands : PlainBands;
  return (
    <PressScale ref={ref} accessibilityRole="button" accessibilityLabel={words.spoken} onPress={onPress} style={styles.card}>
      <Bands outing={outing} number={index + 1} words={words} />
      {words.fairestTag && !isStacked ? <Faces outing={outing} people={people} /> : null}
    </PressScale>
  );
}

type BandsProps = { outing: Outing; number: number; words: CardWords };

const colorOf = ({ category }: Outing['stops'][number]) => ({ backgroundColor: color[category] });

/** "Up to ₱460 · Guava" with one stop. */
const priceLine = ({ stops }: Outing, { price }: CardWords) =>
  stops.length === 1 ? `${price} · ${stops[0]?.municipality}` : price;

function FairestBands({ outing, number, words }: BandsProps) {
  return outing.stops.map((stop, index) => (
    <View key={stop.id} style={colorOf(stop)}>
      {index === 0 ? (
        <View style={[styles.band, styles.fairest]}>
          <View style={[styles.fill, styles.spread]}>
            <View style={styles.badges}>
              <NumberBadge number={number} />
              {words.fairestTag ? <Tag text={words.fairestTag} look="ink" /> : null}
            </View>
            <Text variant="name" numberOfLines={2} style={styles.bigName}>
              {stop.name}
            </Text>
          </View>
          <View style={[styles.times, styles.spread]}>
            <TripTime minutes={outing.longest_total_minutes} variant="cardHero" />
            <Text variant="label" style={styles.toRight}>
              {words.owner}
            </Text>
          </View>
        </View>
      ) : (
        <View style={[styles.band, styles.fairestStop]}>
          <Text variant="name" numberOfLines={1} style={styles.fill}>
            {stop.name}
          </Text>
        </View>
      )}
      {index === outing.stops.length - 1 ? (
        <View style={styles.underName}>
          <Text variant="support">{priceLine(outing, words)}</Text>
          <Tags outing={outing} words={words} />
        </View>
      ) : null}
    </View>
  ));
}

function PlainBands({ outing, number, words }: BandsProps) {
  const isOneStop = outing.stops.length === 1;
  const difference = words.difference ? (
    <Text variant="label" style={styles.toRight}>
      {words.difference}
    </Text>
  ) : null;
  return outing.stops.map((stop, index) => {
    const isLast = index === outing.stops.length - 1;
    const price = isLast ? <Text variant="support">{priceLine(outing, words)}</Text> : null;
    return (
      <View key={stop.id} style={colorOf(stop)}>
        {index === 0 ? (
          <View style={[styles.band, isOneStop ? styles.onlyStop : styles.firstStop]}>
            <NumberBadge number={number} />
            <View style={styles.fill}>
              <Text variant="name" numberOfLines={isOneStop ? 2 : 1}>
                {stop.name}
              </Text>
              {price}
            </View>
            <View style={styles.times}>
              <TripTime minutes={outing.longest_total_minutes} variant="cardNumber" />
              {isOneStop ? difference : null}
            </View>
          </View>
        ) : (
          <View style={[styles.band, isLast ? styles.lastStop : styles.middleStop]}>
            <View style={styles.fill}>
              <Text variant="support" weight="bold" numberOfLines={1}>
                {stop.name}
              </Text>
              {price}
            </View>
            {isLast ? difference : null}
          </View>
        )}
        {isLast ? <Tags outing={outing} words={words} style={styles.underBand} /> : null}
      </View>
    );
  });
}

/** For very large text: nothing is side by side, and no name is cut. */
function StackedBands({ outing, number, words }: BandsProps) {
  const { stops } = outing;
  return stops.map((stop, index) => (
    <View key={stop.id} style={[styles.stacked, colorOf(stop)]}>
      {index === 0 ? (
        <>
          <View style={styles.badges}>
            <NumberBadge number={number} />
            {words.fairestTag ? <Tag text={words.fairestTag} look="ink" /> : null}
            <TripTime minutes={outing.longest_total_minutes} variant="cardNumber" />
          </View>
          <Text variant="support" weight="bold">
            {[words.owner, words.difference].filter(Boolean).join(', ')}
          </Text>
        </>
      ) : null}
      <Text variant="name">{stops.length > 1 ? `${index + 1}. ${stop.name}` : stop.name}</Text>
      {index === stops.length - 1 ? (
        <>
          <Text variant="support">{priceLine(outing, words)}</Text>
          <Tags outing={outing} words={words} />
        </>
      ) : null}
    </View>
  ));
}

function Tags({ outing, words, style }: Pick<BandsProps, 'outing' | 'words'> & { style?: StyleProp<ViewStyle> }) {
  if (!words.farTag && !outing.needs_ferry) return null;
  return (
    <View style={style}>
      {words.farTag ? <Tag text={words.farTag} icon="alert-circle-outline" /> : <Tag text="Needs a ferry" icon="ferry" />}
    </View>
  );
}

const MOST_NAMES = 5;

/** Everyone's time, shortest first. With more people there is only room for the faces. */
function Faces({ outing, people }: { outing: Outing; people: Person[] }) {
  if (people.length > MOST_NAMES) {
    return (
      <View style={styles.faces}>
        {people.map(({ position }) => (
          <Face key={position} index={position} size={size.faceCard} />
        ))}
      </View>
    );
  }
  return (
    <View style={styles.faces}>
      {personTravels(outing, people)
        .reverse()
        .map(({ person, totalMinutes }) => (
          <View key={person.position} style={styles.person}>
            <Face index={person.position} size={size.faceCard} />
            <Text variant="label" style={styles.centred}>
              {person.name} {shortTime(totalMinutes)}
            </Text>
          </View>
        ))}
    </View>
  );
}

const SIDE = 14;

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: 'hidden', backgroundColor: color.ground },
  band: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: SIDE },
  fairest: { minHeight: 94, alignItems: 'stretch', paddingTop: space.md, paddingBottom: space.sm },
  fairestStop: { minHeight: 34 },
  firstStop: { minHeight: 42 },
  onlyStop: { minHeight: 66, paddingVertical: space.xs },
  middleStop: { minHeight: 28 },
  lastStop: { minHeight: 46, alignItems: 'flex-start', paddingTop: 5, paddingBottom: space.xs },
  fill: { flex: 1 },
  spread: { justifyContent: 'space-between', gap: space.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  bigName: { fontSize: 20, lineHeight: 25 },
  times: { maxWidth: '58%', alignItems: 'flex-end' },
  toRight: { textAlign: 'right' },
  underName: { gap: 6, paddingHorizontal: SIDE, paddingBottom: space.sm },
  underBand: { paddingHorizontal: SIDE, paddingBottom: 10 },
  stacked: { gap: 6, paddingHorizontal: space.lg, paddingVertical: space.md },
  faces: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: space.sm, paddingTop: space.sm, paddingBottom: 9 },
  person: { flexShrink: 1, alignItems: 'center', gap: 3 },
  centred: { textAlign: 'center' },
});
