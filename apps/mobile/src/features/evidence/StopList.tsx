import type { Outing } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { Icon, Text, tripTime } from '../../components';
import { color, radius, space } from '../../theme';
import { usePhoneLayout } from '../results/usePhoneLayout';
import { spokenStop } from './words';

/** The stops in order, with the travel between them, which is the same for everyone. */
export function StopList({ outing }: { outing: Outing }) {
  const { isLargeText } = usePhoneLayout();
  return (
    <View style={styles.list}>
      {outing.stops.map(({ id, name, from_previous_stop: leg }, index) => (
        <View key={id} accessible accessibilityLabel={spokenStop(outing, index)} style={styles.stop}>
          <View style={styles.number}>
            <Text variant="label" color="onGreen">
              {index + 1}
            </Text>
          </View>
          <View style={[styles.words, !isLargeText && styles.besideName]}>
            <Text variant="support" weight="bold" style={!isLargeText && styles.name}>
              {name}
            </Text>
            <View style={[styles.travel, leg?.needs_ferry && styles.ferry]}>
              {leg?.needs_ferry ? <Icon name="ferry" color="ferry" small /> : null}
              <Text
                variant="support"
                weight={leg ? 'bold' : 'medium'}
                color={leg ? (leg.needs_ferry ? 'ferry' : 'ink') : 'inkMuted'}
              >
                {leg ? `${leg.needs_ferry ? 'Ferry ' : ''}+ ${tripTime(leg.minutes)}` : "each person's own trip"}
              </Text>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const NUMBER = 20;

const styles = StyleSheet.create({
  list: { gap: space.xs, paddingHorizontal: space.lg },
  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  // Grows with the phone's text size.
  number: {
    minWidth: NUMBER,
    minHeight: NUMBER,
    paddingHorizontal: space.xs,
    borderRadius: radius.full,
    backgroundColor: color.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1 },
  besideName: { flexDirection: 'row', gap: space.sm },
  name: { flex: 1 },
  travel: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xs },
  ferry: { paddingHorizontal: 6, borderRadius: radius.tag, backgroundColor: color.ferryTint },
});
