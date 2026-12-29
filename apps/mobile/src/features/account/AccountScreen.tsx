import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { failureText, useRequest, type ApiFailure } from '../../api';
import { Button, ErrorBox, Face, Sheet, Text, usePhoneLayout } from '../../components';
import { listPlans, useAccountActions } from '../../savedPlans';
import { useSession } from '../../session';
import { color, space } from '../../theme';
import { FormScreen } from '../login/FormScreen';
import { LoggedOut } from '../login/LoggedOut';
import { useOneTask } from '../login/useOneTask';
import { leaveDeletedNews, type DeletedNews } from './deletedNews';
import { deleteBody, deleteFailureText, mayBeDeleted, type Certainty } from './words';

/** Starts over at every login, so what happened to one account is never said about the next. */
export function AccountScreen() {
  const session = useSession();
  const email = session.status === 'signed_in' ? session.email : null;
  const [login, setLogin] = useState({ email, count: 0 });
  if (email !== login.email) setLogin({ email, count: login.count + (email ? 1 : 0) });
  return <Account key={login.count} />;
}

function Account() {
  const router = useRouter();
  const session = useSession();
  const { isStacked } = usePhoneLayout();
  const { logOut } = useAccountActions();
  const [logOutError, setLogOutError] = useState<ApiFailure | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  /** A try to delete had no clear answer. Kept here, so closing the sheet doesn't forget it. */
  const [certainty, setCertainty] = useState<Certainty>('kept');
  const { isBusy, run } = useOneTask();

  // The sheet stays while it works, because deleting also logs out.
  if (session.status === 'signed_out' && !isBusy && !isAsking) return <LoggedOut />;
  if (session.status === 'loading') return <View style={styles.wait} />;

  const leave = () =>
    run(async () => {
      setLogOutError(null);
      const result = await logOut();
      if (!result.ok) {
        setLogOutError(result.error);
        return 'stay';
      }
      router.dismissTo('/');
      return 'leave';
    });

  return (
    <FormScreen title="Account">
      {logOutError ? <ErrorBox {...failureText(logOutError, "We couldn't log you out")} /> : null}
      <View style={styles.person}>
        {isStacked ? null : <Face index={0} size={FACE} />}
        <View style={styles.fill}>
          <Text variant="support" color="inkMuted">
            Logged in as
          </Text>
          <Text variant="name">{session.status === 'signed_in' ? session.email : ''}</Text>
        </View>
      </View>
      <Button label="Log out" kind="second" loading={isBusy} onPress={leave} />
      <Text variant="support" color="inkMuted">
        Your saved plans stay. A plan that isn&apos;t saved yet is removed from this phone.
      </Text>
      <View style={styles.space} />
      <Text variant="support" color="inkMuted">
        Deletes your login and every saved plan.
      </Text>
      <Button label="Delete account" kind="startDelete" onPress={() => setIsAsking(true)} />
      {isAsking ? (
        <DeleteSheet
          certainty={certainty}
          onCertainty={setCertainty}
          onClose={() => setIsAsking(false)}
        />
      ) : null}
    </FormScreen>
  );
}

type DeleteSheetProps = { certainty: Certainty; onCertainty: (certainty: Certainty) => void; onClose: () => void };

function DeleteSheet({ certainty, onCertainty, onClose }: DeleteSheetProps) {
  const router = useRouter();
  const { deleteAccount, logOut } = useAccountActions();
  const plans = useRequest(listPlans);
  const [error, setError] = useState<ApiFailure | null>(null);
  const { isBusy, run } = useOneTask();

  const confirm = () =>
    run(async (isOpen) => {
      let news: DeletedNews = certainty === 'deleted' ? 'deleted' : 'maybe';
      let result = await deleteAccount();
      if (!result.ok && result.error.kind === 'signed_out') {
        // Closed by another login, which must stay.
        if (!isOpen()) return 'leave';
        if (certainty === 'kept') {
          onClose();
          return 'leave';
        }
        // Probably the first try did work, and its answer got lost. This phone still has to forget the rest.
        result = await logOut();
      } else if (result.ok || result.error.kind === 'phone_storage') {
        news = 'deleted';
      }
      if (!result.ok) {
        setError(result.error);
        if (mayBeDeleted(result.error)) onCertainty(news);
        return 'stay';
      }
      leaveDeletedNews(news);
      router.dismissTo('/');
      return 'leave';
    });

  return (
    <Sheet
      question="Delete your account?"
      body={deleteBody(plans.status === 'done' && certainty === 'kept' ? plans.data.length : null)}
      onKeep={onClose}
      busy={isBusy}
      error={error ? deleteFailureText(error, certainty) : null}
    >
      <Button label={error ? 'Try again' : 'Delete account'} kind="delete" loading={isBusy} onPress={confirm} />
    </Sheet>
  );
}

const FACE = 56;

const styles = StyleSheet.create({
  wait: { flex: 1, backgroundColor: color.lilac },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  space: { flexGrow: 1 },
});
