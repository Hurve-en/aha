import type { CategoryId, PlanSummary } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { AnythingPicture, Icon, isAnything, isCategory, KindPicture, PressScale, Tag, Text, usePhoneLayout } from '../../components';
import { color, radius, space } from '../../theme';
import { isTitleOfStops } from '../save/words';
import { deletionWords, stopsWords } from './words';

type PlanRowProps = { plan: PlanSummary; now: number; onPress: () => void };

/** One saved plan. The whole row is one button. */
export function PlanRow({ plan, now, onPress }: PlanRowProps) {
  const { isStacked } = usePhoneLayout();
  const { categories } = plan;
  const picked = isAnything(categories) ? categories : categories.filter(isCategory);
  // Under a title that already names the stops, only the price is new.
  const stops = stopsWords(isTitleOfStops({ title: plan.title, stops: picked }) ? [] : picked, plan.budget_pesos);
  const deletion = deletionWords(plan.deletes_at, now);
  const spoken = [plan.title, plan.is_final && 'Final', stops.spoken, deletion.spoken].filter(Boolean);

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${spoken.join('. ')}.`}
      onPress={onPress}
      style={[styles.row, isStacked && styles.stacked]}
    >
      {isAnything(picked) ? <AnythingPicture size={PICTURE} /> : <KindsPlate kinds={picked} isStacked={isStacked} />}
      <View style={[styles.words, !isStacked && styles.fill]}>
        <View style={styles.title}>
          <Text variant="name" style={styles.shrink}>
            {plan.title}
          </Text>
          {plan.is_final ? <Tag text="Final" icon="check" look="ink" /> : null}
        </View>
        {stops.text ? <Text variant="support">{stops.text}</Text> : null}
        <View style={styles.deletion}>
          {deletion.isSoon ? <Icon name="alert-circle-outline" small /> : null}
          <Text
            variant="support"
            weight={deletion.isSoon ? 'bold' : undefined}
            color={deletion.isSoon ? 'ink' : 'inkMuted'}
            style={styles.shrink}
          >
            {deletion.text}
          </Text>
        </View>
      </View>
      {isStacked ? null : <Icon name="chevron-right" />}
    </PressScale>
  );
}

const PICTURE = 44;

/** The kinds of stops in order, as bands of one plate. They lie side by side when the row is stacked. */
function KindsPlate({ kinds, isStacked }: { kinds: CategoryId[]; isStacked: boolean }) {
  const pictureSize = kinds.length > 2 ? 22 : kinds.length > 1 ? 30 : PICTURE;
  return (
    <View style={[styles.plate, isStacked && styles.flatPlate]}>
      {kinds.map((kind) => (
        <View key={kind} style={[styles.band, { backgroundColor: color[kind] }]}>
          <KindPicture kind={kind} size={pictureSize} hasPlate={false} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    paddingLeft: 14,
    borderRadius: radius.card,
    backgroundColor: color.ground,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  plate: { borderRadius: 16, overflow: 'hidden' },
  flatPlate: { flexDirection: 'row', alignSelf: 'flex-start' },
  band: { paddingHorizontal: 9, paddingVertical: 5 },
  words: { gap: 3 },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  deletion: { flexDirection: 'row', gap: 5 },
});
