import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** False while another screen is open or the app is in the background. */
export function useIsShown(): boolean {
  const isFocused = useIsFocused();
  const [isInBackground, setIsInBackground] = useState(false);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setIsInBackground(state === 'background'));
    return () => listener.remove();
  }, []);

  return isFocused && !isInBackground;
}
