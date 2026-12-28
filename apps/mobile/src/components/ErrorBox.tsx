import { StyleSheet, View } from 'react-native';

import { color, radius, space } from '../theme';
import { Text } from './Text';
import { useAnnouncement } from './useAnnouncement';

/** `body` says what is safe and what to do. */
export type ErrorBoxProps = { title: string; body: string };

/** Something that failed, above the fields or in a sheet. VoiceOver says it when it appears. */
export function ErrorBox({ title, body }: ErrorBoxProps) {
  useAnnouncement(`${title}. ${body}`);
  return (
    <View style={styles.box}>
      <Text variant="name" color="danger">
        {title}
      </Text>
      <Text variant="support">{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.xs,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.field,
    backgroundColor: color.dangerTint,
  },
});
