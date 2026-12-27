import type { Outing } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { IconButton } from '../../components';
import type { Person } from '../../outing';

export type OutingEvidenceProps = {
  /** All results, best first, because the words compare this one with the others. */
  outings: Outing[];
  /** Which of `outings` is open. */
  index: number;
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  onClose: () => void;
};

/** Opens under its own row, as tall as it needs. The list scrolls it into view. E4 adds the evidence. */
export function OutingEvidence({ onClose }: OutingEvidenceProps) {
  return (
    <View style={styles.evidence}>
      <IconButton icon="close" label="Close" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  evidence: { alignItems: 'flex-end' },
});
