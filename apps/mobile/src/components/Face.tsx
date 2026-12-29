import Svg, { Circle, Path } from 'react-native-svg';

import shapes from '../../../../design/shapes.barkada.json';
import { color, type Color } from '../theme';

/** A look that lasts a moment. */
export type FaceMood = 'blink' | 'wink' | 'joy';

export type FaceProps = {
  /** The person's place in the plan, from 0 to 9. It picks the shape. */
  index: number;
  size: number;
  /** Only when there is nothing to show. A face never looks sad about a long trip. */
  asleep?: boolean;
  mood?: FaceMood;
  /** What the face stands on. The map counts as `ground`, and a travel bar is `ink`. */
  on?: Extract<Color, 'ground' | 'lilac' | 'ink'>;
};

const LINE = { fill: 'none', strokeWidth: 4, strokeLinecap: 'round' } as const;

/** Hidden from VoiceOver, so the person's name must be in the words beside it. */
export function Face({ index, size, asleep = false, mood, on = 'ground' }: FaceProps) {
  const shape = shapes.faces[index];
  if (!shape) throw new Error(`There is no face for place ${index} in a plan`);

  const { path, eyeY } = shape;
  const features = color[on];
  const line = (d: string) => <Path d={d} stroke={features} {...LINE} />;
  const eye = (x: number, isClosed: boolean) =>
    isClosed ? line(`M${x - 5} ${eyeY}q5 5 10 0`) : <Circle cx={x} cy={eyeY} r={4.5} fill={features} />;
  const eyes =
    mood === 'joy' ? (
      line(`M25 ${eyeY + 2}q5 -7 10 0M45 ${eyeY + 2}q5 -7 10 0`)
    ) : (
      <>
        {eye(30, asleep || mood === 'blink')}
        {eye(50, asleep || mood === 'blink' || mood === 'wink')}
      </>
    );
  const smile = mood === 'joy' || mood === 'wink' ? `M29 ${eyeY + 9}q11 13 22 0` : `M32 ${eyeY + 10}q8 7 16 0`;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={path} fill={on === 'ink' ? color.onInk : color.ink} />
      {eyes}
      {asleep ? (
        <Circle cx={40} cy={eyeY + 14} r={3.5} fill={features} />
      ) : (
        line(smile)
      )}
    </Svg>
  );
}
