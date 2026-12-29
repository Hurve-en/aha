import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import { useRequest } from '../../api';
import { MessageScreen } from '../../components';
import { usePlan } from '../../plan';
import { getPlan } from '../../savedPlans';
import { useSession } from '../../session';
import { LoggedOut } from '../login/LoggedOut';
import { useGoBack } from '../login/useGoBack';
import { Loading } from '../results/Loading';
import { OpenPlan } from './OpenPlan';
import { PlanGone } from './PlanGone';
import { openFailureText } from './words';

const FACES_WHILE_LOADING = 3;

export function SavedPlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useSession();
  const goBack = useGoBack();
  const request = useRequest(useCallback(() => getPlan(id), [id]));
  const { savedAs, startOver } = usePlan();
  const [isJustSaved] = useState(savedAs === id);

  // The form is saved now. Here and not while saving, because the save form closes itself when it is empty.
  const clearForm = useEffectEvent(startOver);
  useEffect(() => {
    if (isJustSaved) clearForm();
  }, [isJustSaved]);

  if (status === 'signed_out') return <LoggedOut />;
  if (status === 'loading' || request.status === 'loading') {
    return <Loading title="Opening your plan" peopleCount={FACES_WHILE_LOADING} onBack={goBack} />;
  }
  if (request.status === 'done') return <OpenPlan opened={request.data} isJustSaved={isJustSaved} />;
  if (request.error.kind === 'refused') return <PlanGone />;
  return (
    <MessageScreen
      {...openFailureText(request.error)}
      onBack={goBack}
      buttons={[{ label: 'Try again', onPress: request.retry }]}
    />
  );
}
