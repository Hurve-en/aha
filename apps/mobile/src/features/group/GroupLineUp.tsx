import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Face, PressScale } from '../../components';
import type { Traveller } from '../../plan';
import { color, size, space } from '../../theme';
import { NewFace } from './NewFace';

export type GroupLineUpProps = {
  travellers: Traveller[];
  isNew: (traveller: Traveller) => boolean;
  isReduced: boolean;
  /** Left out when the plan is full. */
  onAdd?: () => void;
};

/** Everyone's face on lilac, then a dashed shape for the next friend. VoiceOver uses the rows and "Add a friend" instead. */
export function GroupLineUp({ travellers, isNew, isReduced, onAdd }: GroupLineUpProps) {
  return (
    <View style={styles.line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {travellers.map((traveller, index) => {
        const face = { index, size: size.faceLine, on: 'lilac' } as const;
        return isNew(traveller) ? (
          <NewFace key={traveller.id} isReduced={isReduced} {...face} />
        ) : (
          <Face key={traveller.id} {...face} />
        );
      })}
      {onAdd ? (
        <PressScale testID="add-shape" onPress={onAdd}>
          <Svg width={size.faceLine} height={size.faceLine} viewBox="0 0 80 80">
            <Rect x={5} y={5} width={70} height={70} rx={30} fill="none" stroke={color.ink} strokeWidth={4} strokeDasharray="9 9" />
            <Path d="M40 26v28M26 40h28" stroke={color.ink} strokeWidth={6} strokeLinecap="round" />
          </Svg>
        </PressScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.edge, paddingBottom: space.edge },
});
