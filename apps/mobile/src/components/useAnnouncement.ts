import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** VoiceOver says the words when they appear or change. */
export function useAnnouncement(words: string | null | undefined) {
  useEffect(() => {
    if (words) AccessibilityInfo.announceForAccessibility(words);
  }, [words]);
}
