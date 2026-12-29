import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { color } from '../theme';

/**
 * Hides names, areas and emails in the app switcher, where iOS keeps a picture of the screen. Goes last over the whole
 * app, and in every `Modal`, because those lie over everything else.
 */
export function PrivacyCover() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setIsShown(state !== 'active'));
    return () => listener.remove();
  }, []);
  return isShown ? <View testID="privacy-cover" style={styles.cover} /> : null;
}

const styles = StyleSheet.create({ cover: { ...StyleSheet.absoluteFill, backgroundColor: color.lilac } });
