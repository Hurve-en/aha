import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, radius, space } from '../theme';
import { Button } from './Button';
import { ErrorBox, type ErrorBoxProps } from './ErrorBox';
import { PrivacyCover } from './PrivacyCover';
import { Text } from './Text';

export type SheetProps = {
  question: string;
  body?: string;
  /** The button that does it, or one per choice. */
  children: ReactNode;
  keepLabel?: string;
  /** Also called for a tap outside. */
  onKeep: () => void;
  /** While the answer is being sent. Keeping is then too late, so the sheet can't be closed. */
  busy?: boolean;
  /** The sheet stays open when it fails. */
  error?: ErrorBoxProps | null;
};

/** A question over the screen. Show it only while it is asked. */
export function Sheet({ question, body, children, keepLabel = 'Keep it', onKeep, busy = false, error }: SheetProps) {
  const insets = useSafeAreaInsets();
  const title = useRef<ComponentRef<typeof View>>(null);
  const keep = busy ? undefined : onKeep;
  const isShown = useRef(false);

  const focusQuestion = () => {
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  };
  // One sheet can go on to another question, and then it doesn't open again.
  useEffect(() => {
    if (isShown.current) focusQuestion();
  }, [question]);

  return (
    <Modal
      testID="sheet"
      transparent
      animationType="fade"
      onRequestClose={keep}
      onShow={() => {
        isShown.current = true;
        focusQuestion();
      }}
    >
      <View accessibilityViewIsModal style={[styles.screen, { paddingTop: insets.top + space.lg }]}>
        <Pressable testID="sheet-outside" accessible={false} onPress={keep} style={styles.outside} />
        <ScrollView
          style={styles.sheet}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.sm }]}
        >
          <View ref={title} accessible accessibilityRole="header" accessibilityLabel={question}>
            <Text variant="title">{question}</Text>
          </View>
          {body ? <Text color="inkMuted">{body}</Text> : null}
          {error ? <ErrorBox {...error} /> : null}
          {children}
          {busy ? null : <Button label={keepLabel} kind="second" onPress={onKeep} />}
        </ScrollView>
      </View>
      <PrivacyCover />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  outside: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20, 13, 32, 0.55)' },
  sheet: {
    flexGrow: 0,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
    backgroundColor: color.ground,
  },
  content: { gap: space.md, paddingHorizontal: space.edge, paddingTop: space.xl },
});
