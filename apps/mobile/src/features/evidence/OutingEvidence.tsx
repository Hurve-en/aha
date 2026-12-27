import type { Outing } from '@aha/api';
import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { IconButton, Text } from '../../components';
import { personTravels, type Person } from '../../outing';
import { color, space } from '../../theme';
import { PersonTiles } from './PersonTiles';
import { StopList } from './StopList';
import { fairnessWords, ferryWords } from './words';

export type OutingEvidenceProps = {
  /** All results, best first, because the words compare this one with the others. */
  outings: Outing[];
  /** Which of `outings` is open. */
  index: number;
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  onClose: () => void;
};

/** Why an outing is fair or not. Opens under its own row, as tall as it needs. The list scrolls it into view. */
export function OutingEvidence({ outings, index, people, onClose }: OutingEvidenceProps) {
  const outing = outings[index];
  const words = useRef<ComponentRef<typeof View>>(null);
  // No two outings start at the same place.
  const outingId = outing?.stops[0]?.id;

  useEffect(() => {
    if (outingId && words.current) AccessibilityInfo.sendAccessibilityEvent(words.current, 'focus');
  }, [outingId]);

  if (!outing) return null;

  const { title, details, spoken } = fairnessWords(outings, index, people);
  const travels = personTravels(outing, people);
  const ferry = ferryWords(outing, travels);
  const hasStops = outing.stops.length > 1;
  return (
    <View style={styles.evidence}>
      <View style={styles.top}>
        <View ref={words} accessible accessibilityLabel={spoken} style={styles.words}>
          <Text variant="evidenceTitle">{title}</Text>
          {details.map((detail) => (
            <Text key={detail} variant="support" color="inkMuted">
              {detail}
            </Text>
          ))}
        </View>
        <IconButton icon="close" label="Close" onPress={onClose} />
      </View>
      {ferry ? (
        <Text variant="support" weight="bold" color="ferry" style={styles.line}>
          {ferry}
        </Text>
      ) : null}
      {hasStops ? <StopList outing={outing} /> : null}
      <PersonTiles travels={travels} hasStops={hasStops} />
      <Text variant="support" color="inkMuted" style={styles.line}>
        Empty-road times. In Metro Cebu, daytime trips often take about twice as long, and rush hour longer.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  evidence: {
    gap: space.sm,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    backgroundColor: color.surface,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.lg },
  words: { flex: 1, paddingTop: space.md },
  line: { paddingHorizontal: space.lg },
});
