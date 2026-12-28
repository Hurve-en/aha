import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Screen, Text, usePhoneLayout } from '../components';
import { HomePicture } from '../features/group/HomePicture';
import { space } from '../theme';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, isCompact, isStacked } = usePhoneLayout();

  return (
    <Screen
      background="lilac"
      hasFooterSheet
      footer={<Button label="Start a plan" onPress={() => router.navigate('/group')} />}
    >
      <View style={[styles.words, { paddingTop: insets.top + (isCompact ? space.md : space.edge) }]}>
        <Text variant="display" accessibilityRole="header" style={isCompact ? styles.compactTitle : styles.title}>
          Meet somewhere fair for everyone
        </Text>
        <Text>
          Add who&apos;s coming and pick what to do. AHA finds up to 5 outings in Cebu and compares everyone&apos;s travel.
        </Text>
      </View>
      {isStacked ? null : <HomePicture width={width} isCompact={isCompact} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: { flexGrow: 1, paddingHorizontal: space.edge, paddingBottom: space.lg, gap: space.md },
  title: { fontSize: 46, lineHeight: 49, letterSpacing: -1.4 },
  compactTitle: { fontSize: 38, lineHeight: 40 },
});
