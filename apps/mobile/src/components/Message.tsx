import { StyleSheet, View } from 'react-native';

import { color, radius, space } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Fills a screen or sheet that has nothing to list: no match, offline or failed. Its buttons go in the screen's footer. */
export function Message({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <View style={styles.message}>
      <View style={styles.icon}>
        <Icon name={icon} color="green" />
      </View>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text color="inkMuted">{body}</Text>
    </View>
  );
}

const ICON_BOX = 64;

const styles = StyleSheet.create({
  message: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.md },
  icon: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.sheet,
    backgroundColor: color.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
