import { Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { Button, ErrorBox, Link, Text, TextField } from '../../components';
import { useAnnouncement } from '../../components/useAnnouncement';
import { usePlan } from '../../plan';
import { savePlan } from '../../savedPlans';
import { enterCode, type LoginFailure } from '../../session';
import { space } from '../../theme';
import { useOpenSavedPlan } from '../save/useOpenSavedPlan';
import { CODE_WAIT_SECONDS, secondsUntil, secondsUntilNewCode, useNow } from './codeTimes';
import { FormScreen } from './FormScreen';
import { useLoginFlow } from './LoginFlow';
import { useOneTask } from './useOneTask';
import { loginErrorText } from './words';

const CODE_LENGTH = 6;
const BLOCKED_MS = 5 * 60_000;

export function CodeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const plan = usePlan();
  const { draft, code, sendCode, savingFailed } = useLoginFlow();
  const openSavedPlan = useOpenSavedPlan();
  const leaveLogin = useLeaveLogin();
  const [digits, setDigits] = useState('');
  const [failure, setFailure] = useState<{ error: LoginFailure; whatFailed: string } | null>(null);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [busyWords, setBusyWords] = useState('');
  const { isBusy, run } = useOneTask();

  const sentAt = code?.sentAt ?? 0;
  const now = useNow(Math.max(sentAt + CODE_WAIT_SECONDS * 1000, blockedUntil));
  const isBlocked = secondsUntil(blockedUntil, now) > 0;
  const secondsLeft = secondsUntilNewCode(sentAt, now);
  const canSendNew = !isBusy && !isBlocked && secondsLeft === 0;
  useAnnouncement(canSendNew ? 'You can send a new code' : null);

  // Opened without an email, such as by a link.
  if (!code) return <Redirect href="/login" />;
  const { email } = code;

  function fail(error: LoginFailure, whatFailed: string) {
    setFailure({ error, whatFailed });
    if (error.kind === 'wrong_code' || error.kind === 'too_many_tries') setDigits('');
    if (error.kind === 'too_many_tries') setBlockedUntil(Date.now() + BLOCKED_MS);
  }

  const submit = (entered: string) =>
    run(async (isOpen) => {
      setBusyWords('Checking the code');
      setFailure(null);
      const login = await enterCode(email, entered);
      if (!login.ok) {
        fail(login.error, "We couldn't check the code");
        return 'stay';
      }
      Keyboard.dismiss();
      if (!draft) {
        if (isOpen()) leaveLogin();
        return 'leave';
      }

      setBusyWords('Saving your plan');
      const saved = await savePlan({ ...draft, email, plan });
      if (!isOpen()) return 'leave';
      if (saved.ok) openSavedPlan(saved.data.id);
      // The plan belongs to another account, so there is nothing of theirs to go back to.
      else if (saved.error.kind === 'refused' && saved.error.code === 'not_found') router.dismissTo('/');
      else {
        savingFailed(saved.error);
        router.dismissTo('/save');
      }
      return 'leave';
    });

  const sendNew = () =>
    run(async () => {
      setBusyWords('Sending a new code');
      setFailure(null);
      setDigits('');
      const error = await sendCode(email);
      if (error) fail(error, "We couldn't send a new code");
      return 'stay';
    });

  const change = (text: string) => {
    if (isBusy) return;
    const typed = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setDigits(typed);
    setFailure(null);
    if (typed.length === CODE_LENGTH && typed !== digits) submit(typed);
  };

  const isWrong = failure?.error.kind === 'wrong_code';
  const isBoxShown = failure !== null && !isWrong && (isBlocked || failure.error.kind !== 'too_many_tries');
  const canRetry = isBoxShown && digits.length === CODE_LENGTH;

  return (
    <FormScreen
      title="Check your email"
      intro={`We sent a 6-digit code to ${email}. It works once, for 10 minutes.`}
      footer={
        isBusy || canRetry ? (
          <Button label={isBusy ? busyWords : 'Try again'} loading={isBusy} onPress={() => submit(digits)} />
        ) : undefined
      }
    >
      {isBoxShown ? <ErrorBox {...loginErrorText(failure.error, failure.whatFailed, draft !== null)} /> : null}
      <TextField
        label="6-digit code"
        value={digits}
        onChangeText={change}
        error={isWrong ? 'That code is wrong or has expired. Only the newest code works.' : null}
        disabled={isBlocked}
        autoFocus
        // Without a `maxLength`, because it would cut a code that is pasted with spaces.
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxFontSizeMultiplier={2}
        style={digits ? styles.digits : undefined}
      />
      {isBusy ? null : (
        <View style={styles.links}>
          {canSendNew ? <Link label="Send a new code" onPress={sendNew} /> : null}
          {!canSendNew && !isBlocked ? (
            <Text variant="support" color="inkMuted" style={styles.countdown}>
              {`New code in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`}
            </Text>
          ) : null}
          <Link label="Change the email" onPress={() => router.dismissTo({ pathname: '/login', params })} />
        </View>
      )}
    </FormScreen>
  );
}

/** Closes the login screens. What was open before them is there again, unless they were opened for the saved plans. */
function useLeaveLogin() {
  const router = useRouter();
  const navigation = useNavigation();
  const { next } = useLocalSearchParams();
  return () => {
    const opener = navigation.getParent();
    if (next === 'plans') router.replace('/plans');
    else if (opener?.canGoBack()) opener.goBack();
    else router.replace('/');
  };
}

const styles = StyleSheet.create({
  digits: { fontSize: 24, letterSpacing: 6.7, fontVariant: ['tabular-nums'] },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.lg },
  countdown: { paddingVertical: space.md },
});
