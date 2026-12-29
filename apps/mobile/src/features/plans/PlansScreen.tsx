import type { PlanSummary } from '@aha/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, useRequest, type ApiFailure, type RequestState } from '../../api';
import { Header, IconButton, MessageScreen, Screen, Strip, Text, type IconButtonProps } from '../../components';
import { listPlans } from '../../savedPlans';
import { useSession } from '../../session';
import { color, radius, space } from '../../theme';
import { LoggedOut } from '../login/LoggedOut';
import { useGoBack } from '../login/useGoBack';
import { PlanRow } from './PlanRow';

/** Each login and each account gets a new list, so nobody sees somebody else's plans, not even for a moment. */
export function PlansScreen() {
  const session = useSession();
  // Only for a moment, when a link opens the list. Asking before the login is known would ask twice.
  if (session.status === 'loading') return <View style={styles.wait} />;
  return session.status === 'signed_out' ? <LoggedOut /> : <PlansList key={session.email} />;
}

function PlansList() {
  const router = useRouter();
  const goBack = useGoBack();
  const request = useRequest(useLoadOnReturn());
  const plans = useLastPlans(request);
  const account: IconButtonProps = {
    icon: 'account-circle-outline',
    label: 'Account',
    background: 'ground',
    onPress: () => router.navigate('/account'),
  };

  // The phone couldn't forget the refused login, so the session doesn't know yet.
  if (isSignedOut(request)) return <LoggedOut />;

  const failure = request.status === 'failed' ? { ...plansFailureText(request.error), retry: request.retry } : null;
  if (failure && !plans?.length) {
    return (
      <MessageScreen
        title={failure.title}
        body={failure.body}
        onBack={goBack}
        buttons={[{ label: 'Try again', onPress: failure.retry }]}
      />
    );
  }

  if (request.status === 'done' && request.data.length === 0) {
    return (
      <NoPlans account={account}>
        <MessageScreen
          title="No saved plans yet"
          body="Start a plan, then tap Save on the results."
          onBack={goBack}
          buttons={[{ label: 'Start a plan', onPress: () => router.navigate('/group') }]}
        />
      </NoPlans>
    );
  }

  return (
    <Screen background="lilac" header={<Header backBackground="ground" onBack={goBack} action={account} />}>
      <Text variant="display" accessibilityRole="header" style={styles.title}>
        Saved plans
      </Text>
      <View style={styles.sheet}>
        {failure ? <Strip text={failure.title} link={{ label: 'Try again', onPress: failure.retry }} /> : null}
        <Text variant="support" color="inkMuted" style={styles.topLine}>
          Plans are deleted 30 days after their last change. Opening one doesn&apos;t count.
        </Text>
        {plans?.length ? <PlanRows plans={plans} /> : <LoadingRows />}
        <View style={styles.belowSheet} />
      </View>
    </Screen>
  );
}

/** Changes when the person comes back to the screen, because a plan may have changed or been deleted meanwhile. */
function useLoadOnReturn() {
  const [load, setLoad] = useState(() => () => listPlans());
  const hasLeft = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (hasLeft.current) setLoad(() => () => listPlans());
      hasLeft.current = false;
      return () => {
        hasLeft.current = true;
      };
    }, []),
  );
  return load;
}

/** The newest plans that arrived. They stay while the list loads again, and when that fails, but not when the login is refused. */
function useLastPlans(request: RequestState<PlanSummary[]>): PlanSummary[] | null {
  const [last, setLast] = useState<PlanSummary[] | null>(null);
  const plans = request.status === 'done' ? request.data : isSignedOut(request) ? null : last;
  if (plans !== last) setLast(plans);
  return plans;
}

const isSignedOut = (request: RequestState<unknown>) => request.status === 'failed' && request.error.kind === 'signed_out';

/** The shared words say that everything entered is kept, but nothing is entered here. */
function plansFailureText(error: ApiFailure): { title: string; body: string } {
  const shared = failureText(error, WHAT_FAILED);
  switch (error.kind) {
    case 'offline':
      return { title: shared.title, body: CHECK_INTERNET };
    case 'unreachable':
    case 'timeout':
      return { title: WHAT_FAILED, body: CHECK_INTERNET };
    case 'server':
      return { title: shared.title, body: 'They are still saved. Something went wrong on our side. Try again.' };
    case 'rate_limited':
      return { title: shared.title, body: 'They are still saved. Wait a few minutes, then try again.' };
    default:
      return shared;
  }
}

const WHAT_FAILED = "We couldn't get your saved plans";
const CHECK_INTERNET = 'They are still saved. Check your internet, then try again.';

/** `MessageScreen` has no place for the account icon, so it lies over the top right corner, level with Back. */
function NoPlans({ account, children }: { account: IconButtonProps; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.fill}>
      {children}
      <View style={[styles.account, { top: insets.top + space.xs }]}>
        <IconButton {...account} />
      </View>
    </View>
  );
}

function PlanRows({ plans }: { plans: PlanSummary[] }) {
  const router = useRouter();
  const now = useNow();
  return plans.map((plan) => <PlanRow key={plan.id} plan={plan} now={now} onPress={() => router.navigate(`/plan/${plan.id}`)} />);
}

/** Keeps the days left right while the list stays open, also past midnight. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function LoadingRows() {
  return (
    <View accessible accessibilityLabel="Loading your saved plans" accessibilityState={{ busy: true }} style={styles.loading}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.loadingRow}>
          <View style={[styles.shape, styles.picture]} />
          <View style={styles.lines}>
            <View style={[styles.shape, styles.firstLine]} />
            <View style={[styles.shape, styles.secondLine]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wait: { flex: 1, backgroundColor: color.lilac },
  account: { position: 'absolute', right: space.lg },
  title: { paddingHorizontal: space.edge, paddingTop: space.sm, paddingBottom: space.lg },
  sheet: {
    flexGrow: 1,
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: 18,
    paddingBottom: space.md,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
    backgroundColor: color.paper,
  },
  // Keeps the sheet's colour under the home indicator, and when the list is pulled past its end.
  belowSheet: { position: 'absolute', top: '100%', left: 0, right: 0, height: 600, backgroundColor: color.paper },
  topLine: { paddingHorizontal: space.sm, paddingBottom: space.xs },
  loading: { gap: space.sm },
  loadingRow: {
    height: 92,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: color.ground,
  },
  shape: { borderRadius: radius.badge, backgroundColor: color.off },
  picture: { width: 48, height: 64, borderRadius: 16 },
  lines: { flex: 1, gap: 9 },
  firstLine: { width: '62%', height: 18 },
  secondLine: { width: '86%', height: 13 },
});
