import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PlanProvider, type PlanState } from '../plan';
import { SessionContext, type Session } from '../sessionContext';

const IPHONE = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 59, right: 0, bottom: 34, left: 0 } };

type Props = { children: ReactNode; initialPlan?: PlanState; session?: Session };

/** What a screen needs around it in a test. Logged out unless `session` says otherwise. */
export function TestProviders({ children, initialPlan, session = { status: 'signed_out' } }: Props) {
  return (
    <SafeAreaProvider initialMetrics={IPHONE}>
      <SessionContext value={session}>
        <PlanProvider initialPlan={initialPlan}>{children}</PlanProvider>
      </SessionContext>
    </SafeAreaProvider>
  );
}
