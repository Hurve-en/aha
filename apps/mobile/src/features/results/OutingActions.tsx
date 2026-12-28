import type { Outing } from '@aha/api';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '../../components';
import { color, size, space } from '../../theme';
import { askForDirections, sendToChat } from './leaveApp';

/** Under the evidence of an opened outing: what we know about each stop, how to get there, and sending the plan. */
export function OutingActions({ outing }: { outing: Outing }) {
  const isOneStop = outing.stops.length === 1;
  return (
    <View style={styles.actions}>
      {outing.stops.map((stop, index) => (
        <View key={stop.id}>
          <View style={styles.stop}>
            <Text variant="support" weight="bold" style={styles.name}>
              {isOneStop ? stop.name : `${index + 1}. ${stop.name}`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Directions to ${stop.name}`}
              onPress={() => askForDirections(stop)}
              style={styles.link}
            >
              <Text variant="support" weight="bold" color="green" style={styles.linkText}>
                Directions
              </Text>
            </Pressable>
          </View>
          {stop.price_note ? (
            <Text variant="support" color="inkMuted">
              {stop.price_note}
            </Text>
          ) : null}
        </View>
      ))}
      <Button label="Send to chat" kind="second" onPress={() => sendToChat(outing)} />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    backgroundColor: color.surface,
  },
  stop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  link: { minHeight: size.minTouch, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
