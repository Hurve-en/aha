import type { SuggestOutingsRequest, SuggestOutingsResponse } from '@aha/api';
import { Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { suggestOutings, useRequest } from '../../api';
import { Button, Screen } from '../../components';
import { matchPeople } from '../../outing';
import { usePlan } from '../../plan';
import { color, space } from '../../theme';
import { OutingEvidence } from '../evidence/OutingEvidence';
import { OutingMap } from '../map/OutingMap';
import { ListEnd } from './ListEnd';
import { ListTop } from './ListTop';
import { LoadingRows } from './LoadingRows';
import { NothingFits, SearchFailed, UnfinishedPlan } from './NothingToList';
import { OutingActions } from './OutingActions';
import { OutingRow } from './OutingRow';
import { ResultsHeader } from './ResultsHeader';
import { useBigMap } from './useBigMap';
import { useMapHeight } from './useMapHeight';
import { useOpenRow } from './useOpenRow';
import { useWaysBack } from './useWaysBack';
import { resultNoun, resultsTitle, whyFairest } from './words';

export function ResultsScreen() {
  const { outingsRequest } = usePlan();
  return outingsRequest ? <Search request={outingsRequest} /> : <UnfinishedPlan />;
}

function Search({ request }: { request: SuggestOutingsRequest }) {
  const state = useRequest(useCallback(() => suggestOutings(request), [request]));
  const stopCount = request.p_categories.length;
  switch (state.status) {
    case 'loading':
      return (
        <Screen header={<ResultsHeader title={`Finding fair ${resultNoun(stopCount)}s`} />} scroll={false}>
          <LoadingRows stopCount={stopCount} />
        </Screen>
      );
    case 'failed':
      return <SearchFailed error={state.error} onRetry={state.retry} />;
    case 'done':
      return state.data.outings.length > 0 ? (
        <Results answer={state.data} stopCount={stopCount} />
      ) : (
        <NothingFits answer={state.data} />
      );
  }
}

function Results({ answer, stopCount }: { answer: SuggestOutingsResponse; stopCount: number }) {
  const { outings, origins, left_out_unknown_price: leftOut } = answer;
  const { travellers } = usePlan();
  const { toChoose } = useWaysBack();
  const insets = useSafeAreaInsets();
  const mapHeight = useMapHeight();
  const { list, forget, onScroll, onListLayout, onRowLayout, onEvidenceLayout } = useOpenRow();
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const { isBigMap, toggleMapSize } = useBigMap();
  const people = useMemo(() => matchPeople(travellers, origins), [travellers, origins]);

  const choose = (index: number | null) => {
    forget();
    setChosenIndex(index);
  };
  const top = (
    <ListTop
      why={whyFairest(outings)}
      detail="By car. Daytime in the city often takes twice as long."
      stopCount={stopCount}
    />
  );

  return (
    <Screen
      header={<ResultsHeader title={resultsTitle(outings)} hasFilters onBack={isBigMap ? toggleMapSize : undefined} />}
      scroll={false}
    >
      {/* The swipe would leave the results, not only the bigger map. */}
      <Stack.Screen options={{ gestureEnabled: !isBigMap }} />
      {mapHeight === null ? null : top}
      <View style={styles.body}>
        <ScrollView
          ref={list}
          testID="results-list"
          accessibilityElementsHidden={isBigMap}
          contentInsetAdjustmentBehavior="never"
          onLayout={onListLayout}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={mapHeight === null ? styles.fill : styles.list}
        >
          {mapHeight === null ? top : null}
          {outings.map((outing, index) => {
            const isChosen = index === chosenIndex;
            return (
              <View
                key={outing.stops[0]?.id}
                testID={isChosen ? 'open-row' : undefined}
                onLayout={isChosen ? onRowLayout : undefined}
              >
                <OutingRow
                  outings={outings}
                  index={index}
                  people={people}
                  isChosen={isChosen}
                  isOpen={isChosen}
                  onPress={() => choose(isChosen ? null : index)}
                />
                {isChosen ? (
                  <View testID="evidence" onLayout={onEvidenceLayout}>
                    <OutingEvidence outings={outings} index={index} people={people} onClose={() => choose(null)} />
                    <OutingActions outing={outing} />
                  </View>
                ) : null}
              </View>
            );
          })}
          <ListEnd
            resultCount={outings.length}
            stopCount={stopCount}
            leftOut={leftOut}
            hasCredit={mapHeight === null}
            onChangeFilters={toChoose}
          />
        </ScrollView>

        {mapHeight === null ? (
          <View accessibilityElementsHidden={isBigMap} style={[styles.showMap, { paddingBottom: insets.bottom + space.sm }]}>
            <Button label="Show the map" kind="second" onPress={toggleMapSize} />
          </View>
        ) : null}
        {mapHeight !== null && isBigMap ? <View style={[styles.map, { minHeight: mapHeight }]} /> : null}
        {mapHeight !== null || isBigMap ? (
          <View
            key="map"
            testID="map-space"
            style={isBigMap ? styles.bigMap : [styles.map, { minHeight: mapHeight ?? undefined }]}
          >
            {isBigMap && chosenIndex !== null ? (
              <OutingRow
                outings={outings}
                index={chosenIndex}
                people={people}
                isChosen
                isOpen={false}
                onPress={toggleMapSize}
              />
            ) : null}
            <OutingMap
              key="map"
              people={people}
              outings={outings}
              chosenId={(chosenIndex !== null && outings[chosenIndex]?.stops[0]?.id) || null}
              isBig={isBigMap}
              onToggleSize={toggleMapSize}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  fill: { flex: 1 },
  /** As tall as its rows, until the map is at its smallest. */
  list: { flexGrow: 0, flexShrink: 1 },
  showMap: { paddingHorizontal: space.lg, paddingTop: space.sm },
  map: { flexGrow: 1, flexShrink: 0 },
  /** Covers the list instead of replacing it, so the list is still where it was. */
  bigMap: { ...StyleSheet.absoluteFill, backgroundColor: color.surface },
});
