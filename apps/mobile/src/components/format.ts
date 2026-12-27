import type { CategoryId, StopCategory } from '@aha/api';

import type { IconName } from './Icon';

export const CATEGORIES: Record<CategoryId, { label: string; icon: IconName }> = {
  restaurant: { label: 'Restaurants', icon: 'silverware-fork-knife' },
  cafe: { label: 'Cafes', icon: 'coffee-outline' },
  games: { label: 'Games and activities', icon: 'bowling' },
  beach: { label: 'Beaches', icon: 'beach' },
  attraction: { label: 'Attractions', icon: 'binoculars' },
};

/** What a stop can be, in the order of the choose screen. */
export const STOP_CATEGORIES: Record<StopCategory, { label: string; icon: IconName }> = {
  mall: { label: 'Malls', icon: 'shopping-outline' },
  ...CATEGORIES,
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

/** "3 hours 27 minutes", for VoiceOver. */
export function spokenTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [
    hours > 0 && `${hours} ${hours === 1 ? 'hour' : 'hours'}`,
    (rest > 0 || hours === 0) && `${rest} ${rest === 1 ? 'minute' : 'minutes'}`,
  ];
  return parts.filter(Boolean).join(' ');
}

/** "1,000". */
export const groupDigits = (amount: number) => amount.toLocaleString('en-US');

/** "₱1,000". */
export function pesos(amount: number): string {
  return `₱${groupDigits(amount)}`;
}
