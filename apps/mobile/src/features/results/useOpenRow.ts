import { useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';

import { scrollToShow } from './scrollToShow';
import { useReduceMotion } from './useReduceMotion';

/** Scrolls the list to a row whose evidence opened, once the phone knows where both are. */
export function useOpenRow() {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const view = useRef({ offset: 0, height: 0 });
  const rowTop = useRef<number | null>(null);
  const evidence = useRef<{ y: number; height: number } | null>(null);
  const reduceMotion = useReduceMotion();

  const show = () => {
    if (rowTop.current === null || !evidence.current || view.current.height === 0) return;
    const evidenceTop = rowTop.current + evidence.current.y;
    const y = scrollToShow(
      { top: rowTop.current, evidenceTop, bottom: evidenceTop + evidence.current.height },
      view.current,
    );
    if (y !== view.current.offset) list.current?.scrollTo({ y, animated: !reduceMotion });
  };

  return {
    list,
    /** Call when another row opens or this one closes, so that old positions aren't used. */
    forget: () => {
      rowTop.current = null;
      evidence.current = null;
    },
    onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      view.current.offset = nativeEvent.contentOffset.y;
    },
    onListLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      view.current.height = nativeEvent.layout.height;
      show();
    },
    onRowLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      rowTop.current = nativeEvent.layout.y;
      show();
    },
    onEvidenceLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      evidence.current = nativeEvent.layout;
      show();
    },
  };
}
