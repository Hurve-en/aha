import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Link, Screen, Strip, Text, usePhoneLayout, type StripProps } from '../components';
import { takeDeletedNews, type DeletedNews } from '../features/account/deletedNews';
import { HomePicture } from '../features/group/HomePicture';
import { useOpening } from '../features/opening/Opening';
import { UnsavedCard, useUnsaved } from '../features/save/UnsavedCard';
import { useSession } from '../session';
import { space } from '../theme';

const DELETED_STRIPS: Record<DeletedNews, StripProps> = {
  deleted: { text: 'Your account and saved plans are deleted.', icon: 'check' },
  maybe: { text: "Your account may be deleted, but we couldn't check.", icon: 'alert-circle-outline' },
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, isCompact, isStacked } = usePhoneLayout();
  const { sheet } = useOpening();
  const { status } = useSession();
  const { unsaved, forget } = useUnsaved();
  const [deletedNews, setDeletedNews] = useState<DeletedNews | null>(null);

  // Said once: leaving Home takes it away.
  useFocusEffect(
    useCallback(() => {
      setDeletedNews(takeDeletedNews());
      return () => setDeletedNews(null);
    }, []),
  );

  return (
    <Screen
      background="lilac"
      footerSheet={sheet}
      footer={
        <>
          {deletedNews ? <Strip {...DELETED_STRIPS[deletedNews]} /> : null}
          {unsaved ? <UnsavedCard unsaved={unsaved} onRemoved={forget} /> : null}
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
      {isStacked ? null : <HomePicture width={width} isCompact={isCompact || deletedNews !== null || unsaved !== null} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: 'center' },
  words: { flexGrow: 1, paddingHorizontal: space.edge, paddingBottom: space.lg, gap: space.md },
  title: { fontSize: 46, lineHeight: 49, letterSpacing: -1.4 },
  compactTitle: { fontSize: 38, lineHeight: 40 },
});
