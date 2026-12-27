import type { CategoryId } from '@aha/api';

import { failureText, type ApiFailure } from '../../api';
import { Button, CATEGORIES, Message, pesos, Screen, type ButtonProps, type IconName } from '../../components';
import { ORGANIZER_ID, usePlan, type GroupProblem, type Traveller } from '../../plan';
import { ResultsHeader } from './ResultsHeader';
import { useWaysBack } from './useWaysBack';
import { count } from './words';

const PICK_ANOTHER = 'Pick something else to do';

export function NoMatch({ category, leftOut }: { category: CategoryId; leftOut: number }) {
  const { budget, setBudget } = usePlan();
  const { toChoose } = useWaysBack();
  const { label, icon } = CATEGORIES[category];
  const why = count(
    leftOut,
    "place was left out because we don't know its price. ",
    "places were left out because we don't know their price. ",
  );
  return (
    <MessageScreen
      header="No place fits"
      icon={icon}
      title={budget ? `Nothing for ${pesos(budget)} or less` : `Nothing in ${label}`}
      body={`${leftOut > 0 ? why : ''}Your friends and areas are kept.`}
      buttons={[
        ...(budget ? [{ label: 'Remove the price limit', onPress: () => setBudget(null) }] : []),
        { label: PICK_ANOTHER, onPress: toChoose },
      ]}
    />
  );
}

export function SearchFailed({ error, onRetry }: { error: ApiFailure; onRetry: () => void }) {
  const { toChoose, toGroup } = useWaysBack();
  const tryAgain = { label: 'Try again', onPress: onRetry };
  const changeFilters = { label: 'Change filters', onPress: toChoose };
  const changeGroup = { label: "Change who's coming", onPress: toGroup };
  const fixes = {
    invalid_group_size: changeGroup,
    unknown_area: changeGroup,
    unknown_category: { label: PICK_ANOTHER, onPress: toChoose },
    invalid_budget: changeFilters,
  };
  const isConnection = error.kind === 'offline' || error.kind === 'unreachable';
  return (
    <MessageScreen
      header="No places yet"
      icon={isConnection ? 'wifi-off' : 'alert-circle-outline'}
      {...failureText(error, "We couldn't check the places")}
      buttons={error.kind === 'invalid_input' ? [fixes[error.code], tryAgain] : [tryAgain, changeFilters]}
    />
  );
}

/** Reached by a link or a reload. The screens before this one ask for everything first. */
export function UnfinishedPlan() {
  const { travellers, groupProblem } = usePlan();
  const { toChoose, toGroup } = useWaysBack();
  return (
    <MessageScreen
      header="No places yet"
      icon="map-marker-question-outline"
      title="Your plan isn't finished"
      body={groupProblem ? missingFromGroup(groupProblem, travellers) : 'Pick what you want to do first.'}
      buttons={[
        groupProblem
          ? { label: "Add who's coming", onPress: toGroup }
          : { label: 'Choose what to do', onPress: toChoose },
      ]}
    />
  );
}

function missingFromGroup({ travellerId, missing }: GroupProblem, travellers: Traveller[]): string {
  if (missing === 'name') return 'Someone still needs a name.';
  if (travellerId === ORGANIZER_ID) return 'You still need an area.';
  return `${travellers.find(({ id }) => id === travellerId)?.name} still needs an area.`;
}

type MessageScreenProps = {
  header: string;
  icon: IconName;
  title: string;
  body: string;
  /** The first is the main one. */
  buttons: Pick<ButtonProps, 'label' | 'onPress'>[];
};

function MessageScreen({ header, icon, title, body, buttons }: MessageScreenProps) {
  return (
    <Screen
      header={<ResultsHeader title={header} />}
      footer={buttons.map((button, index) => (
        <Button key={button.label} {...button} kind={index === 0 ? 'main' : 'second'} />
      ))}
    >
      <Message icon={icon} title={title} body={body} />
    </Screen>
  );
}
