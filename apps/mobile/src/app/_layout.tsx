import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { PlanProvider } from '../plan';
import { SessionProvider } from '../session';
import { color } from '../theme';
import { useDropOldUnsavedPlan } from '../unsavedPlan';

export default function RootLayout() {
  const [fontLoaded, fontError] = useFonts({ PlusJakartaSans_500Medium, PlusJakartaSans_700Bold });
  useDropOldUnsavedPlan();
  if (!fontLoaded && !fontError) return null;

  return (
    <SessionProvider>
      <PlanProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.surface } }} />
      </PlanProvider>
    </SessionProvider>
  );
}
