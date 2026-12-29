import { StyleSheet, View } from 'react-native';

import { color, radius, size, space, type Color } from '../theme';
import { Icon, type IconName } from './Icon';
import { Link, type LinkProps } from './Link';
import { Text } from './Text';
import { useAnnouncement } from './useAnnouncement';

export type StripProps = {
  text: string;
  icon?: IconName;
  link?: LinkProps;
  /** `ground` where the strip is on a stop's colour. */
  background?: Extract<Color, 'lilac' | 'ground'>;
};

/** One message about the plan, first in the list. VoiceOver says it when it appears. */
export function Strip({ text, icon, link, background = 'lilac' }: StripProps) {
  useAnnouncement(text);
  return (
    <View style={[styles.strip, { backgroundColor: color[background] }]}>
      {icon ? <Icon name={icon} /> : null}
      <Text variant="support" weight="bold" style={styles.text}>
        {text}
      </Text>
      {link ? <Link {...link} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    minHeight: size.iconButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.field,
  },
  text: { flex: 1, paddingVertical: space.sm },
});
