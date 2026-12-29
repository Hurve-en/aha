import type { SuggestOutingsRequest, SuggestOutingsResponse } from '@aha/api';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { suggestOutings, useRequest } from '../../api';
import { Button, IconButton, isAnything, PressScale, Text } from '../../components';
import { matchPeople } from '../../outing';
import { usePlan } from '../../plan';
import { color, radius, size } from '../../theme';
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
  const router = useRouter();
  const { toChoose } = useWaysBack();
  const save = () => router.navigate('/save');
  const people = useMemo(() => matchPeople(travellers, origins), [travellers, origins]);
  return (
    <OutingResults
      label={`${choiceWords(stops, pricePesos)} · ${count(travellers.length, 'person', 'people')}`}
      outings={outings}
      people={people}
      leftOut={leftOut}
      isForAnything={isAnything(stops)}
      topButtons={
        <>
          <IconButton icon="chevron-left" label="Back" background="ground" onPress={toChoose} />
          <PressScale accessibilityRole="button" accessibilityLabel="Save" onPress={save} style={styles.save}>
            <Text variant="button">Save</Text>
          </PressScale>
        </>
      }
      openedButtons={(outing) => <Button label="Send to chat" icon="export-variant" onPress={() => sendToChat(outing)} />}
      onChangeChoice={toChoose}
      end={<Button label="Save this plan" onPress={save} />}
    />
  );
}

const styles = StyleSheet.create({
  save: {
    minHeight: size.iconButton,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: radius.full,
    backgroundColor: color.ground,
  },
});
