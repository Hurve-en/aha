import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Link, Screen, Strip, Text, usePhoneLayout } from '../components';
import { HomePicture } from '../features/group/HomePicture';
import { UnsavedCard, useUnsaved } from '../features/save/UnsavedCard';
import { useSession } from '../session';
import { space } from '../theme';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, isCompact, isStacked } = usePhoneLayout();
  const { status } = useSession();
  const { deleted } = useLocalSearchParams();
  const unsaved = useUnsaved();
  const isDeleted = deleted === '1' && status === 'signed_out';

  // Said once: leaving Home takes it away.
  const navigation = useNavigation<{ setParams: (params: object) => void }>();
  useFocusEffect(useCallback(() => () => navigation.setParams({ deleted: undefined }), [navigation]));

  return (
    <Screen
      background="lilac"
      hasFooterSheet
      footer={
        <>
          {isDeleted ? <Strip text="Your account and saved plans are deleted." icon="check" /> : null}
          {unsaved ? <UnsavedCard unsaved={unsaved} /> : null}
          <Button label="Start a plan" onPress={() => router.navigate('/group')} />
          <View style={styles.link}>
            {status === 'signed_in' ? <Link label="Saved plans" onPress={() => router.push('/plans')} /> : null}
            {status === 'signed_out' ? (
              <Link label="Log in to open saved plans" onPress={() => router.push('/login?next=plans')} />
            ) : null}
          </View>
        </>
      }
    >
      <View style={[styles.words, { paddingTop: insets.top + (isCompact ? space.md : space.edge) }]}>
        <Text variant="display" accessibilityRole="header" style={isCompact ? styles.compactTitle : styles.title}>
          Meet somewhere fair for everyone
        </Text>
        <Text>
          Add who&apos;s coming and pick what to do. AHA finds up to 5 outings in Cebu and compares everyone&apos;s travel.
        </Text>
      </View>
      {isStacked ? null : <HomePicture width={width} isCompact={isCompact || isDeleted || unsaved !== null} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: 'center' },
  words: { flexGrow: 1, paddingHorizontal: space.edge, paddingBottom: space.lg, gap: space.md },
  title: { fontSize: 46, lineHeight: 49, letterSpacing: -1.4 },
  compactTitle: { fontSize: 38, lineHeight: 40 },
});
