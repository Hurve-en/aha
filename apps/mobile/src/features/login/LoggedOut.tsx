import { useRouter } from 'expo-router';

import { MessageScreen } from '../../components';
import { useGoBack } from './useGoBack';

/** In place of a screen that needs a login. Logging in comes back to that same screen. */
export function LoggedOut() {
  const router = useRouter();
  const goBack = useGoBack();
  return (
    <MessageScreen
      title="You're logged out"
      body="Log in again to open your saved plans. They are still saved."
      onBack={goBack}
      buttons={[{ label: 'Log in', onPress: () => router.push('/login') }]}
    />
  );
}
