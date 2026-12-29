import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { failureText } from '../../api';
import { Button, Link, Sheet, Text } from '../../components';
import { usePlan } from '../../plan';
import { useSession } from '../../session';
import { color, radius, space } from '../../theme';
import { isInForm, readUnsavedPlan, removeUnsavedPlan, type UnsavedPlan } from '../../unsavedPlan';
import { useOneTask } from '../login/useOneTask';

/** The plan whose saving was interrupted, read again whenever the screen is shown. Only for the account it was read for. */
export function useUnsaved(): { unsaved: UnsavedPlan | null; forget: () => void } {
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
  return { unsaved: found?.account === account ? found.unsaved : null, forget: () => setFound(null) };
}

export function UnsavedCard({ unsaved, onRemoved }: { unsaved: UnsavedPlan; onRemoved: () => void }) {
  const { title, savedAt } = unsaved;
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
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
      <View style={styles.links}>
        <Link label="Finish saving" onPress={() => router.push('/finish-saving')} />
        <Link label="Remove" accessibilityLabel={`Remove ${title}`} onPress={() => setIsAsking(true)} />
      </View>
      {isAsking ? <RemoveSheet unsaved={unsaved} onRemoved={onRemoved} onKeep={() => setIsAsking(false)} /> : null}
    </View>
  );
}

function RemoveSheet({ unsaved, onRemoved, onKeep }: { unsaved: UnsavedPlan; onRemoved: () => void; onKeep: () => void }) {
  const form = usePlan();
  const [hasFailed, setHasFailed] = useState(false);
  const { isBusy, run } = useOneTask();

  const remove = () =>
    run(async () => {
      try {
        await removeUnsavedPlan();
      } catch {
        setHasFailed(true);
        return 'stay';
      }
      if (isInForm(unsaved, form)) form.startOver();
      onRemoved();
      return 'leave';
    });

  return (
    <Sheet
      question={`Remove “${unsaved.title}”?`}
      body="It isn't saved, so it will be gone from this phone. This can't be undone."
      onKeep={onKeep}
      busy={isBusy}
      error={hasFailed ? failureText({ kind: 'phone_storage' }, "We couldn't remove the plan") : null}
    >
      <Button label="Remove plan" kind="delete" loading={isBusy} onPress={remove} />
    </Sheet>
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
  links: { flexDirection: 'row', gap: space.lg },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
});
