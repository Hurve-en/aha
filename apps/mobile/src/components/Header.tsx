import { StyleSheet, View } from 'react-native';

import { size, space } from '../theme';
import { IconButton, type IconButtonProps } from './IconButton';
import { Text } from './Text';

export type HeaderProps = { title: string; subtitle?: string; onBack: () => void; action?: IconButtonProps };

/** The bar at the top of every screen except Home. */
export function Header({ title, subtitle, onBack, action }: HeaderProps) {
  return (
    <View style={styles.bar}>
      <IconButton icon="chevron-left" label="Back" onPress={onBack} />
      <View style={styles.titles}>
        <Text variant="name" accessibilityRole="header" numberOfLines={2} style={styles.centred}>
          {title}
        </Text>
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
  bar: { minHeight: size.iconButton, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs },
  titles: { flex: 1 },
  centred: { textAlign: 'center' },
  balance: { width: size.iconButton },
});
