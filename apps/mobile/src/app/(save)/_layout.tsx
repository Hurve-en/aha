import { Stack } from 'expo-router';

import { LoginFlowProvider } from '../../features/login/LoginFlow';
import { color } from '../../theme';

/** Saving and logging in are one flow. It closes as a whole, and shows again what was open before it. */
export default function SaveLayout() {
  return (
    <LoginFlowProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.lilac } }} />
    </LoginFlowProvider>
  );
}
