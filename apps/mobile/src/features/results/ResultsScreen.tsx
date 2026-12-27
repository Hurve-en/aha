import type { SuggestRequest, SuggestResponse } from '@aha/api';
import { useCallback, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { suggestPlaces, useRequest } from '../../api';
import { Screen } from '../../components';
import { usePlan } from '../../plan';
import { TripMap } from '../map/TripMap';
import { ColumnTitles } from './ColumnTitles';
import { Evidence } from './Evidence';
import { LeftOutStrip } from './LeftOutStrip';
import { LoadingRows } from './LoadingRows';
import { NoMatch, SearchFailed, UnfinishedPlan } from './NothingToList';
import { PlaceRow } from './PlaceRow';
import { ResultsHeader } from './ResultsHeader';
import { usePhoneLayout } from './usePhoneLayout';
import { useWaysBack } from './useWaysBack';
import { count, matchPeople, personTrips } from './words';

const MAP_HEIGHT_IN_PAGE = 280;
const MAX_PLACES = 3;

export function ResultsScreen() {
  const { suggestRequest } = usePlan();
  return suggestRequest ? <Search request={suggestRequest} /> : <UnfinishedPlan />;
}

function Search({ request }: { request: SuggestRequest }) {
  const state = useRequest(useCallback(() => suggestPlaces(request), [request]));
  switch (state.status) {
    case 'loading':
      return (
        <Screen header={<ResultsHeader title="Finding fair places" />}>
          <LoadingRows />
        </Screen>
      );
    case 'failed':
      return <SearchFailed error={state.error} onRetry={state.retry} />;
    case 'done':
      return state.data.places.length > 0 ? (
        <Results answer={state.data} />
      ) : (
        <NoMatch category={request.p_category} leftOut={state.data.left_out_unknown_price} />
      );
  }
}

function Results({ answer: { places, origins, left_out_unknown_price: leftOut } }: { answer: SuggestResponse }) {
  const { travellers } = usePlan();
  const { toChoose } = useWaysBack();
  const { isLargeText } = usePhoneLayout();
  const [chosenPlaceId, setChosenPlaceId] = useState<string | null>(null);
  const [evidenceHeight, setEvidenceHeight] = useState(0);
  const people = useMemo(() => matchPeople(travellers, origins), [travellers, origins]);
  const hasAll = places.length >= MAX_PLACES;

  const rows = (
    <>
      <ColumnTitles />
      {places.map((place, index) => (
        <PlaceRow
          key={place.id}
          place={place}
          number={index + 1}
          trips={personTrips(place, people)}
          isChosen={place.id === chosenPlaceId}
          onPress={() => setChosenPlaceId((current) => (current === place.id ? null : place.id))}
        />
      ))}
      {leftOut > 0 ? <LeftOutStrip leftOut={leftOut} isShort={hasAll} onChangeFilters={toChoose} /> : null}
    </>
  );
  const evidence = (
    <Evidence
      places={places}
      people={people}
      chosenPlaceId={chosenPlaceId}
      height={evidenceHeight}
      onHeightChange={setEvidenceHeight}
      onClose={() => setChosenPlaceId(null)}
    />
  );
  const map = (
    <TripMap
      people={people}
      places={places}
      chosenPlaceId={chosenPlaceId}
      coveredBottom={chosenPlaceId && !isLargeText ? evidenceHeight : 0}
    />
  );
  const title = hasAll ? `${places.length} fair places` : `Only ${count(places.length, 'place fits', 'places fit')}`;

  return (
    <Screen header={<ResultsHeader title={title} hasFilters />} scroll={false}>
      {isLargeText ? (
        <LargeTextPage rows={rows} evidence={evidence} map={map} />
      ) : (
        <>
          {rows}
          <View style={styles.mapSpace}>
            {map}
            {evidence}
          </View>
        </>
      )}
    </Screen>
  );
}

type LargeTextPageProps = Record<'rows' | 'evidence' | 'map', ReactNode>;

/** The whole page scrolls. The evidence sits above the map, because at this size it could cover all of it. */
function LargeTextPage({ rows, evidence, map }: LargeTextPageProps) {
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const pageHeight = useRef(0);

  const showEvidence = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.height === 0) return;
    const showsItsEnd = Math.max(0, layout.y + layout.height - pageHeight.current);
    page.current?.scrollTo({ y: Math.min(layout.y, showsItsEnd) });
  };

  return (
    <ScrollView
      ref={page}
      contentInsetAdjustmentBehavior="never"
      onLayout={({ nativeEvent }) => {
        pageHeight.current = nativeEvent.layout.height;
      }}
    >
      {rows}
      <View onLayout={showEvidence}>{evidence}</View>
      <View style={styles.mapInPage}>{map}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  mapSpace: { flex: 1, overflow: 'hidden' },
  mapInPage: { height: MAP_HEIGHT_IN_PAGE },
});
