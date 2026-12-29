import { Geologica_500Medium } from '@expo-google-fonts/geologica/500Medium';
import { Geologica_700Bold } from '@expo-google-fonts/geologica/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { PrivacyCover } from '../components';
import { Opening } from '../features/opening/Opening';
import { PlanProvider } from '../plan';
import { SessionProvider } from '../session';
import { color } from '../theme';
import { DropUnsavedPlan } from '../unsavedPlan';

export default function RootLayout() {
  const [fontLoaded, fontError] = useFonts({ Geologica_500Medium, Geologica_700Bold });
  return (
    <Opening isReady={fontLoaded || fontError !== null}>
      <SessionProvider>
        <DropUnsavedPlan />
        <PlanProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />
          <PrivacyCover />
        </PlanProvider>
      </SessionProvider>
    </Opening>
  );
}
