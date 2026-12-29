import type { CategoryId } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { space } from '../theme';
import { KindPicture } from './KindPicture';

const KINDS: CategoryId[] = ['mall', 'restaurant', 'cafe', 'beach'];

/** Four small kind pictures in the place of one, as big as a `KindPicture` with its plate. */
export function AnythingPicture({ size }: { size: number }) {
  const outside = size + 2 * space.xs;
  return (
    <View style={[styles.square, { width: outside, height: outside }]}>
      {KINDS.map((kind) => (
        <KindPicture key={kind} kind={kind} size={outside / 2 - 2 * space.xs} isSquare />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  square: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 14, overflow: 'hidden' },
});
