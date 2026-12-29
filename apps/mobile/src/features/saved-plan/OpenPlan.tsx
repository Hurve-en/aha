import type { Outing, OutingStop, PlanView } from '@aha/api';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listAreas, type ApiFailure, type ApiResult } from '../../api';
import { Button, IconButton, isAnything, KindPicture, Link, MessageScreen, Sheet, Strip, Text, usePhoneLayout, type SheetProps } from '../../components';
import { usePlan, type PlanState } from '../../plan';
import {
  declinePlaces,
  deletePlan,
  finalizePlan,
  keepPlan,
  restoreAllPlaces,
  restorePlaces,
  undoFinal,
} from '../../savedPlans';
import { color, radius, size, space } from '../../theme';
import { readUnsavedPlan, removeUnsavedPlan } from '../../unsavedPlan';
import { useGoBack } from '../login/useGoBack';
import { sendToChat } from '../results/leaveApp';
import { OutingResults } from '../results/OutingResults';
import { copyOf, hasSameAnswers, isStarted, peopleOf } from './copyPlan';
import { FinalOuting } from './FinalOuting';
import { JustSaved } from './JustSaved';
import { OptionRow } from './OptionRow';
import { PlanGone } from './PlanGone';
import { usePlanChanges, type Change } from './usePlanChanges';
import { closedNames, deletionDay, placesDeclined, seeMoreWords, startAgainQuestion } from './words';

type Asking = { about: 'options' | 'startAgain' | 'delete' | 'undoFinal' } | { about: 'decline'; outing: Outing } | { about: 'copy'; copy: PlanState };

/** One plan of the person who is logged in. Its parent removes it when the account changes. */
export function OpenPlan({ opened, isJustSaved }: { opened: PlanView; isJustSaved: boolean }) {
  const router = useRouter();
  const goBack = useGoBack();
  const form = usePlan();
  const { isStacked } = usePhoneLayout();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [isLast, setIsLast] = useState(false);
  const { plan, setPlan, version, notice, setNotice, running, failure, setFailure, isGone, show, start } = usePlanChanges(
    opened,
    isJustSaved ? { text: `Saved. It will be deleted on ${deletionDay(opened)}.`, icon: 'check' } : null,
    () => {
      setAsking(null);
      setIsLast(false);
    },
  );
  /** What "Undo" brings back. */
  const [lastDeclined, setLastDeclined] = useState<string[]>([]);
  /** The place that can't be declined, because nothing would be left. */
  const [staying, setStaying] = useState<OutingStop | null>(null);
  const people = useMemo(() => peopleOf(plan), [plan]);

  if (isGone) return <PlanGone />;

  const { id, outings, declined_count: declinedCount, final_outing: final } = plan;
  const ask = (next: Asking | null) => {
    setFailure(null);
    setStaying(null);
    setAsking(next);
  };

  const change = (
    name: Change,
    request: () => Promise<ApiResult<PlanView>>,
    declined: string[] = lastDeclined,
    onRefused?: (error: ApiFailure) => boolean,
  ) =>
    start(name, request, {
      onDone: (changed) => {
        ask(null);
        setLastDeclined(declined);
        setIsLast(false);
        show(changed);
      },
      onRefused,
    });

  const decline = (name: Change, stops: OutingStop[], onNothingLeft: () => void) => {
    const ids = stops.map((stop) => stop.id);
    setStaying(null);
    return change(name, () => declinePlaces(id, ids), ids, (error) => {
      const isNothingLeft = error.kind === 'refused' && error.code === 'nothing_left';
      if (isNothingLeft) onNothingLeft();
      return isNothingLeft;
    });
  };
  const declineOne = (stop: OutingStop) =>
    decline(`decline ${stop.id}`, [stop], () => {
      ask(null);
      setStaying(stop);
    });
  const seeMore = () => decline('seeMore', outings.flatMap(({ stops }) => stops.slice(0, 1)), () => setIsLast(true));
  const undo = () => change('undo', () => restorePlaces(id, lastDeclined), []);
  const startAgain = () => change('startAgain', () => restoreAllPlaces(id), []);
  const finalizing = ({ stops }: Outing): Change => `finalize ${stops[0]?.id}`;
  const makeFinal = (outing: Outing) => change(finalizing(outing), () => finalizePlan(id, outing.stops.map((stop) => stop.id)));
  const reopen = () => change('undoFinal', () => undoFinal(id));

  const keep = () =>
    start('keep', () => keepPlan(id), {
      onDone: (kept) => {
        ask(null);
        setPlan({ ...plan, deletes_at: kept.deletes_at });
        setNotice({ text: `Kept. It will be deleted on ${deletionDay(kept)}.`, icon: 'check' });
      },
    });

  const remove = () =>
    start('delete', () => deletePlan(id), {
      onDone: (_nothing, isOpen) => {
        if (isOpen()) goBack();
      },
    });

  const openCopy = (copy: PlanState) => {
    ask(null);
    form.open(copy);
    router.push('/group');
  };
  const makeCopy = () =>
    start('copy', findCopy, {
      onDone: ({ copy, wouldReplace }, isOpen) => {
        if (!isOpen()) return;
        if (wouldReplace) ask({ about: 'copy', copy });
        else openCopy(copy);
      },
    });
  async function findCopy(): Promise<ApiResult<{ copy: PlanState; wouldReplace: boolean }>> {
    const areas = await listAreas();
    if (!areas.ok) return areas;
    try {
      const copy = copyOf(plan, areas.data);
      const wouldLoseForm = isStarted(form) && !hasSameAnswers(form, copy);
      return { ok: true, data: { copy, wouldReplace: wouldLoseForm || (await readUnsavedPlan()) !== null } };
    } catch {
      return { ok: false, error: { kind: 'phone_storage' } };
    }
  }
  const replaceUnsaved = (copy: PlanState) =>
    start('copy', forgetUnsaved, {
      onDone: (_nothing, isOpen) => {
        if (isOpen()) openCopy(copy);
      },
    });

  const failureOf = (...changes: Change[]) =>
    failure && !asking && changes.includes(failure.change) ? <Strip text={`${failure.words.title}. ${failure.words.body}`} /> : null;

  const closed = closedNames(plan);
  const sheet = (): SheetProps | null => {
    if (!asking) return null;
    const base = { busy: running !== null, error: failure?.words, onKeep: () => ask(null) };
    switch (asking.about) {
      case 'options':
        return {
          ...base,
          question: plan.title,
          keepLabel: 'Close',
          children: (
            <>
              <OptionRow
                label="Change people or stops"
                detail="Makes a copy. This plan stays as it is."
                busy={running === 'copy'}
                disabled={base.busy}
                onPress={makeCopy}
              />
              {declinedCount > 0 && !final ? (
                <OptionRow
                  label="Start again from the fairest"
                  detail={`Brings back ${declinedCount === 1 ? 'the declined place' : `all ${declinedCount} declined places`}.`}
                  disabled={base.busy}
                  onPress={() => ask({ about: 'startAgain' })}
                />
              ) : null}
              <OptionRow
                label="Keep 30 more days"
                detail={`Now it will be deleted on ${deletionDay(plan)}.`}
                busy={running === 'keep'}
                disabled={base.busy}
                onPress={keep}
              />
              <OptionRow
                label="Delete this plan"
                detail="Its names and areas are deleted too."
                isDelete
                disabled={base.busy}
                onPress={() => ask({ about: 'delete' })}
              />
            </>
          ),
        };
      case 'startAgain':
        return {
          ...base,
          question: startAgainQuestion(declinedCount),
          body: "You'd have to decline them again.",
          keepLabel: 'Keep my list',
          children: <Button label="Start again from the fairest" loading={base.busy} onPress={startAgain} />,
        };
      case 'delete':
        return {
          ...base,
          question: `Delete “${plan.title}”?`,
          body: "Its names, areas and declined places are deleted right away. This can't be undone.",
          children: <Button label="Delete plan" kind="delete" loading={base.busy} onPress={remove} />,
        };
      case 'undoFinal':
        return {
          ...base,
          question: 'Undo your final outing?',
          body: `You can't pick it again, because ${closed} may have closed.`,
          keepLabel: 'Keep it final',
          children: <Button label="Undo final" kind="delete" loading={base.busy} onPress={reopen} />,
        };
      case 'copy':
        return {
          ...base,
          question: "Replace the plan you haven't saved?",
          body: "It would be lost. This can't be undone.",
          children: <Button label="Replace it" kind="delete" loading={base.busy} onPress={() => replaceUnsaved(asking.copy)} />,
        };
      case 'decline':
        return {
          ...base,
          question: "Which place doesn't work?",
          body: "It won't come back in this plan, unless you undo it or start again from the fairest.",
          keepLabel: asking.outing.stops.length === 2 ? 'Keep both' : `Keep all ${asking.outing.stops.length}`,
          children: asking.outing.stops.map((stop, index) => (
            <View key={stop.id} style={[styles.place, isStacked && styles.stackedPlace, { backgroundColor: color[stop.category] }]}>
              <KindPicture kind={stop.category} size={size.faceRow} hasPlate={false} />
              <Text variant="name" style={!isStacked && styles.fill}>{`${index + 1}. ${stop.name}`}</Text>
              <Button
                label="Decline"
                accessibilityLabel={`Decline ${stop.name}`}
                kind="second"
                small
                loading={running === `decline ${stop.id}`}
                onPress={() => declineOne(stop)}
              />
            </View>
          )),
        };
    }
  };

  const options = () => ask({ about: 'options' });
  const shownSheet = sheet();
  const questions = shownSheet ? <Sheet {...shownSheet} /> : null;

  if (final) {
    return (
      <>
        <FinalOuting
          outing={final}
          people={people}
          onBack={goBack}
          onOptions={options}
          notices={
            <>
              {notice ? <Strip {...notice} background="ground" /> : null}
              {closed ? (
                <Strip text={`${closed} may have closed. Check before you go.`} icon="alert-circle-outline" background="ground" />
              ) : null}
            </>
          }
          buttons={
            <>
              {failureOf('undoFinal')}
              <Button label="Send to chat" icon="export-variant" onPress={() => sendToChat(final)} />
              <Button
                label="Undo final"
                kind="second"
                loading={running === 'undoFinal'}
                onPress={closed ? () => ask({ about: 'undoFinal' }) : reopen}
              />
            </>
          }
        />
        {questions}
      </>
    );
  }

  if (outings.length === 0) {
    const otherWays = [
      { label: 'Change people or stops', onPress: makeCopy },
      { label: 'Plan options', onPress: options },
    ];
    return (
      <>
        <MessageScreen
          title="Nothing fits any more"
          body={failure && !asking ? `${failure.words.title}. ${failure.words.body}` : 'Places may have closed or changed their price.'}
          onBack={goBack}
          buttons={declinedCount > 0 ? [{ label: 'Start again from the fairest', onPress: () => ask({ about: 'startAgain' }) }, ...otherWays] : otherWays}
        />
        {questions}
      </>
    );
  }

  const more = seeMoreWords(outings);
  return (
    <>
      <OutingResults
        key={version}
        label={plan.title}
        outings={outings}
        people={people}
        leftOut={plan.left_out_unknown_price}
        isAfterDecline={declinedCount > 0}
        isForAnything={isAnything(plan.categories)}
        topButtons={
          <>
            <IconButton icon="chevron-left" label="Back" background="ground" onPress={goBack} />
            <IconButton icon="dots-horizontal" label="Plan options" background="ground" onPress={options} />
          </>
        }
        notice={
          <>
            {isJustSaved && version === 0 && notice ? <JustSaved peopleCount={people.length} /> : null}
            {notice ? <Strip {...notice} /> : null}
            {declinedCount > 0 ? (
              <>
                <Strip
                  text={placesDeclined(declinedCount)}
                  link={lastDeclined.length > 0 ? { label: running === 'undo' ? 'Undoing' : 'Undo', onPress: undo } : undefined}
                />
                {failureOf('undo')}
                <View style={styles.centred}>
                  <Link label="Start again from the fairest" onPress={() => ask({ about: 'startAgain' })} />
                </View>
              </>
            ) : null}
          </>
        }
        openedButtons={(outing) => {
          const [onlyStop] = outing.stops;
          const isOneStop = outing.stops.length === 1;
          return (
            <>
              {staying && outing.stops.includes(staying) ? <Strip text={`Nothing would be left without ${staying.name}, so it stays.`} /> : null}
              {failureOf(finalizing(outing), ...outing.stops.map((stop): Change => `decline ${stop.id}`))}
              <Button label="Make this final" icon="check" loading={running === finalizing(outing)} onPress={() => makeFinal(outing)} />
              <View style={[styles.pair, isStacked && styles.stackedPair]}>
                <View style={!isStacked && styles.wide}>
                  <Button
                    label={isOneStop ? 'Decline this place' : 'Decline a place'}
                    kind="second"
                    loading={isOneStop && running === `decline ${onlyStop?.id}`}
                    onPress={() => (isOneStop && onlyStop ? declineOne(onlyStop) : ask({ about: 'decline', outing }))}
                  />
                </View>
                <View style={!isStacked && styles.fill}>
                  <Button
                    label="Send"
                    accessibilityLabel="Send to chat"
                    icon="export-variant"
                    kind="second"
                    onPress={() => sendToChat(outing)}
                  />
                </View>
              </View>
            </>
          );
        }}
        end={
          <View style={styles.end}>
            {failureOf('seeMore')}
            {isLast ? null : (
              <Text variant="support" weight="bold" style={styles.centredWords}>
                {more.explanation}
              </Text>
            )}
            <Button
              label={more.button}
              kind="second"
              disabledReason={isLast ? 'No more outings fit. These are the last ones.' : null}
              loading={running === 'seeMore'}
              onPress={seeMore}
            />
          </View>
        }
      />
      {questions}
    </>
  );
}

async function forgetUnsaved(): Promise<ApiResult<null>> {
  try {
    await removeUnsavedPlan();
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: { kind: 'phone_storage' } };
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wide: { flex: 1.6 },
  pair: { flexDirection: 'row', gap: space.sm },
  stackedPair: { flexDirection: 'column' },
  end: { gap: space.sm },
  centred: { alignItems: 'center' },
  centredWords: { textAlign: 'center', paddingHorizontal: space.sm },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.map,
  },
  stackedPlace: { flexDirection: 'column', alignItems: 'flex-start' },
});
