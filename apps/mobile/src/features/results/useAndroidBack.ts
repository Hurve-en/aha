import { useEffect, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

/** While something covers the screen, Android's back button closes it instead of leaving the screen. */
export function useAndroidBack(isCovered: boolean, onBack: () => void) {
  const goBack = useEffectEvent(onBack);

  useEffect(() => {
    if (!isCovered) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => listener.remove();
  }, [isCovered]);
}
