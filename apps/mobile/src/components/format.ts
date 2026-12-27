import type { CategoryId } from '@aha/api';

import type { IconName } from './Icon';

export const CATEGORIES: Record<CategoryId, { label: string; icon: IconName }> = {
  restaurant: { label: 'Restaurants', icon: 'silverware-fork-knife' },
  cafe: { label: 'Cafes', icon: 'coffee-outline' },
  games: { label: 'Games and activities', icon: 'bowling' },
  beach: { label: 'Beaches', icon: 'beach' },
  attraction: { label: 'Attractions', icon: 'binoculars' },
};

/** For numbers and units in different sizes: 62 gives 1 "h" and 02 "m". */
export function tripTimeParts(minutes: number): { value: string; unit: 'min' | 'h' | 'm' }[] {
  if (minutes < 60) return [{ value: String(minutes), unit: 'min' }];
  return [
    { value: String(Math.floor(minutes / 60)), unit: 'h' },
    { value: String(minutes % 60).padStart(2, '0'), unit: 'm' },
  ];
}

/** "35 min" or "1h 02m". */
export function tripTime(minutes: number): string {
  return tripTimeParts(minutes)
    .map(({ value, unit }) => (unit === 'min' ? `${value} min` : value + unit))
    .join(' ');
}

/** "₱1,000". */
export function pesos(amount: number): string {
  return `₱${amount.toLocaleString('en-US')}`;
}
