import type { CategoryId } from '@aha/api';
import { Animated, StyleSheet, useAnimatedValue, View } from 'react-native';

import { AnythingPicture, Button, CATEGORIES, Face, isAnything, kick, KindPicture, pickedKinds, PressScale, Text, usePhoneLayout, useReduceMotion } from '../../components';
import { MAX_STOPS, usePlan } from '../../plan';
import { color, radius, size, space } from '../../theme';

const DESCRIPTIONS: Record<CategoryId, string> = {
  mall: 'Shops and food in one building',
  restaurant: 'From street food to steak',
  cafe: 'Coffee and something sweet',
  games: 'Bowling, karting, arcades, karaoke',
  beach: 'Some need a ferry',
  attraction: 'Parks, views and sights',
};

const ORDINALS = ['1st', '2nd', '3rd'];

/** "Anything", then one tile per kind of stop. They never change places, so a second tap can't hit the wrong one. */
export function StopTiles({ offered }: { offered: CategoryId[] }) {
  const kinds = pickedKinds(usePlan().stops);
  // A picked stop keeps its tile when it is no longer offered, so that only the person removes it.
  const listed = (Object.keys(CATEGORIES) as CategoryId[]).filter(
    (category) => offered.includes(category) || kinds.includes(category),
  );

  return (
    <View style={styles.tiles}>
      <AnythingTile />
      {listed.map((category) => (
        <StopTile key={category} category={category} isOffered={offered.includes(category)} />
      ))}
    </View>
  );
}

/** Lets the picture of a tile jump up in size for a moment. */
function usePop() {
  const value = useAnimatedValue(0);
  const isReduced = useReduceMotion();
  return {
    pop: () => {
      if (!isReduced) kick(value, 1);
    },
    popStyle: { transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }] },
  };
}

function AnythingTile() {
  const { stops, toggleStop } = usePlan();
  const { isCompact, isStacked } = usePhoneLayout();
  const isPicked = isAnything(stops);
  const { pop, popStyle } = usePop();

  return (
    <PressScale
      accessibilityRole="checkbox"
      accessibilityLabel="Anything"
      accessibilityHint="The fairest place of each kind"
      accessibilityState={{ checked: isPicked }}
      onPress={() => {
        toggleStop('anything');
        if (!isPicked) pop();
      }}
      style={[styles.tile, styles.wideTile, isStacked && styles.tileStacked, isPicked && styles.anythingPicked]}
    >
      <Animated.View style={popStyle}>
        <AnythingPicture size={pictureSize(isStacked, isCompact)} />
      </Animated.View>
      <Text variant="name" maxFontSizeMultiplier={LONGEST_WORD_SCALE} style={styles.fill}>
        Anything
      </Text>
    </PressScale>
  );
}

function StopTile({ category, isOffered }: { category: CategoryId; isOffered: boolean }) {
  const { stops, toggleStop, moveStopEarlier } = usePlan();
  const kinds = pickedKinds(stops);
  const { width, isCompact, isStacked } = usePhoneLayout();
  const { label } = CATEGORIES[category];
  const position = kinds.indexOf(category);
  const isPicked = position >= 0;
  const isOff = !isPicked && kinds.length >= MAX_STOPS;
  const { pop, popStyle } = usePop();

  const shape = isStacked
    ? styles.tileStacked
    : { width: (width - 2 * space.lg - space.sm) / 2, minHeight: tileHeight(isCompact) };

  return (
    <PressScale
      accessibilityRole="checkbox"
      accessibilityLabel={[label, isPicked && `stop ${position + 1} of ${kinds.length}`, !isOffered && 'not available anymore']
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={isOff ? `${MAX_STOPS} is the most` : DESCRIPTIONS[category]}
      accessibilityState={{ checked: isPicked, disabled: isOff }}
      accessibilityActions={position > 0 ? [{ name: 'makeEarlier', label: `Make it ${ORDINALS[position - 1]}` }] : undefined}
      onAccessibilityAction={() => moveStopEarlier(category)}
      disabled={isOff}
      onPress={() => {
        toggleStop(category);
        if (!isPicked) pop();
      }}
      style={[styles.tile, shape, isPicked && { backgroundColor: color[category], borderColor: color.ink }, isOff && styles.off]}
    >
      <Animated.View style={[popStyle, isOff && styles.pictureOff]}>
        <KindPicture kind={category} size={pictureSize(isStacked, isCompact)} />
      </Animated.View>
      <Text
        variant="name"
        color={isOff ? 'inkMuted' : 'ink'}
        maxFontSizeMultiplier={LONGEST_WORD_SCALE}
        style={isStacked && styles.fill}
      >
        {label}
      </Text>
      {isPicked ? (
        <View style={[styles.number, !isStacked && styles.numberInCorner]}>
          <Text variant="name" color="onInk" maxFontSizeMultiplier={1.2}>
            {position + 1}
          </Text>
        </View>
      ) : null}
    </PressScale>
  );
}

/** The stops in visiting order. Each one after the first can change places with the one before it. */
export function OrderList() {
  const { stops, moveStopEarlier } = usePlan();
  const { isStacked } = usePhoneLayout();

  return (
    <View style={styles.order}>
      {pickedKinds(stops).map((stop, index) => {
        const { label } = CATEGORIES[stop];
        const earlier = ORDINALS[index - 1];
        return (
          <View key={stop} style={[styles.orderRow, isStacked && styles.orderRowStacked, index > 0 && styles.orderLine]}>
            <Text variant="name" style={!isStacked && styles.fill}>
              {`${index + 1}. ${label}`}
            </Text>
            {earlier ? (
              <Button
                small
                kind="second"
                label={`Make ${earlier}`}
                accessibilityLabel={`Make ${earlier}, ${label}`}
                onPress={() => moveStopEarlier(stop)}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** As tall as the tiles, so the price doesn't jump when they arrive. */
export function LoadingTiles() {
  const { isCompact, isStacked } = usePhoneLayout();
  return (
    <View style={[styles.loading, { minHeight: 3 * tileHeight(isCompact) + wideTileHeight(isCompact) + 3 * space.sm }]}>
      {isStacked ? null : (
        <View style={styles.faces}>
          {[0, 1, 2].map((index) => (
            <Face key={index} index={index} size={size.faceLine} />
          ))}
        </View>
      )}
      <Text color="inkMuted">Checking what you can do</Text>
    </View>
  );
}

const pictureSize = (isStacked: boolean, isCompact: boolean) => (isStacked ? 52 : isCompact ? 36 : 42);
const tileHeight = (isCompact: boolean) => (isCompact ? 108 : 120);

/** The picture with its plate, inside the tile's padding. */
const wideTileHeight = (isCompact: boolean) => pictureSize(false, isCompact) + 2 * space.xs + 2 * 10;

/** Any larger, and "Restaurants" breaks in two between its picture and its number on a small phone. */
const LONGEST_WORD_SCALE = 1.9;
const NUMBER_SIZE = 34;
// The same in every state, so nothing moves when a tile is picked.
const BORDER = 3;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    justifyContent: 'space-between',
    gap: space.xs,
    paddingHorizontal: space.md - BORDER,
    paddingVertical: 10 - BORDER,
    borderRadius: radius.card,
    borderWidth: BORDER,
    borderColor: color.paper,
    backgroundColor: color.paper,
  },
  wideTile: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md },
  tileStacked: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md - BORDER },
  anythingPicked: { backgroundColor: color.lilac, borderColor: color.ink },
  off: { backgroundColor: color.off, borderColor: color.off },
  pictureOff: { opacity: 0.45 },
  number: {
    width: NUMBER_SIZE,
    height: NUMBER_SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.ink,
  },
  numberInCorner: { position: 'absolute', top: space.md - BORDER, right: space.md - BORDER },
  order: { paddingHorizontal: 14, paddingVertical: space.xs, borderRadius: radius.card, backgroundColor: color.paper },
  orderRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  orderRowStacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', paddingVertical: space.md },
  orderLine: { borderTopWidth: 1, borderTopColor: color.divider },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  faces: { flexDirection: 'row', gap: space.sm },
});
