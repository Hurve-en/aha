import { Fragment } from 'react';

import { Text, tripTimeParts } from '../../components';

type TripTimeProps = { minutes: number; variant: 'hero' | 'cardHero' | 'cardNumber' };

/** Big digits with small units. Shrinks to fit instead of cutting off a digit. In `hero`, the words beside it say "minutes". */
export function TripTime({ minutes, variant }: TripTimeProps) {
  return (
    <Text variant={variant} numberOfLines={1} adjustsFontSizeToFit>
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
