import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Link, Text } from '../../components';
import { useSession } from '../../session';
import { color, radius, space } from '../../theme';
import { readUnsavedPlan, type UnsavedPlan } from '../../unsavedPlan';

/** The plan whose saving was interrupted, read again whenever the screen is shown. Only for the account it was read for. */
export function useUnsaved(): UnsavedPlan | null {
  const session = useSession();
  const account = session.status === 'signed_in' ? session.email : session.status;
  const [found, setFound] = useState<{ account: string; unsaved: UnsavedPlan | null } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let isCurrent = true;
      const show = (unsaved: UnsavedPlan | null) => {
        if (isCurrent) setFound({ account, unsaved });
      };
      // If the phone's storage fails, Home works without the card.
      readUnsavedPlan().then(show, () => show(null));
      return () => {
        isCurrent = false;
      };
    }, [account]),
  );
  return found?.account === account ? found.unsaved : null;
}

export function UnsavedCard({ unsaved: { title, savedAt } }: { unsaved: UnsavedPlan }) {
  const router = useRouter();
  // It is kept for exactly a day.
  const isFromToday = new Date(savedAt).toDateString() === new Date().toDateString();
  return (
    <View style={styles.card}>
      <View style={styles.words}>
        <Text variant="name">{title}</Text>
        <Text variant="support" color="inkMuted">
          {`Not saved yet. Kept until ${isFromToday ? 'tomorrow' : 'later today'}.`}
        </Text>
      </View>
      <Link label="Finish saving" onPress={() => router.push('/finish-saving')} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.map,
    backgroundColor: color.paper,
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
});
