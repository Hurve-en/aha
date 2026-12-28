import type { SuggestOutingsRequest, SuggestOutingsResponse } from '@aha/api';
import { useCallback, useMemo } from 'react';

import { suggestOutings, useRequest } from '../../api';
import { Button, IconButton } from '../../components';
import { matchPeople } from '../../outing';
import { usePlan } from '../../plan';
import { sendToChat } from './leaveApp';
import { Loading } from './Loading';
import { NothingFits, SearchFailed, UnfinishedPlan } from './NothingToList';
import { OutingResults } from './OutingResults';
import { useWaysBack } from './useWaysBack';
import { choiceWords, count, resultNoun } from './words';

export function ResultsScreen() {
  const { outingsRequest } = usePlan();
  return outingsRequest ? <Search request={outingsRequest} /> : <UnfinishedPlan />;
}

function Search({ request }: { request: SuggestOutingsRequest }) {
  const { toChoose } = useWaysBack();
  const state = useRequest(useCallback(() => suggestOutings(request), [request]));
  const { p_categories: stops, p_area_ids: areas } = request;
  switch (state.status) {
    case 'loading':
      return <Loading title={`Finding fair ${resultNoun(stops.length)}s`} peopleCount={areas.length} onBack={toChoose} />;
    case 'failed':
      return <SearchFailed error={state.error} onRetry={state.retry} />;
    case 'done':
      return state.data.outings.length > 0 ? <Results answer={state.data} /> : <NothingFits answer={state.data} />;
  }
}

function Results({ answer }: { answer: SuggestOutingsResponse }) {
  const { outings, origins, left_out_unknown_price: leftOut } = answer;
  const { travellers, stops, pricePesos } = usePlan();
  const { toChoose } = useWaysBack();
  const people = useMemo(() => matchPeople(travellers, origins), [travellers, origins]);
  return (
    <OutingResults
      label={`${choiceWords(stops, pricePesos)} · ${count(travellers.length, 'person', 'people')}`}
      outings={outings}
      people={people}
      leftOut={leftOut}
      topButtons={<IconButton icon="chevron-left" label="Back" background="ground" onPress={toChoose} />}
      openedButtons={(outing) => <Button label="Send to chat" icon="export-variant" onPress={() => sendToChat(outing)} />}
      onChangeChoice={toChoose}
    />
  );
}
