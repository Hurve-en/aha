import { StyleSheet, View } from 'react-native';

import { size, space } from '../theme';
import { IconButton, type IconButtonProps } from './IconButton';
import { Text } from './Text';

export type HeaderProps = {
  /** Left out where the page shows its own title. */
  title?: string;
  subtitle?: string;
  onBack: () => void;
  /** Behind the back button: `ground` on lilac. */
  backBackground?: IconButtonProps['background'];
  action?: IconButtonProps;
};

/** The bar at the top of every screen except Home. */
export function Header({ title, subtitle, onBack, backBackground, action }: HeaderProps) {
  return (
    <View style={styles.bar}>
      <IconButton icon="chevron-left" label="Back" background={backBackground} onPress={onBack} />
      <View style={styles.titles}>
        {title ? (
          <Text variant="name" accessibilityRole="header" numberOfLines={2} style={styles.centred}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="label" weight="medium" color="inkMuted" numberOfLines={2} style={styles.centred}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <IconButton {...action} /> : <View style={styles.balance} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: size.iconButton, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.xs },
  titles: { flex: 1 },
  centred: { textAlign: 'center' },
  balance: { width: size.iconButton },
});
