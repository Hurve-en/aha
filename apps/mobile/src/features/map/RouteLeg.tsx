import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker, Polyline, type LatLng } from 'react-native-maps';

import { Icon } from '../../components';
import { color, radius } from '../../theme';
import { layerOf } from './numberPins';
import type { Leg } from './routeLines';

const LOOKS = {
  picked: { width: 6, color: color.ink, edge: 2, edgeColor: color.ground },
  friend: { width: 2.5, color: color.inkMuted, edge: 1.5, edgeColor: color.ground },
  shared: { width: 5, color: color.ground, edge: 2, edgeColor: color.ink },
} as const;
const DASHES = [10, 8];

/**
 * One trip: its edge, then the line itself. Apple Maps draws lines in the order they were added, and the map library
 * adds a line again when any of its props change. So a line never changes: give another look another `key`.
 */
export const RouteLeg = memo(function RouteLeg({ leg, look }: { leg: Leg; look: keyof typeof LOOKS }) {
  const { width, color: lineColor, edge, edgeColor } = LOOKS[look];
  return (
    <>
      {leg.parts.map(({ kind, points }, index) => (
        <Polyline
          key={`edge-${index}`}
          coordinates={points}
          strokeWidth={width + 2 * edge}
          strokeColor={edgeColor}
          lineCap={kind === 'road' ? 'round' : 'butt'}
        />
      ))}
      {leg.parts.map(({ kind, points }, index) => (
        <Polyline
          key={`line-${index}`}
          coordinates={points}
          strokeWidth={width}
          strokeColor={lineColor}
          // Round ends would fill the gaps.
          {...(kind === 'road' ? { lineCap: 'round' } : { lineCap: 'butt', lineDashPattern: DASHES })}
        />
      ))}
    </>
  );
});

/** In the middle of a crossing, under every face and name. */
export function FerryMarker({ middle, index }: { middle: LatLng; index: number }) {
  return (
    <Marker coordinate={middle} zIndex={layerOf('ferry', index)}>
      <View testID="ferry" collapsable={false} style={styles.ferry}>
        <Icon name="ferry" small />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  ferry: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: color.ground },
});
