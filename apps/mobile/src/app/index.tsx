import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Screen, Text } from '../components';
import { HomePicture } from '../features/group/HomePicture';
import { color, radius, space } from '../theme';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <Screen footer={<Button label="Start a plan" onPress={() => router.navigate('/group')} />}>
      <View style={styles.picture}>
        <HomePicture />
        <Text
          variant="label"
          weight="medium"
          color="inkMuted"
          style={[styles.example, { top: insets.top + space.sm }]}
        >
          Example map
        </Text>
      </View>
      <View style={styles.words}>
        <Text variant="display" accessibilityRole="header">
          Meet somewhere fair for everyone
        </Text>
        <Text color="inkMuted">
          Add who&apos;s coming and pick what to do. AHA finds up to 5 outings in Cebu and
          compares everyone&apos;s travel.
        </Text>
      </View>
    </Screen>
  );
}

const MIN_PICTURE = 240;

const styles = StyleSheet.create({
  picture: { flexGrow: 1, flexBasis: MIN_PICTURE, minHeight: MIN_PICTURE, overflow: 'hidden' },
  example: {
    position: 'absolute',
    right: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.badge,
    backgroundColor: color.ground,
  },
  words: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.lg, gap: space.md },
});
