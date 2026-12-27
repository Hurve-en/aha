import type { SuggestedPlace } from '@aha/api';
import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORIES, Icon, Text } from '../../components';
import { color, radius, size, space } from '../../theme';
import { PlaceNumber, RowShape } from './RowShape';
import { TripTime } from './TripTime';
import { usePhoneLayout } from './usePhoneLayout';
import { kindAndPrice, longestTripOwner, spokenPlace, type PersonTrip } from './words';

type PlaceRowProps = {
  place: SuggestedPlace;
  /** The same as on its map pin, starting at 1 for the fairest. */
  number: number;
  trips: PersonTrip[];
  isChosen: boolean;
  onPress: () => void;
};

export function PlaceRow({ place, number, trips, isChosen, onPress }: PlaceRowProps) {
  const { isLargeText } = usePhoneLayout();
  const maxLines = (lines: number) => (isLargeText ? undefined : lines);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenPlace(place, number, trips)}
      accessibilityState={{ expanded: isChosen }}
      onPress={onPress}
      style={({ pressed }) => (pressed || isChosen) && styles.tinted}
    >
      <RowShape
        number={<PlaceNumber number={number} isChosen={isChosen} />}
        time={
          <>
            <TripTime minutes={place.longest_trip_minutes} size="row" />
            <Text variant="label" color="inkMuted" numberOfLines={maxLines(2)}>
              {longestTripOwner(trips)}
            </Text>
          </>
        }
      >
        {number === 1 || place.needs_ferry ? (
          <View style={styles.tags}>
            {number === 1 ? (
              <View style={[styles.tag, styles.fairest]}>
                <Text variant="label" color="onGreen">
                  Fairest
                </Text>
              </View>
            ) : null}
            {place.needs_ferry ? (
              <View style={[styles.tag, styles.ferry]}>
                <Icon name="ferry" color="ferry" small />
                <Text variant="label" color="ferry">
                  Needs a ferry
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <Text variant="name" numberOfLines={maxLines(2)}>
          {place.name}
        </Text>
        <View style={[styles.support, isLargeText && styles.supportWraps]}>
          <Icon name={CATEGORIES[place.category].icon} color="inkMuted" small />
          <Text variant="support" color="inkMuted" style={!isLargeText && styles.price}>
            {kindAndPrice(place)}
          </Text>
          <Text variant="support" color="inkMuted" numberOfLines={maxLines(1)} style={styles.area}>
            · {place.municipality}
          </Text>
        </View>
      </RowShape>
      {isChosen ? <View pointerEvents="none" style={styles.outline} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tinted: { backgroundColor: color.greenTint },
  outline: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: color.green },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.tag,
  },
  fairest: { backgroundColor: color.green },
  ferry: { backgroundColor: color.ferryTint },
  support: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.iconSmall },
  supportWraps: { flexWrap: 'wrap' },
  price: { flexShrink: 0 },
  area: { flexShrink: 1 },
});
