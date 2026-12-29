import { useEffect, useEffectEvent, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header, Screen, Text, useReduceMotion } from '../../components';
import { color, radius, size, space } from '../../theme';
import { useGoBack } from './useGoBack';

type FormScreenProps = {
  title: string;
  intro?: string;
  children: ReactNode;
  /** The main button. It stays above the keyboard. */
  footer?: ReactNode;
  /** What the message at the top is about. Each new one scrolls the form to the top, so the message is seen. */
  topMessageFor?: object | null;
};

/** AHA's own forms: a title on lilac, then a white sheet with the fields. */
export function FormScreen({ title, intro, children, footer, topMessageFor }: FormScreenProps) {
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  useFieldInView(scroll, content);
  useEffect(() => {
    if (topMessageFor) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [topMessageFor]);

  return (
    // The keyboard covers the home indicator, so the footer's space for it can go behind the keys.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={styles.frame}>
      <Screen
        background="lilac"
        scroll={false}
        header={<Header backBackground="ground" onBack={goBack} />}
        footer={footer}
      >
        <ScrollView
          ref={scroll}
          bounces={false}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.grow}
        >
          <View ref={content} style={styles.grow}>
            <View style={styles.words}>
              <Text variant="display" accessibilityRole="header">
                {title}
              </Text>
              {intro ? <Text>{intro}</Text> : null}
            </View>
            <View style={[styles.sheet, !footer && { paddingBottom: insets.bottom + space.sm }]}>{children}</View>
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Scrolls the field that is being typed in, with its label, to the top of what the keyboard leaves free. */
function useFieldInView(
  scroll: RefObject<ComponentRef<typeof ScrollView> | null>,
  content: RefObject<ComponentRef<typeof View> | null>,
) {
  const isReduced = useReduceMotion();
  const showField = useEffectEvent(() => {
    if (!content.current) return;
    TextInput.State.currentlyFocusedInput()?.measureLayout(content.current, (_left, top) =>
      scroll.current?.scrollTo({ y: Math.max(top - LABEL_SPACE, 0), animated: !isReduced }),
    );
  });
  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidShow', () => showField());
    return () => listener.remove();
  }, []);
}

const LABEL_SPACE = size.minTouch + space.xl;

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: color.ground },
  grow: { flexGrow: 1 },
  words: { gap: space.sm, paddingHorizontal: space.edge, paddingTop: space.sm, paddingBottom: space.lg },
  sheet: {
    flexGrow: 1,
    gap: space.md,
    paddingHorizontal: space.edge,
    paddingTop: space.edge,
    paddingBottom: space.md,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
    backgroundColor: color.ground,
  },
});
