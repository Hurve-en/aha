import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, space } from '../theme';

export type ScreenProps = {
  children: ReactNode;
  /** Without one, the content starts at the very top, behind the status bar. */
  header?: ReactNode;
  /** Buttons that stay at the bottom. Without one, content that doesn't scroll runs under the home indicator. */
  footer?: ReactNode;
  scroll?: boolean;
};

/** Keeps the header and footer inside the phone's safe areas. */
export function Screen({ children, header, footer, scroll = true }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      {header ? <View style={{ paddingTop: insets.top }}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, !footer && { paddingBottom: insets.bottom }]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + space.sm }]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.surface },
  content: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
});
