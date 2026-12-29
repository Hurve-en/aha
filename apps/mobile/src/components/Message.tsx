import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, radius, space } from '../theme';
import { Button, type ButtonProps } from './Button';
import { Face } from './Face';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { Link } from './Link';
import { Text } from './Text';
import { useAnnouncement } from './useAnnouncement';
import { usePhoneLayout } from './usePhoneLayout';

export type MessageScreenProps = {
  title: string;
  body: string;
  onBack: () => void;
  /** The first is the main one, and the 3rd is only a link. */
  buttons: Pick<ButtonProps, 'label' | 'onPress'>[];
};

/** A whole screen with nothing to list: no match, offline or failed. The group is asleep. */
export function MessageScreen({ title, body, onBack, buttons }: MessageScreenProps) {
  const insets = useSafeAreaInsets();
  const { isCompact, isStacked } = usePhoneLayout();
  const [main, second, ...others] = buttons;
  useAnnouncement(`${title}. ${body}`);
  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.xs }]}>
      <View style={styles.back}>
        <IconButton icon="chevron-left" label="Back" background="ground" onPress={onBack} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {isStacked ? null : (
          <View style={styles.faces}>
            {[0, 1, 2].map((index) => (
              <Face key={index} index={index} size={isCompact ? SMALL_FACE : BIG_FACE} on="lilac" asleep />
            ))}
          </View>
        )}
        <Text variant="display" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text>{body}</Text>
      </ScrollView>
      <View style={[styles.buttons, { paddingBottom: insets.bottom + space.sm }]}>
        {main ? <Button {...main} /> : null}
        {second ? <Button {...second} kind="second" /> : null}
        {others.map((button) => (
          <View key={button.label} style={styles.link}>
            <Link {...button} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** For a part of a screen or sheet that has nothing to list. Its buttons go in the screen's footer. */
export function Message({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <View style={styles.message}>
      <View style={styles.icon}>
        <Icon name={icon} color="ink" />
      </View>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text color="inkMuted">{body}</Text>
    </View>
  );
}

const ICON_BOX = 64;
const BIG_FACE = 86;
const SMALL_FACE = 64;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.lilac },
  back: { paddingHorizontal: space.lg },
  content: { flexGrow: 1, justifyContent: 'center', gap: space.md, padding: space.edge },
  faces: { flexDirection: 'row', gap: space.sm, paddingBottom: space.xs },
  title: { fontSize: 32, lineHeight: 34 },
  buttons: {
    gap: space.sm,
    paddingHorizontal: space.edge,
    paddingTop: space.edge,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
    backgroundColor: color.ground,
  },
  link: { alignItems: 'center' },
  message: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.md },
  icon: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.card,
    backgroundColor: color.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
