import type { CategoryId } from '@aha/api';
import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import shapes from '../../../../design/shapes.barkada.json';
import { MAX_PEOPLE } from '../plan';
import { color } from '../theme';
import { CATEGORIES, Face, KindPicture, type FaceProps, type KindPictureProps } from './index';

const drawing = () => JSON.stringify(screen.toJSON());

test('everyone in the biggest plan has their own shape', async () => {
  const drawings = new Set<string>();
  for (let index = 0; index < MAX_PEOPLE; index++) {
    await render(<Face index={index} size={38} />);
    expect(drawing()).toContain(shapes.faces[index]?.path);
    drawings.add(drawing());
  }
  expect(drawings.size).toBe(MAX_PEOPLE);
});

test('a sleeping face looks different', async () => {
  await render(<Face index={0} size={38} />);
  const awake = drawing();

  await screen.rerender(<Face index={0} size={38} asleep />);

  expect(drawing()).not.toBe(awake);
});

test.each<[FaceProps['on'], string, string]>([
  ['ground', color.ink, color.onInk],
  ['lilac', color.ink, color.lilac],
  ['ink', color.onInk, color.ink],
])('on %s, a face is %s with %s features', async (on, face, features) => {
  await render(<Face index={0} size={38} on={on} />);

  expect(fills(screen.toJSON())).toEqual([face, features, features]);
});

test.each<KindPictureProps['kind']>([...(Object.keys(CATEGORIES) as CategoryId[]), 'anything'])('draws every part of the %s picture', async (kind) => {
  await render(<KindPicture kind={kind} size={40} />);

  const parts = shapes.kinds[kind].svg.match(/<(path|rect|circle)/g) ?? [];
  expect(parts.length).toBeGreaterThan(0);
  expect(drawing().match(/"type":"RNSVG(Path|Rect|Circle)"/g)).toHaveLength(parts.length);
});

type Drawn = { type: string; props: Record<string, unknown>; children: (Drawn | string)[] | null };

/** The fill of every filled part, in the order they are drawn. */
function fills(tree: unknown): string[] {
  const { type, props, children } = tree as Drawn;
  const { payload } = (props.fill ?? {}) as { payload?: number };
  const own = /Path|Circle/.test(type) && payload !== undefined ? [hex(payload)] : [];
  return [...own, ...(children ?? []).flatMap((child) => (typeof child === 'string' ? [] : fills(child)))];
}

/** From the 0xAARRGGBB number that react-native-svg makes. */
const hex = (argb: number) => `#${(argb & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;
