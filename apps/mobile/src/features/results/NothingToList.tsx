import type { SuggestOutingsResponse } from '@aha/api';

import { failureText, type ApiFailure } from '../../api';
import { Button, CATEGORIES, Message, pesos, Screen, type ButtonProps, type IconName } from '../../components';
import { usePlan } from '../../plan';
import { groupProblemText } from '../group/names';
import { ResultsHeader } from './ResultsHeader';
import { useWaysBack } from './useWaysBack';
import { resultNoun } from './words';

/** An empty answer names either the cheapest price or the stops that made it impossible. */
export function NothingFits({ answer }: { answer: SuggestOutingsResponse }) {
  const { stops, pricePesos, setPrice } = usePlan();
  const { toChoose } = useWaysBack();
  const { cheapest_pesos: cheapest, blocked_stops: blocked } = answer;
  const isOneStop = stops.length === 1;
  const noun = resultNoun(stops.length);
  const header = `No ${noun} fits`;
  const removePrice = { label: 'Remove the price', onPress: () => setPrice('') };
  const changeStops = { label: 'Change stops', onPress: toChoose };

  if (cheapest !== null) {
    const each = isOneStop ? '' : ' each';
    return (
      <MessageScreen
        header={header}
        icon="cash-off"
        title={pricePesos ? `No ${noun} for ${pesos(pricePesos)} or less${each}` : `No free ${noun}`}
        body={`The cheapest one we know${isOneStop ? '' : ' with these stops'} is up to ${pesos(cheapest)}${isOneStop ? '' : ' each in total'}. Everything you picked is kept.`}
        buttons={[
          { label: `Allow up to ${pesos(cheapest)}${each}`, onPress: () => setPrice(String(cheapest)) },
          removePrice,
          changeStops,
        ]}
      />
    );
  }

  const withoutPlaces = blocked.filter(({ reason }) => reason === 'no_match');
  const names = (withoutPlaces.length > 0 ? withoutPlaces : blocked)
    .map(({ category }) => (category === 'anything' ? category : CATEGORIES[category].label))
    .join(' or ');
  return withoutPlaces.length > 0 ? (
    <MessageScreen
      header={header}
      icon="map-marker-question-outline"
      title={`No places for ${names}`}
      body="Pick something else to do. Everything else is kept."
      buttons={[changeStops]}
    />
  ) : (
    <MessageScreen
      header={header}
      icon="cash-off"
      title={`No known prices for ${names}`}
      body={`With a price typed, we leave out every place whose price we don't know. Remove it to see ${noun}s with this stop.`}
      buttons={[removePrice, changeStops]}
    />
  );
}

export function SearchFailed({ error, onRetry }: { error: ApiFailure; onRetry: () => void }) {
  const { toChoose, toGroup } = useWaysBack();
  const tryAgain = { label: 'Try again', onPress: onRetry };
  const changeFilters = { label: 'Change filters', onPress: toChoose };
  const changeStops = { label: 'Change stops', onPress: toChoose };
  const changeGroup = { label: "Change who's coming", onPress: toGroup };
  const fixes = {
    invalid_group_size: changeGroup,
    unknown_area: changeGroup,
    unknown_category: changeStops,
    invalid_stops: changeStops,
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
      body={`${groupProblemText(groupProblem, travellers) ?? 'Pick what you want to do first'}.`}
      buttons={[
        groupProblem
          ? { label: "Add who's coming", onPress: toGroup }
          : { label: 'Choose what to do', onPress: toChoose },
      ]}
    />
  );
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
