import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button, ErrorBox, Text, TextField } from '../../components';
import type { LoginFailure } from '../../session';
import { FormScreen } from './FormScreen';
import { useLoginFlow } from './LoginFlow';
import { useOneTask } from './useOneTask';
import { loginErrorText } from './words';

const LOOKS_LIKE_EMAIL = /^\S+@\S+\.\S+$/;

/** The same words and the same next screen for everyone, so it never shows whether an email has an account. */
export function EmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { draft, email, sendCode } = useLoginFlow();
  const [typed, setTyped] = useState(email);
  const [failure, setFailure] = useState<LoginFailure | null>(null);
  const { isBusy, run } = useOneTask();
  const isInvalid = failure?.kind === 'invalid_email';

  const submit = (address: string) =>
    run(async (isOpen) => {
      setFailure(null);
      const problem: LoginFailure | null = LOOKS_LIKE_EMAIL.test(address.trim()) ? await sendCode(address) : { kind: 'invalid_email' };
      setFailure(problem);
      if (!problem && isOpen()) router.push({ pathname: '/code', params });
      return 'stay';
    });

  return (
    <FormScreen
      title="Your email"
      intro="Where should we send your code?"
      footer={<Button label={failure && !isInvalid ? 'Try again' : 'Send code'} loading={isBusy} onPress={() => submit(typed)} />}
    >
      {failure && !isInvalid ? <ErrorBox {...loginErrorText(failure, "We couldn't send your code", draft !== null)} /> : null}
      <TextField
        label="Email"
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setFailure(null);
        }}
        error={isInvalid ? 'Check the address. It should look like name@example.com.' : null}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="send"
        submitBehavior="submit"
        // The field's own text, because `typed` is still an older one when the phone is busy.
        onSubmitEditing={({ nativeEvent }) => submit(nativeEvent.text)}
      />
      <Text variant="support" color="inkMuted">
        We&apos;ll email you a 6-digit code. If you&apos;re new, this also makes your account.
      </Text>
    </FormScreen>
  );
}
