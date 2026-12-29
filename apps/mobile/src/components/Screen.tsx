import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, radius, space, type Color } from '../theme';

export type ScreenProps = {
  children: ReactNode;
  /** Without one, the content starts at the very top, behind the status bar. */
  header?: ReactNode;
  /** Buttons that stay at the bottom. Without one, content that doesn't scroll runs under the home indicator. */
  footer?: ReactNode;
  scroll?: boolean;
  /** `lilac` is for the group, such as Home and Who's coming. The footer stays white. */
  background?: Extract<Color, 'ground' | 'lilac'>;
  /** Rounds the footer's top corners and lays it over the end of the content. */
  hasFooterSheet?: boolean;
};

/** Keeps the header and footer inside the phone's safe areas. */
export function Screen({ children, header, footer, scroll = true, background = 'ground', hasFooterSheet = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: color[background] }]}>
      {header ? <View style={{ paddingTop: insets.top }}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          // Content that stands on the sheet must not leave it when there is nothing to scroll.
          alwaysBounceVertical={!hasFooterSheet}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            !footer && { paddingBottom: insets.bottom },
            hasFooterSheet && styles.underFooterSheet,
          ]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, hasFooterSheet && styles.underFooterSheet]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, hasFooterSheet && styles.footerSheet, { paddingBottom: insets.bottom + space.sm }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  footer: { paddingHorizontal: space.edge, paddingTop: space.md, gap: space.sm, backgroundColor: color.ground },
  footerSheet: {
    marginTop: -radius.sheetBig,
    paddingTop: space.edge,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
  },
  underFooterSheet: { paddingBottom: radius.sheetBig },
});
