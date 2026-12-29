import type { LatLng } from 'react-native-maps';

/** The same box as `LOCATION` in tools/make-seed.ts. */
const CEBU = { south: 9.35, north: 11.45, west: 123.2, east: 124.65 };
/** The lines are saved with 4 decimals, not the usual 5. */
const PRECISION = 1e4;
/** Far more than a longitude needs, and still a whole number in 32 bits. */
const MAX_SHIFT = 25;

/** The points of an encoded polyline. Null when it is damaged or leaves Cebu, because half a line would mislead. */
export function decodeLine(text: string): LatLng[] | null {
  const steps = decodeNumbers(text);
  if (!steps || steps.length < 4 || steps.length % 2 !== 0) return null;

  const points: LatLng[] = [];
  let [lat, lon] = [0, 0];
  for (let index = 0; index < steps.length; index += 2) {
    lat += steps[index]!;
    lon += steps[index + 1]!;
    points.push({ latitude: lat / PRECISION, longitude: lon / PRECISION });
  }
  return points.every(isInCebu) ? points : null;
}

function decodeNumbers(text: string): number[] | null {
  const numbers: number[] = [];
  let [value, shift] = [0, 0];
  for (const letter of text) {
    const chunk = letter.charCodeAt(0) - 63;
    if (chunk < 0 || chunk > 63 || shift > MAX_SHIFT) return null;
    value |= (chunk & 0x1f) << shift;
    shift += 5;
    if (chunk >= 0x20) continue;
    numbers.push(value & 1 ? ~(value >> 1) : value >> 1);
    [value, shift] = [0, 0];
  }
  return shift === 0 ? numbers : null;
}

const isInCebu = ({ latitude, longitude }: LatLng) =>
  latitude >= CEBU.south && latitude <= CEBU.north && longitude >= CEBU.west && longitude <= CEBU.east;
