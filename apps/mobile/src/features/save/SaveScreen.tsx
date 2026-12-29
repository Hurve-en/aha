import type { PlanSummary, PlanView } from '@aha/api';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';

import { useRequest, type ApiResult } from '../../api';
import { Button, ErrorBox, Link, Text, TextField } from '../../components';
import { ORGANIZER_ID, usePlan, type Traveller } from '../../plan';
import { getPlan, listPlans, savePlan } from '../../savedPlans';
import { useSession } from '../../session';
import { findSaveProblem, isSameName, type SaveProblem } from '../../unsavedPlan';
import { FormScreen } from '../login/FormScreen';
import { useLoginFlow } from '../login/LoginFlow';
import { useOneTask } from '../login/useOneTask';
import { useOpenSavedPlan } from './useOpenSavedPlan';
import { copyTitle, fieldErrorText, saveFailureText, titleFromStops } from './words';

/** A friend whose name must change. The label keeps the old name while a new one is typed. */
type NameToFix = { id: string; label: string };

export function SaveScreen() {
  const router = useRouter();
  const plan = usePlan();
  const session = useSession();
  const { draft, email, saveError, setSaveError, startSaving } = useLoginFlow();
  const openSavedPlan = useOpenSavedPlan();
  const lastName = useLastOrganizerName();
  const [title, setTitle] = useState(draft?.title ?? (plan.copyOf ? copyTitle(plan.copyOf, plan.stops) : undefined));
  const [organizerName, setOrganizerName] = useState(draft?.organizerName ?? plan.copyOf?.organizerName);
  const [problem, setProblem] = useState<SaveProblem | null>(null);
  const [namesToFix, setNamesToFix] = useState<NameToFix[]>([]);
  const { isBusy, run } = useOneTask();

  // Also when somebody else logs in, because their form starts empty.
  const isEmpty = plan.stops.length === 0 || plan.travellers.some(({ area }) => !area);
  useEffect(() => {
    if (isEmpty) router.dismissTo('/');
  }, [isEmpty, router]);
  if (isEmpty) return null;

  const typed = { title: title ?? titleFromStops(plan.stops), organizerName: organizerName ?? lastName ?? '' };
  const nameOf = ({ id, name }: Traveller) => (id === ORGANIZER_ID ? typed.organizerName : name);
  const sameNamed = (travellerId: string) => {
    const person = plan.travellers.find(({ id }) => id === travellerId);
    return person ? plan.travellers.filter((other) => isSameName(nameOf(other), nameOf(person))) : [];
  };

  function showProblem(found: SaveProblem) {
    setProblem(found);
    if (found.field === 'title') return;
    const people = found.problem === 'repeated' ? sameNamed(found.travellerId) : plan.travellers.filter(({ id }) => id === found.travellerId);
    const added = people
      .filter(({ id }) => id !== ORGANIZER_ID && !namesToFix.some((shown) => shown.id === id))
      .map((friend) => ({ id: friend.id, label: `${friend.name.trim() || 'Friend'}, from ${friend.area?.name}` }));
    setNamesToFix([...namesToFix, ...added]);
  }

  const submit = () =>
    run(async (isOpen) => {
      setSaveError(null);
      const found = findSaveProblem({ ...typed, plan });
      if (found) {
        showProblem(found);
        return 'stay';
      }
      Keyboard.dismiss();
      if (session.status !== 'signed_in') {
        const kept = await startSaving(typed);
        if (!kept.ok) setSaveError(kept.error);
        else if (isOpen()) router.push('/login');
        return 'stay';
      }
      const saved = await savePlan({ ...typed, email, plan });
      if (!saved.ok) {
        setSaveError(saved.error);
        return 'stay';
      }
      if (isOpen()) openSavedPlan(saved.data.id);
      return 'leave';
    });

  /** Typing takes the old message away. */
  const change = (update: (text: string) => void) => (text: string) => {
    update(text);
    setProblem(null);
  };
  const repeated = problem?.problem === 'repeated' ? sameNamed(problem.travellerId) : [];
  const errorOf = (travellerId: string) =>
    problem?.field === 'name' && problem.travellerId === travellerId ? fieldErrorText(problem) : null;
  const isRepeated = (travellerId: string) => repeated.some(({ id }) => id === travellerId);

  return (
    <FormScreen
      title="Save this plan"
      footer={
        <>
          <Text variant="support" color="inkMuted" style={styles.centred}>
            {session.status === 'signed_in' ? `Saving as ${session.email}` : 'Next: your email, so you can open it again.'}
          </Text>
          <Button
            label={saveError ? 'Try again' : session.status === 'signed_in' ? 'Save plan' : 'Continue'}
            loading={isBusy || session.status === 'loading'}
            onPress={submit}
          />
        </>
      }
    >
      {repeated.length > 0 ? <ErrorBox {...repeatedText(repeated, nameOf)} /> : null}
      {saveError ? <ErrorBox {...saveFailureText(saveError)} /> : null}
      {saveError?.kind === 'refused' && saveError.code === 'too_many_plans' ? (
        <Link label="See saved plans" onPress={() => router.push('/plans')} />
      ) : null}
      <TextField
        label="Plan title"
        value={typed.title}
        onChangeText={change(setTitle)}
        error={problem?.field === 'title' ? fieldErrorText(problem) : null}
        disabled={isBusy}
      />
      <TextField
        label="Your name"
        value={typed.organizerName}
        onChangeText={change(setOrganizerName)}
        placeholder="So friends know who made it"
        autoComplete="name"
        error={errorOf(ORGANIZER_ID)}
        isOutlinedAsWrong={isRepeated(ORGANIZER_ID)}
        disabled={isBusy}
      />
      {namesToFix.map(({ id, label }) => (
        <TextField
          key={id}
          label={label}
          value={plan.travellers.find((friend) => friend.id === id)?.name ?? ''}
          onChangeText={change((name) => plan.rename(id, name))}
          error={errorOf(id)}
          isOutlinedAsWrong={isRepeated(id)}
          autoFocus={problem?.field === 'name' && problem.travellerId === id}
          disabled={isBusy}
        />
      ))}
      <Text variant="support" color="inkMuted">
        We store everyone&apos;s names and areas with the plan, and delete them 30 days after its last change, or after you last
        chose to keep it.
      </Text>
    </FormScreen>
  );
}

function repeatedText(people: Traveller[], nameOf: (person: Traveller) => string) {
  const [name = ''] = people.map((person) => nameOf(person).trim());
  const count = people.length === 2 ? 'Two' : String(people.length);
  const who = people.some(({ id }) => id === ORGANIZER_ID) ? 'people' : 'friends';
  return { title: `${count} ${who} are called ${name}`, body: `Give one a different name, such as ${name} R.` };
}

/** From the account's newest plan, so the phone doesn't have to keep a name. Without an answer, the field stays empty. */
function useLastOrganizerName(): string | undefined {
  const lastPlan = useRequest<PlanView | PlanSummary[]>(
    useCallback(async (): Promise<ApiResult<PlanView | PlanSummary[]>> => {
      const plans = await listPlans();
      const newest = plans.ok ? plans.data[0] : undefined;
      return newest ? getPlan(newest.id) : plans;
    }, []),
  );
  return lastPlan.status === 'done' && 'names' in lastPlan.data ? lastPlan.data.names[0] : undefined;
}

const styles = StyleSheet.create({ centred: { textAlign: 'center' } });
