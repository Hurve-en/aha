import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PlanProvider, type PlanState } from '../plan';

const IPHONE = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 59, right: 0, bottom: 34, left: 0 } };

/** What a screen needs around it in a test. */
export function TestProviders({ children, initialPlan }: { children: ReactNode; initialPlan?: PlanState }) {
  return (
    <SafeAreaProvider initialMetrics={IPHONE}>
      <PlanProvider initialPlan={initialPlan}>{children}</PlanProvider>
    </SafeAreaProvider>
  );
}
