import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { failureText } from '../../api';
import { Button, MessageScreen, Sheet } from '../../components';
import { usePlan } from '../../plan';
import { useSession } from '../../session';
import { color } from '../../theme';
import { isInForm, readUnsavedPlan, type UnsavedPlan } from '../../unsavedPlan';
import { canStillWork } from '../login/codeTimes';
import { useLoginFlow } from '../login/LoginFlow';
import { isStarted } from '../saved-plan/copyPlan';

/** Opens the plan that is kept on this phone where the person stopped: the code while it can still work, or else the form. */
export function FinishSavingScreen() {
  const router = useRouter();
  const { status } = useSession();
  const { resume } = useLoginFlow();
  const [attempt, setAttempt] = useState(0);
  const form = usePlan();
  /** Waits for a yes, because the form holds another plan. */
  const [waiting, setWaiting] = useState<UnsavedPlan | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const goHome = () => router.dismissTo('/');

  function open(unsaved: UnsavedPlan) {
    resume(unsaved);
    const isCodeNext = status === 'signed_out' && canStillWork(unsaved.codeSentAt ?? 0, Date.now());
    router.replace(isCodeNext ? '/code' : '/save');
  }
  const openOrAsk = useEffectEvent((unsaved: UnsavedPlan | null) => {
    if (!unsaved) return goHome();
    if (isStarted(form) && !isInForm(unsaved, form)) return setWaiting(unsaved);
    open(unsaved);
  });

  const isReady = status !== 'loading';
  useEffect(() => {
    if (!isReady) return;
    let isCurrent = true;
    readUnsavedPlan().then(
      (unsaved) => isCurrent && openOrAsk(unsaved),
      () => isCurrent && setHasFailed(true),
    );
    return () => {
      isCurrent = false;
    };
  }, [isReady, attempt]);

  if (!hasFailed) {
    return (
      <View style={styles.wait}>
        {waiting ? (
          <Sheet question="Replace the plan you're making?" body="It isn't saved, so it would be lost." onKeep={goHome}>
            <Button label="Replace it" kind="delete" onPress={() => open(waiting)} />
          </Sheet>
        ) : null}
      </View>
    );
  }
  return (
    <MessageScreen
      {...failureText({ kind: 'phone_storage' }, "We couldn't open your plan")}
      onBack={goHome}
      buttons={[
        {
          label: 'Try again',
          onPress: () => {
            setHasFailed(false);
            setAttempt(attempt + 1);
          },
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({ wait: { flex: 1, backgroundColor: color.lilac } });
