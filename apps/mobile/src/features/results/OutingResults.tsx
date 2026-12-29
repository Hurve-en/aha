import type { Outing } from '@aha/api';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, type Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, usePhoneLayout } from '../../components';
import type { Person } from '../../outing';
import { color, radius, size, space } from '../../theme';
import { CloseBar, OpenedOuting } from '../evidence/OpenedOuting';
import { OutingMap } from '../map/OutingMap';
import { useRouteLines } from '../map/useRouteLines';
import { Arriving } from './Arriving';
import { ListEnd } from './ListEnd';
import { OutingCard } from './OutingCard';
import { Overlay } from './Overlay';
import { useAndroidBack } from './useAndroidBack';
import { useGrowingCard } from './useGrowingCard';
import { outingTag, resultsTitle, whyFairest } from './words';

type OutingResultsProps = {
  /** Above the title: what was picked, or a plan's own title. */
  label: string;
  /** Best first. At least one. */
  outings: Outing[];
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** Places without a known price. */
  leftOut: number;
  /** Over the top of the map: Back on the left, anything else on the right. */
  topButtons: ReactNode;
  /** At the bottom of an opened outing. */
  openedButtons: (outing: Outing) => ReactNode;
  /** Left out for a saved plan, which can't be changed. */
  onChangeChoice?: () => void;
  /** Between the heading and the cards. */
  notice?: ReactNode;
  /** After everything else in the list. */
  end?: ReactNode;
  /** Number 1 is then only the fairest of what is left. */
  isAfterDecline?: boolean;
  /** The places are then the fairest of each kind. */
  isForAnything?: boolean;
};

/** The map with a sheet of cards over it. A card opens to the whole screen, and so does the map. */
export function OutingResults({
  label,
  outings,
  people,
  leftOut,
  topButtons,
  openedButtons,
  onChangeChoice,
  notice,
  end,
  isAfterDecline,
  isForAnything,
}: OutingResultsProps) {
  const insets = useSafeAreaInsets();
  const { isCompact, isStacked } = usePhoneLayout();
  const { grow, shrink, growth, box } = useGrowingCard();
  const { openIndex, isFirstTime, open, close, keepCard } = useOpenCard(grow, shrink);
  const [isBigMap, setIsBigMap] = useState(false);
  const toggleMap = () => setIsBigMap(!isBigMap);
  const opened = openIndex === null ? undefined : outings[openIndex];
  const lines = useRouteLines(people, opened ?? null);
  const isCovered = isBigMap || opened !== undefined;
  useAndroidBack(isCovered, isBigMap ? toggleMap : close);

  const top = <View style={[styles.topButtons, { top: insets.top + space.xs }]}>{topButtons}</View>;
  return (
    <View style={styles.screen}>
      {/* The phone's swipe would leave the results, not only what covers them. */}
      <Stack.Screen options={{ gestureEnabled: !isCovered }} />
      <View style={styles.screen}>
        {isStacked ? (
          <View style={{ height: insets.top + size.iconButton + space.md }}>{top}</View>
        ) : (
          <View testID="map-space" style={{ height: isCompact ? size.resultsMapCompact : size.resultsMap }}>
            <OutingMap people={people} shown={outings} lines={null} isBig={false} onToggleSize={toggleMap} />
            {top}
          </View>
        )}
        <ScrollView
          style={[styles.sheet, !isStacked && styles.overMap]}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.lg }]}
        >
          <View style={styles.heading}>
            <Text variant="label" color="inkMuted">
              {label}
            </Text>
            <Text variant="title" accessibilityRole="header">
              {resultsTitle(outings, isForAnything)}
            </Text>
            <Text variant="support" weight="bold" style={styles.why}>
              {whyFairest(outings, isAfterDecline, isForAnything)}
            </Text>
            <Text variant="support" color="inkMuted">
              By car, without traffic. Daytime in the city often takes twice as long.
            </Text>
          </View>
          {notice}
          {outings.map((outing, index) => (
            <Arriving key={outing.stops[0]?.id} position={index}>
              <OutingCard
                ref={(card) => keepCard(index, card)}
                outings={outings}
                index={index}
                people={people}
                isAfterDecline={isAfterDecline}
                isForAnything={isForAnything}
                onPress={() => open(index, outing)}
              />
            </Arriving>
          ))}
          <ListEnd
            resultCount={outings.length}
            stopCount={outings[0]?.stops.length ?? 0}
            leftOut={leftOut}
            isForAnything={isForAnything}
            hasCredit={isStacked}
            onChangeChoice={onChangeChoice}
          />
          {end}
        </ScrollView>
        {isStacked ? (
          <View style={[styles.showMap, { paddingBottom: insets.bottom + space.sm }]}>
            <Button label="Show the map" kind="second" onPress={toggleMap} />
          </View>
        ) : null}
      </View>
      {box}
      {opened && openIndex !== null ? (
        <Overlay onSwipeBack={close} growth={growth} isCovered={isBigMap}>
          <OpenedOuting
            outings={outings}
            index={openIndex}
            people={people}
            lines={lines}
            isFirstTime={isFirstTime}
            top={<CloseBar tag={outingTag(outings, openIndex, isAfterDecline)} onClose={close} />}
            buttons={openedButtons(opened)}
            onShowMap={toggleMap}
          />
        </Overlay>
      ) : null}
      {isBigMap ? (
        <Overlay>
          <OutingMap people={people} shown={opened ?? outings} lines={lines} isBig onToggleSize={toggleMap} />
        </Overlay>
      ) : null}
    </View>
  );
}

/** Which card is open. Closing it brings VoiceOver back to that card. */
function useOpenCard(grow: ReturnType<typeof useGrowingCard>['grow'], shrink: () => void) {
  type Card = ComponentRef<typeof Pressable>;
  const cards = useRef(new Map<number, Card>());
  const lastOpened = useRef<number | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [timesOpened, setTimesOpened] = useState<Record<number, number>>({});

  useEffect(() => {
    if (openIndex === null && lastOpened.current !== null) {
      const card = cards.current.get(lastOpened.current);
      if (card) AccessibilityInfo.sendAccessibilityEvent(card, 'focus');
    }
    lastOpened.current = openIndex;
  }, [openIndex]);

  return {
    openIndex,
    isFirstTime: openIndex !== null && timesOpened[openIndex] === 1,
    open: (index: number, { stops: [firstStop] }: Outing) => {
      if (firstStop) grow(cards.current.get(index), color[firstStop.category]);
      setOpenIndex(index);
      setTimesOpened((times) => ({ ...times, [index]: (times[index] ?? 0) + 1 }));
    },
    close: useCallback(() => {
      setOpenIndex(null);
      shrink();
    }, [shrink]),
    keepCard: (index: number, card: Card | null) => {
      if (card) cards.current.set(index, card);
      else cards.current.delete(index);
    },
  };
}

const CARD_GAP = 7;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  topButtons: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    pointerEvents: 'box-none',
  },
  sheet: { flex: 1, backgroundColor: color.paper },
  overMap: { marginTop: -size.sheetOverlap, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  list: { gap: CARD_GAP, paddingHorizontal: space.md },
  heading: { paddingHorizontal: space.sm, paddingTop: space.lg },
  why: { paddingTop: space.xs },
  showMap: { paddingHorizontal: space.edge, paddingTop: space.sm },
});
