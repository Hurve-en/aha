import Svg, { Circle, Path } from 'react-native-svg';

import shapes from '../../../../design/shapes.barkada.json';
import { color, type Color } from '../theme';

export type FaceProps = {
  /** The person's place in the plan, from 0 to 9. It picks the shape. */
  index: number;
  size: number;
  /** Only when there is nothing to show. A face never looks sad about a long trip. */
  asleep?: boolean;
  /** For a moment, while it blinks. */
  hasClosedEyes?: boolean;
  /** What the face stands on. The map counts as `ground`, and a travel bar is `ink`. */
  on?: Extract<Color, 'ground' | 'lilac' | 'ink'>;
};

const LINE = { fill: 'none', strokeWidth: 4, strokeLinecap: 'round' } as const;

/** Hidden from VoiceOver, so the person's name must be in the words beside it. */
export function Face({ index, size, asleep = false, hasClosedEyes = false, on = 'ground' }: FaceProps) {
  const shape = shapes.faces[index];
  if (!shape) throw new Error(`There is no face for place ${index} in a plan`);

  const { path, eyeY } = shape;
  const features = color[on];
  const closedEyes = <Path d={`M25 ${eyeY}q5 5 10 0M45 ${eyeY}q5 5 10 0`} stroke={features} {...LINE} />;
  const openEyes = (
    <>
      <Circle cx={30} cy={eyeY} r={4.5} fill={features} />
      <Circle cx={50} cy={eyeY} r={4.5} fill={features} />
    </>
  );
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={path} fill={on === 'ink' ? color.onInk : color.ink} />
      {asleep || hasClosedEyes ? closedEyes : openEyes}
      {asleep ? (
        <Circle cx={40} cy={eyeY + 14} r={3.5} fill={features} />
      ) : (
        <Path d={`M32 ${eyeY + 10}q8 7 16 0`} stroke={features} {...LINE} />
      )}
    </Svg>
  );
}
