import { ScrollView, StyleSheet, View } from 'react-native';

import { Icon, Text } from '../../components';
import type { PersonTravel } from '../../outing';
import { color, radius, size, space } from '../../theme';
import { TripTime } from '../results/TripTime';
import { usePhoneLayout } from '../results/usePhoneLayout';
import { spokenTravel, sumWords } from './words';

const PER_LINE = 5;
/** The half tile shows that the line scrolls. */
const SHOWN_WHEN_SCROLLING = 5.5;

/** Everyone's time, longest first. */
export function PersonTiles({ travels, hasStops }: { travels: PersonTravel[]; hasStops: boolean }) {
  const { width, isCompact, isLargeText } = usePhoneLayout();
  const scrolls = !isLargeText && travels.length > PER_LINE && (hasStops || isCompact);
  const perLine = isLargeText ? 1 : scrolls ? travels.length : PER_LINE;
  const lineWidth = width - 2 * space.md;
  const tileWidth = scrolls
    ? Math.floor((width - space.md) / SHOWN_WHEN_SCROLLING - space.xs)
    : Math.floor((lineWidth - (perLine - 1) * space.xs) / perLine);
  // A whole line of tiles gets the extra text line, so its bars stay level.
  const hasAreaLine = (index: number) => {
    const start = index - (index % perLine);
    return travels.slice(start, start + perLine).some(({ person }) => person.sharesName);
  };

  const tiles = travels.map((travel, index) => (
    <PersonTile
      key={index}
      travel={travel}
      longest={travels[0]?.totalMinutes ?? 0}
      isAlone={travels.length === 1}
      width={tileWidth}
      hasAreaLine={hasAreaLine(index)}
    />
  ));
  return scrolls ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
      {tiles}
    </ScrollView>
  ) : (
    <View style={[styles.tiles, styles.wraps]}>{tiles}</View>
  );
}

type PersonTileProps = { travel: PersonTravel; longest: number; isAlone: boolean; width: number; hasAreaLine: boolean };

function PersonTile({ travel, longest, isAlone, width, hasAreaLine }: PersonTileProps) {
  const { person, toFirstStop, betweenMinutes, totalMinutes, isLongest } = travel;
  const quietColor = isLongest ? 'person' : 'inkMuted';
  const shareOf = (minutes: number) => `${longest > 0 ? (minutes / longest) * 100 : 0}%` as const;
  return (
    <View
      accessible
      accessibilityLabel={spokenTravel(travel, isAlone)}
      style={[styles.tile, { width }, isLongest && styles.tileLongest]}
    >
      <View style={styles.name}>
        {toFirstStop.needs_ferry ? <Icon name="ferry" color="ferry" small /> : null}
        <Text variant="label" color={quietColor} numberOfLines={1} style={styles.nameText}>
          {person.name}
        </Text>
      </View>
      {hasAreaLine ? (
        <Text variant="label" weight="medium" color="inkMuted" numberOfLines={1}>
          {person.sharesName ? person.origin.name : ''}
        </Text>
      ) : null}
      <TripTime minutes={totalMinutes} size="tile" color={isLongest ? 'person' : 'ink'} />
      <View style={styles.track}>
        <View style={[styles.bar, { width: shareOf(toFirstStop.minutes), backgroundColor: color[quietColor] }]} />
        <View style={[styles.bar, styles.shared, { width: shareOf(betweenMinutes), backgroundColor: color[quietColor] }]} />
      </View>
      {betweenMinutes > 0 ? (
        <Text variant="label" weight="medium" color={quietColor} style={styles.sum}>
          {sumWords(travel)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Tiles on one line stretch to the tallest, so a sum on 2 lines doesn't leave a ragged edge.
  tiles: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.md },
  wraps: { flexWrap: 'wrap' },
  tile: { minHeight: size.personTile, paddingHorizontal: 6, paddingVertical: space.xs, borderRadius: radius.small },
  tileLongest: { backgroundColor: color.personTint },
  name: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  nameText: { flexShrink: 1 },
  track: { height: 4, marginTop: 3, flexDirection: 'row', borderRadius: radius.full, backgroundColor: color.line, overflow: 'hidden' },
  bar: { height: 4 },
  shared: { opacity: 0.45 },
  sum: { marginTop: 2 },
});
