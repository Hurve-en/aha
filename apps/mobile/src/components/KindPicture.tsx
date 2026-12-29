import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import shapes from '../../../../design/shapes.barkada.json';
import { color, space } from '../theme';
import type { Stops } from './format';

export type KindPictureProps = {
  kind: Stops[number];
  /** Of the drawing. The plate adds 4 on every side. */
  size: number;
  /** Turn it off where the picture already sits on its own colour. Its face is painted in that colour. */
  hasPlate?: boolean;
};

/** Hidden from VoiceOver, so the words beside it must name the kind. */
export function KindPicture({ kind, size, hasPlate = true }: KindPictureProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={hasPlate && [styles.plate, { backgroundColor: color[kind === 'anything' ? 'lilac' : kind] }]}
    >
      <SvgXml xml={`<svg viewBox="0 0 80 80">${shapes.kinds[kind].svg}</svg>`} width={size} height={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { alignSelf: 'flex-start', padding: space.xs, borderRadius: 14 },
});
