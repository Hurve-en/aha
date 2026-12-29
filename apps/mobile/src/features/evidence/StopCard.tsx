import type { Outing } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { Icon, KindPicture, PressScale, Text, tripTime, usePhoneLayout } from '../../components';
import { color, radius, size, space } from '../../theme';
import { openDirections, useMapApp } from './directions';
import { spokenStop } from './words';

const PICTURE = 38;

/** One stop in the colour of its kind: its full name, how to get there, and what we know about its price. */
export function StopCard({ outing: { stops }, index }: { outing: Outing; index: number }) {
  const { isStacked } = usePhoneLayout();
  const mapApp = useMapApp();
  const stop = stops[index];
  if (!stop) return null;

  const { name, category, price_note: note, from_previous_stop: leg } = stop;
  return (
    <View style={[styles.card, { backgroundColor: color[category] }]}>
      <View style={[styles.row, isStacked && styles.stacked]}>
        <View accessible accessibilityLabel={spokenStop(stops, index)} style={[styles.stop, !isStacked && styles.fill]}>
          {isStacked ? null : <KindPicture kind={category} size={PICTURE} hasPlate={false} />}
          <View style={styles.fill}>
            <Text variant="name">{stops.length > 1 ? `${index + 1}. ${name}` : name}</Text>
            {leg ? (
              <Text variant="support">
                {leg.needs_ferry ? 'Ferry ' : ''}+ {tripTime(leg.minutes)} from stop {index}
              </Text>
            ) : null}
          </View>
        </View>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`Directions to ${name}${mapApp ? `, opens in ${mapApp}` : ''}`}
          onPress={() => openDirections(stop)}
          style={[styles.directions, isStacked && styles.atStart]}
        >
          <Icon name="directions" small />
          <Text variant="support" weight="bold">
            Directions
          </Text>
        </PressScale>
      </View>
      {note ? <Text variant="support">{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.card },
  row: { minHeight: size.minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  stop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  atStart: { alignSelf: 'flex-start' },
  directions: {
    minHeight: size.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    backgroundColor: color.ground,
  },
});
