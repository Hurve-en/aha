import { StyleSheet, View } from 'react-native';

import { Text } from '../../components';
import { color, size, space } from '../../theme';

export function ColumnTitles() {
  return (
    <View style={styles.titles}>
      <Text variant="label" color="inkMuted" style={styles.title}>
        Fairest first
      </Text>
      <Text variant="label" color="inkMuted" style={styles.title}>
        Longest trip, without traffic
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titles: {
    minHeight: size.columnHeader,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  title: { flexShrink: 1 },
});
