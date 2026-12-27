import { Fragment } from 'react';

import { Text, tripTimeParts, type TextProps } from '../../components';

type TripTimeProps = Pick<TextProps, 'color'> & { minutes: number; size: 'row' | 'tile' };

/** Shrinks to fit instead of cutting off a digit. */
export function TripTime({ minutes, size, color }: TripTimeProps) {
  const isRow = size === 'row';
  return (
    <Text variant={isRow ? 'bigNumber' : 'tileNumber'} color={color} numberOfLines={1} adjustsFontSizeToFit>
      {tripTimeParts(minutes).map(({ value, unit }, index) => (
        <Fragment key={unit}>
          {index > 0 ? ' ' : ''}
          {value}
          <Text variant={isRow ? 'bigUnit' : 'label'} weight={isRow ? 'bold' : 'medium'} color={color}>
            {unit === 'min' ? ' min' : unit}
          </Text>
        </Fragment>
      ))}
    </Text>
  );
}
