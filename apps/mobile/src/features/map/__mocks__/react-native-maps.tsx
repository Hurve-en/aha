import { jest } from '@jest/globals';
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';
import type { MapMarkerProps, MapPolylineProps, MapViewProps, Region } from 'react-native-maps';

// Jest uses this file in every test that loads the map, because the real library needs an iPhone.

export const animateToRegion = jest.fn<(region: Region, duration: number) => void>();

export default function MockMap({ ref, ...props }: MapViewProps & { ref?: Ref<unknown>; children?: ReactNode }) {
  useImperativeHandle(ref, () => ({ animateToRegion }));
  return <View testID="map" {...props} />;
}

export const Polyline = jest.fn((props: MapPolylineProps) => <View testID="line" {...props} />);

export const Marker = (props: MapMarkerProps) => <View testID="pin" {...props} />;
