import { Fragment } from 'react';
import { StyleSheet } from 'react-native';

import { Text, tripTimeParts } from '../../components';
import { type } from '../../theme';

type TripTimeProps = { minutes: number; variant: 'hero' | 'cardHero' | 'cardNumber' };

/** Big digits with small units. Shrinks to fit instead of cutting off a digit. In `hero`, the words beside it say "minutes". */
export function TripTime({ minutes, variant }: TripTimeProps) {
  return (
    <Text variant={variant} numberOfLines={1} adjustsFontSizeToFit style={variant === 'hero' && styles.hero}>
      {tripTimeParts(minutes).map(({ value, unit }, index) => (
        <Fragment key={unit}>
          {index > 0 ? ' ' : ''}
          {value}
          {variant === 'hero' && unit === 'min' ? null : <Text variant="unit"> {unit}</Text>}
        </Fragment>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  // The tight spacing also makes the text narrower after the last digit, which would cut it.
  hero: { paddingRight: -type.hero.letterSpacing },
});
