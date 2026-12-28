import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

/** While the bigger map is open, Android's back button closes it instead of leaving the screen. */
export function useBigMap() {
  const [isBigMap, setIsBigMap] = useState(false);

  useEffect(() => {
    if (!isBigMap) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setIsBigMap(false);
      return true;
    });
    return () => listener.remove();
  }, [isBigMap]);

  return { isBigMap, toggleMapSize: () => setIsBigMap(!isBigMap) };
}
