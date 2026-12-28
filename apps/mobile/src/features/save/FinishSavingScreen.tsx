import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { failureText } from '../../api';
import { MessageScreen } from '../../components';
import { useSession } from '../../session';
import { color } from '../../theme';
import { readUnsavedPlan, type UnsavedPlan } from '../../unsavedPlan';
import { canStillWork } from '../login/codeTimes';
import { useLoginFlow } from '../login/LoginFlow';

/** Opens the plan that is kept on this phone where the person stopped: the code while it can still work, or else the form. */
export function FinishSavingScreen() {
  const router = useRouter();
  const { status } = useSession();
  const { resume } = useLoginFlow();
  const [attempt, setAttempt] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const goHome = () => router.dismissTo('/');

  const open = useEffectEvent((unsaved: UnsavedPlan | null) => {
    if (!unsaved) return goHome();
    resume(unsaved);
    const isCodeNext = status === 'signed_out' && canStillWork(unsaved.codeSentAt ?? 0, Date.now());
    router.replace(isCodeNext ? '/code' : '/save');
  });

  const isReady = status !== 'loading';
  useEffect(() => {
    if (!isReady) return;
    let isCurrent = true;
    readUnsavedPlan().then(
      (unsaved) => isCurrent && open(unsaved),
      () => isCurrent && setHasFailed(true),
    );
    return () => {
      isCurrent = false;
    };
  }, [isReady, attempt]);

  if (!hasFailed) return <View style={styles.wait} />;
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
