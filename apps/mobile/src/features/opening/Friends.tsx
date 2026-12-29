import type { ReactNode } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import logo from '../../../../../design/logo/logo.json';
import { color } from '../../theme';
import { track, type Step } from './track';

/** The whole opening, from the still logo to Home. */
export const OPENING_MS = 960;

const UNIT = logo.phoneWidth / logo.width;
/** One friend with room above for the lines, in the units of the logo. Its feet are at 0, 0. */
const BOX = { left: -200, top: -580, width: 400, height: 600 };
const FEET = `${(-BOX.top / BOX.height) * 100}%`;

type Letter = keyof typeof logo.letters;
type Look = 'smile' | 'closed' | 'aha';

type Moves = {
  /** Points above the ground. */
  up: Step[];
  /** 1 is its own height. It gets thinner as it gets taller. */
  tall: Step[];
  /** Points away from the middle. */
  out?: Step[];
  /** Degrees away from the middle. */
  lean?: Step[];
  /** From when it looks like this. */
  looks: [ms: number, look: Look][];
};

const rising = Easing.out(Easing.quad);
const falling = Easing.in(Easing.quad);
const soft = Easing.inOut(Easing.quad);

/** Far enough to be behind the sheet on every phone. */
const GONE = -480;

/** Ducks, jumps first, lands with a squash, and hops once more into the dive. */
const H_MOVES: Moves = {
  up: [[0, 0], [130, 0], [340, 96, rising], [530, 0, falling], [590, 0], [650, 26, rising], [880, GONE, falling]],
  tall: [[0, 1], [130, 0.75, rising], [200, 1.16, soft], [340, 1.06, soft], [530, 1.1, soft], [570, 0.8, rising], [640, 1.1, soft], [880, 1.15]],
  looks: [[0, 'smile'], [90, 'closed'], [210, 'aha'], [525, 'closed']],
};

/** Ducks a little less, leans away from the jump, then jumps when the H lands. */
const A_MOVES: Moves = {
  up: [[0, 0], [470, 0], [610, 72, rising], [850, GONE, falling]],
  tall: [[0, 1], [140, 0.82, rising], [230, 1.08, soft], [320, 1, soft], [390, 1], [460, 0.8, soft], [520, 1.16, soft], [610, 1.06, soft], [850, 1.15]],
  out: [[0, 0], [140, 5, rising], [330, 8, rising], [470, 8], [850, 14]],
  lean: [[0, 0], [140, -4, rising], [330, 9, soft], [460, 5, soft], [610, 11, rising], [850, 14]],
  looks: [[0, 'smile'], [100, 'closed'], [230, 'smile'], [500, 'aha'], [690, 'closed']],
};

/** One friend after the other, so that they don't move as one. */
const FRIENDS = [
  { letter: 'A', moves: A_MOVES, side: -1, late: 0 },
  { letter: 'H', moves: H_MOVES, side: 1, late: 0 },
  { letter: 'A', moves: A_MOVES, side: 1, late: 30 },
] as const;

const STILL: Step[] = [[0, 0], [OPENING_MS, 0]];
const LINES: Step[] = [[0, 0], [230, 0], [260, 1], [420, 1], [500, 0]];
const LINES_RISE: Step[] = [[0, 24], [230, 24], [340, 0, rising]];

/** The three friends of the logo, which move on `clock`. At 0 they are the still logo, exactly as in the launch picture. */
export function Friends({ clock, screen }: { clock: Animated.Value; screen: { width: number; height: number } }) {
  const left = (screen.width - logo.width * UNIT) / 2;
  const top = (screen.height - logo.height * UNIT) / 2;
  return FRIENDS.map(({ letter, moves, side, late }, index) => {
    const on = (steps: Step[], unit?: string) =>
      track(clock, OPENING_MS, steps.map(([ms, value, easing]) => [ms && ms + late, value, easing]), unit);
    const times = (factor: number, steps = STILL) =>
      steps.map(([ms, value, easing]): Step => [ms, value * factor, easing]);
    const thin = moves.tall.map(([ms, value, easing]): Step => [ms, 1 / Math.sqrt(value), easing]);
    return (
      <Animated.View
        key={index}
        testID="logo-friend"
        style={[
          styles.friend,
          {
            left: left + ((logo.middles[index] ?? 0) + BOX.left) * UNIT,
            top: top + (logo.ground + BOX.top) * UNIT,
            transform: [
              { translateX: on(times(side, moves.out)) },
              { translateY: on(times(-1, moves.up)) },
              { rotate: on(times(side, moves.lean), 'deg') },
              { scaleX: on(thin) },
              { scaleY: on(moves.tall) },
            ],
          },
        ]}
      >
        <Drawing>
          <Path d={logo.letters[letter].path} fill={color.ink} />
        </Drawing>
        {letter === 'H' ? (
          <Animated.View style={[styles.layer, { opacity: on(LINES), transform: [{ translateY: on(LINES_RISE) }] }]}>
            <Drawing>
              <Path d="M0-444V-540M-138-424L-176-496M138-424L176-496" stroke={color.ink} strokeWidth={30} strokeLinecap="round" />
            </Drawing>
          </Animated.View>
        ) : null}
        {(['smile', 'closed', 'aha'] as const).map((look) => (
          <Animated.View key={look} style={[styles.layer, { opacity: on(whileLooking(look, moves.looks)) }]}>
            <Drawing>
              <Features letter={letter} look={look} />
            </Drawing>
          </Animated.View>
        ))}
      </Animated.View>
    );
  });
}

/** 1 while the friend has this look, and 0 while it has another. */
const whileLooking = (look: Look, looks: Moves['looks']): Step[] =>
  looks.flatMap(([ms, now], index): Step[] => {
    const value = now === look ? 1 : 0;
    const before = looks[index - 1]?.[1] === look ? 1 : 0;
    return index === 0 ? [[0, value]] : [[ms, before], [ms + 1, value]];
  });

function Drawing({ children }: { children: ReactNode }) {
  return (
    <Svg width={BOX.width * UNIT} height={BOX.height * UNIT} viewBox={`${BOX.left} ${BOX.top} ${BOX.width} ${BOX.height}`}>
      {children}
    </Svg>
  );
}

function Features({ letter, look }: { letter: Letter; look: Look }) {
  const { eyeX, eyeY, smileY } = logo.letters[letter];
  const eyes =
    look === 'closed' ? (
      <Path d={`M${-eyeX - 24} ${eyeY + 6}q24 -28 48 0M${eyeX - 24} ${eyeY + 6}q24 -28 48 0`} {...LINE} />
    ) : (
      [-eyeX, eyeX].map((x) => <Circle key={x} cx={x} cy={eyeY} r={20} fill={color.lilac} />)
    );
  return (
    <>
      {eyes}
      {look === 'aha' ? (
        <Path d={`M-36 ${smileY - 8}h72q8 0 6 14q-8 50 -42 50q-34 0 -42 -50q-2 -14 6 -14z`} fill={color.lilac} />
      ) : (
        <Path d={`M-36 ${smileY}q36 37.8 72 0`} {...LINE} />
      )}
    </>
  );
}

const LINE = { stroke: color.lilac, strokeWidth: 20.4, fill: 'none', strokeLinecap: 'round' } as const;

const styles = StyleSheet.create({
  friend: { position: 'absolute', transformOrigin: ['50%', FEET, 0] },
  layer: { position: 'absolute' },
});
