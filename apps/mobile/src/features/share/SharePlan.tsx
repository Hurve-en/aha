import type { PlanFriend, PlanView, ShareLink, ShareLinkRequest } from '@aha/api';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { failureText, type ApiFailure } from '../../api';
import { Button, ErrorBox, Link, Sheet, Text, useNow, usePhoneLayout, type ErrorBoxProps } from '../../components';
import { createShareLink } from '../../savedPlans';
import { color, radius, space } from '../../theme';
import { useOneTask } from '../login/useOneTask';
import { sendFriendLink, webUrl } from './friendLink';
import { StartTimeSheet } from './StartTimeSheet';
import { dayWords, isExpired, timeWords } from './startTime';

export type SharePlanProps = {
  plan: PlanView;
  /** The link was made, or its start time changed. The plan on the screen takes over these two dates. */
  onShared: (dates: Pick<ShareLink, 'starts_at' | 'deletes_at'>) => void;
  onSeeAnswers: () => void;
  /** "Change people or stops", for a plan with an expired link. */
  onCopy: () => void;
  /** The backend no longer has this plan. */
  onGone: () => void;
};

type LinkChange = Omit<ShareLinkRequest, 'p_plan_id'>;

/** The card on a saved plan that asks friends, with its start time, its link and how many answered. */
export function SharePlan({ plan, onShared, onSeeAnswers, onCopy, onGone }: SharePlanProps) {
  const { id, friends, starts_at: startsAt, final_outing: final } = plan;
  const now = useNow();
  const { isStacked } = usePhoneLayout();
  const { isBusy, run } = useOneTask();
  const [asking, setAsking] = useState<{ about: 'time' | 'newLink'; startsAt: string | null } | null>(null);
  const [error, setError] = useState<ErrorBoxProps | null>(null);
  const address = webUrl();

  if (friends.length === 0 || (final && !startsAt)) return null;

  const ask = (about: 'time' | 'newLink' | null) => {
    setError(null);
    setAsking(about && { about, startsAt });
  };
  const send = (change: LinkChange = {}) =>
    run(async () => {
      if (!address) return 'stay';
      setError(null);
      const link = await createShareLink(id, change);
      if (link.ok) {
        const { starts_at, deletes_at } = link.data;
        onShared({ starts_at, deletes_at });
        // The phone can't open its share sheet while ours is closing, so ours waits under it.
        await sendFriendLink(address, link.data);
        setAsking(null);
      } else if (link.error.kind === 'refused' && link.error.code === 'not_found') onGone();
      else setError(linkFailure(link.error));
      return 'stay';
    });

  const sheet =
    asking?.about === 'time' ? (
      <StartTimeSheet
        startsAt={asking.startsAt}
        now={now}
        busy={isBusy}
        error={error}
        onSend={(p_starts_at) => send(p_starts_at ? { p_starts_at } : {})}
        onNewLink={() => ask('newLink')}
        onClose={() => ask(null)}
      />
    ) : asking ? (
      <Sheet
        question="Make a new link?"
        body="The old link stops working right away."
        keepLabel="Keep the old link"
        busy={isBusy}
        error={error}
        onKeep={() => ask(null)}
      >
        <Button label="Make a new link" loading={isBusy} onPress={() => send({ p_replace: true })} />
      </Sheet>
    ) : null;

  if (!startsAt) {
    return (
      <View style={[styles.card, !isStacked && styles.row]}>
        <View style={!isStacked && styles.fill}>
          <Text variant="name">Ask your friends</Text>
          <Text variant="support">{address ? 'They answer in a browser, without an account.' : NO_LINKS}</Text>
        </View>
        {address ? <Button small label="Share" icon="export-variant" onPress={() => ask('time')} /> : null}
        {sheet}
      </View>
    );
  }

  const start = new Date(startsAt);
  const hasExpired = isExpired(startsAt, now);
  const isClosed = final !== null || now >= start.getTime();
  const notes = [
    answerCounts(friends),
    friends.every(({ cannot_come }) => cannot_come) && 'Nobody else can come. These places are for you alone.',
    hasExpired ? 'This link has expired. To ask again, make a copy.' : isClosed && 'Answers are closed.',
    !address && !hasExpired && NO_LINKS,
  ].filter((note) => typeof note === 'string');
  return (
    <View style={styles.card}>
      <View style={[styles.row, styles.apart]}>
        <Text variant="name">{`${dayWords(start)}, ${timeWords(start)}`}</Text>
        {address && !final && !hasExpired ? (
          <Link label="Change" accessibilityLabel="Change the start time" onPress={() => ask('time')} />
        ) : null}
      </View>
      {notes.map((note) => (
        <Text key={note} variant="support">
          {note}
        </Text>
      ))}
      {error && !asking ? <ErrorBox {...error} /> : null}
      <View style={[styles.buttons, isStacked && styles.stacked]}>
        <View style={!isStacked && styles.fill}>
          <Button small label="See answers" onPress={onSeeAnswers} />
        </View>
        {hasExpired ? (
          <Button small kind="second" label="Change people or stops" onPress={onCopy} />
        ) : address ? (
          <View style={!isStacked && styles.fill}>
            <Button small kind="second" label="Send link" icon="export-variant" loading={isBusy && !asking} onPress={() => send()} />
          </View>
        ) : null}
      </View>
      {sheet}
    </View>
  );
}

const NO_LINKS = "Links aren't ready yet.";

const answered = ({ cannot_come, answers }: PlanFriend) => !cannot_come && answers.length > 0;

/** "2 answered · 1 no response · 1 can't come", without the parts that are 0. */
function answerCounts(friends: PlanFriend[]): string {
  const yes = friends.filter(answered).length;
  const out = friends.filter(({ cannot_come }) => cannot_come).length;
  const silent = friends.length - yes - out;
  return [yes && `${yes} answered`, silent && `${silent} no response`, out && `${out} can't come`].filter(Boolean).join(' · ');
}

function linkFailure(failure: ApiFailure): ErrorBoxProps {
  const title = "We couldn't make the link";
  const isConnection = ['offline', 'unreachable', 'timeout'].includes(failure.kind);
  return isConnection ? { title, body: 'Check your internet, then try again.' } : failureText(failure, title);
}

const styles = StyleSheet.create({
  card: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.card, backgroundColor: color.lilac },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  apart: { flexWrap: 'wrap', justifyContent: 'space-between' },
  fill: { flex: 1 },
  buttons: { flexDirection: 'row', gap: space.sm },
  stacked: { flexDirection: 'column' },
});
