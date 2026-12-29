import type { SuggestOutingsResponse } from '@aha/api';

import { failureText, type ApiFailure } from '../../api';
import { isAnything, MessageScreen, pesos, stopLabel } from '../../components';
import { usePlan } from '../../plan';
import { groupProblemText } from '../group/names';
import { useWaysBack } from './useWaysBack';
import { resultNoun } from './words';

/** An empty answer names either the cheapest price or the stops that made it impossible. */
export function NothingFits({ answer }: { answer: SuggestOutingsResponse }) {
  const { stops, pricePesos, setPrice } = usePlan();
  const { toChoose } = useWaysBack();
  const { cheapest_pesos: cheapest, blocked_stops: blocked } = answer;
  const isOneStop = stops.length === 1;
  const noun = resultNoun(stops.length);
  const removePrice = { label: 'Remove the price', onPress: () => setPrice('') };
  const changeStops = { label: 'Change stops', onPress: toChoose };

  if (cheapest !== null) {
    const each = isOneStop ? '' : ' each';
    return (
      <MessageScreen
        onBack={toChoose}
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
    .map(({ category }) => stopLabel(category))
    .join(' or ');
  const forNames = isAnything(stops) ? '' : ` for ${names}`;
  return withoutPlaces.length > 0 ? (
    <MessageScreen
      onBack={toChoose}
      title={`No places${forNames}`}
      body="Pick something else to do. Everything else is kept."
      buttons={[changeStops]}
    />
  ) : (
    <MessageScreen
      onBack={toChoose}
      title={`No known prices${forNames}`}
      body={`With a price typed, we leave out every place whose price we don't know. Remove it to see ${noun}s${isAnything(stops) ? '' : ' with this stop'}.`}
      buttons={[removePrice, changeStops]}
    />
  );
}

export function SearchFailed({ error, onRetry }: { error: ApiFailure; onRetry: () => void }) {
  const { toChoose, toGroup } = useWaysBack();
  const tryAgain = { label: 'Try again', onPress: onRetry };
  const changeChoice = { label: 'Change what to do', onPress: toChoose };
  const changeStops = { label: 'Change stops', onPress: toChoose };
  const changeGroup = { label: "Change who's coming", onPress: toGroup };
  const fixes = {
    invalid_group_size: changeGroup,
    unknown_area: changeGroup,
    unknown_category: changeStops,
    invalid_stops: changeStops,
    invalid_budget: changeChoice,
  };
  return (
    <MessageScreen
      onBack={toChoose}
      {...failureText(error, "We couldn't check the places")}
      buttons={error.kind === 'invalid_input' ? [fixes[error.code], tryAgain] : [tryAgain, changeChoice]}
    />
  );
}

/** Reached by a link or a reload. The screens before this one ask for everything first. */
export function UnfinishedPlan() {
  const { travellers, groupProblem } = usePlan();
  const { toChoose, toGroup } = useWaysBack();
  return (
    <MessageScreen
      onBack={groupProblem ? toGroup : toChoose}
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
