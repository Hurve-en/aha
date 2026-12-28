import { StyleSheet, View } from 'react-native';

import { Face, useReduceMotion } from '../../components';
import { useBlink } from './useBlink';

/** Where each face stands, from the left and above the white sheet. Two run off the sides on purpose. */
const SEVEN_FACES = [
  { left: -26, size: 150, bottom: 136 },
  { left: 102, size: 128, bottom: 110 },
  { left: 206, size: 162, bottom: 120 },
  { left: 326, size: 126, bottom: 90 },
  { left: 24, size: 118, bottom: 12 },
  { left: 262, size: 104, bottom: 8 },
  { left: 146, size: 112, bottom: -6 },
];
const DRAWN_FOR_WIDTH = 390;
const SEVEN_FACES_HEIGHT = 330;
const FOUR_FACES_SIZE = 112;
const BLINK_AFTER_MS = 600;

/** The group standing on Home's white sheet. They blink once when it opens. */
export function HomePicture({ width, isCompact }: { width: number; isCompact: boolean }) {
  const hasClosedEyes = useBlink(BLINK_AFTER_MS, useReduceMotion());
  const look = { on: 'lilac', hasClosedEyes } as const;

  if (isCompact) {
    return (
      <View style={styles.four}>
        {[0, 1, 2, 3].map((index) => (
          <View key={index} style={styles.fourFace}>
            <Face index={index} size={FOUR_FACES_SIZE} {...look} />
          </View>
        ))}
      </View>
    );
  }

  const scale = width / DRAWN_FOR_WIDTH;
  return (
    <View style={{ height: SEVEN_FACES_HEIGHT * scale }}>
      {SEVEN_FACES.map(({ left, size, bottom }, index) => (
        <View key={index} style={[styles.face, { left: left * scale, bottom: bottom * scale }]}>
          <Face index={index} size={size * scale} {...look} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute' },
  // Their feet are behind the sheet.
  four: { flexDirection: 'row', justifyContent: 'center', marginBottom: -34 },
  fourFace: { marginHorizontal: -5 },
});
