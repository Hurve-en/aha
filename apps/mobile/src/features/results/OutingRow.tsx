import type { Outing } from '@aha/api';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, STOP_CATEGORIES, Text, type IconName } from '../../components';
import type { Person } from '../../outing';
import { color, radius, size, space, type Color } from '../../theme';
import { RowNumber, RowShape } from './RowShape';
import { TripTime } from './TripTime';
import { usePhoneLayout } from './usePhoneLayout';
import { rowWords } from './words';

type OutingRowProps = {
  /** All results, best first, because a row is compared with the first. */
  outings: Outing[];
  index: number;
  people: Person[];
  isChosen: boolean;
  /** Its evidence is showing. */
  isOpen: boolean;
  onPress: () => void;
};

export function OutingRow({ outings, index, people, isChosen, isOpen, onPress }: OutingRowProps) {
  const { isLargeText } = usePhoneLayout();
  const outing = outings[index];
  const words = rowWords(outings, index, people);
  if (!outing || !words) return null;
  const isFairest = index === 0 && outings.length > 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words.spoken}
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      style={({ pressed }) => (pressed || isChosen) && styles.tinted}
    >
      <RowShape
        stopCount={outing.stops.length}
        number={<RowNumber number={index + 1} isChosen={isChosen} isOpen={isOpen} />}
        time={
          <>
            <TripTime minutes={outing.longest_total_minutes} size="row" />
            <Text variant="label" color="inkMuted" numberOfLines={isLargeText ? undefined : 2}>
              {words.owner}
            </Text>
            {words.difference ? (
              <Text variant="label" color={words.farTag ? 'person' : 'inkMuted'}>
                {words.difference}
              </Text>
            ) : null}
          </>
        }
      >
        {isFairest || words.farTag || outing.needs_ferry ? (
          <View style={styles.tags}>
            {isFairest ? <Tag text="Fairest" textColor="onGreen" background="green" /> : null}
            {words.farTag ? (
              <Tag text={words.farTag} icon="alert-circle-outline" textColor="person" background="personTint" />
            ) : outing.needs_ferry ? (
              <Tag text="Needs a ferry" icon="ferry" textColor="ferry" background="ferryTint" />
            ) : null}
          </View>
        ) : null}
        <Stops stops={outing.stops} price={[words.kind, words.price].filter(Boolean).join(' · ')} isCut={!isLargeText} />
      </RowShape>
      {isChosen ? <View pointerEvents="none" style={styles.outline} /> : null}
    </Pressable>
  );
}

type TagProps = { text: string; textColor: Color; background: Color; icon?: IconName };

function Tag({ text, textColor, background, icon }: TagProps) {
  return (
    <View style={[styles.tag, { backgroundColor: color[background] }]}>
      {icon ? <Icon name={icon} color={textColor} small /> : null}
      <Text variant="label" color={textColor} style={styles.shrinks}>
        {text}
      </Text>
    </View>
  );
}

/** One stop: its name, then the price and area. Several: one line each in order, then the price. The price is never cut. */
function Stops({ stops, price, isCut }: { stops: Outing['stops']; price: string; isCut: boolean }) {
  const [first, second] = stops;
  if (first && !second) {
    return (
      <>
        <Text variant="name" numberOfLines={isCut ? 2 : undefined}>
          {first.name}
        </Text>
        <View style={styles.line}>
          <Icon name={STOP_CATEGORIES[first.category].icon} color="inkMuted" small />
          <View style={[styles.priceAndArea, !isCut && styles.wraps]}>
            <Text variant="support" color="inkMuted" style={styles.price}>
              {price}
            </Text>
            <Text variant="support" color="inkMuted" numberOfLines={isCut ? 1 : undefined} style={styles.shrinks}>
              · {first.municipality}
            </Text>
          </View>
        </View>
      </>
    );
  }
  return (
    <>
      {stops.map(({ id, name, category }) => (
        <View key={id} style={styles.line}>
          <Icon name={STOP_CATEGORIES[category].icon} color="inkMuted" small />
          <Text variant="support" weight="bold" numberOfLines={isCut ? 1 : undefined} style={styles.shrinks}>
            {name}
          </Text>
        </View>
      ))}
      <Text variant="support" color="inkMuted">
        {price}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  tinted: { backgroundColor: color.greenTint },
  outline: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: color.green },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.tag,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.iconSmall },
  shrinks: { flexShrink: 1 },
  priceAndArea: { flex: 1, flexDirection: 'row', gap: space.xs },
  wraps: { flexWrap: 'wrap' },
  price: { flexShrink: 0, maxWidth: '100%' },
});
