import type { Outing } from '@aha/api';
import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, Tag, Text } from '../../components';
import type { Person } from '../../outing';
import { space } from '../../theme';
import { OpenedOuting } from '../evidence/OpenedOuting';
import { OutingMap } from '../map/OutingMap';
import { useRouteLines } from '../map/useRouteLines';
import { Overlay } from '../results/Overlay';
import { useAndroidBack } from '../results/useAndroidBack';

type FinalOutingProps = {
  outing: Outing;
  people: Person[];
  notices: ReactNode;
  buttons: ReactNode;
  onBack: () => void;
  onOptions: () => void;
};

/** Always open, and compared with nothing, because the group is done choosing. */
export function FinalOuting({ outing, people, notices, buttons, onBack, onOptions }: FinalOutingProps) {
  const [isBigMap, setIsBigMap] = useState(false);
  const toggleMap = () => setIsBigMap(!isBigMap);
  const lines = useRouteLines(people, outing);
  useAndroidBack(isBigMap, toggleMap);
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ gestureEnabled: !isBigMap }} />
      <OpenedOuting
        outings={[outing]}
        index={0}
        people={people}
        lines={lines}
        isFirstTime
        top={
          <View style={styles.top}>
            <View style={styles.row}>
              <IconButton icon="chevron-left" label="Back" background="ink" onPress={onBack} />
              <View style={styles.right}>
                <Tag text="Final" icon="check" look="ink" />
                <IconButton icon="dots-horizontal" label="Plan options" background="ground" onPress={onOptions} />
              </View>
            </View>
            {notices}
          </View>
        }
        buttons={
          <>
            {outing.stops.length > 1 ? (
              <Text variant="support" color="inkMuted" style={styles.centred}>
                The trip home isn&apos;t counted.
              </Text>
            ) : null}
            {buttons}
          </>
        }
        onShowMap={toggleMap}
      />
      {isBigMap ? (
        <Overlay>
          <OutingMap people={people} shown={outing} lines={lines} isBig onToggleSize={toggleMap} />
        </Overlay>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centred: { textAlign: 'center' },
  top: { flex: 1, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
