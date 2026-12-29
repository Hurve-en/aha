import type { OutingStop } from '@aha/api';
import { useSyncExternalStore } from 'react';
import { ActionSheetIOS, Linking, Settings } from 'react-native';

import { directionsLink, MAP_APPS, type MapApp } from '../../outingLinks';

/** Kept in the phone's own settings for this app. It is about the phone, so logging out leaves it. */
export const MAP_APP = 'aha-map-app';

const listeners = new Set<() => void>();
const listen = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

/** Anything but an app we offer counts as no choice. */
const readMapApp = (): MapApp | undefined => {
  const stored: unknown = Settings.get(MAP_APP);
  return MAP_APPS.find((app) => app === stored);
};

function rememberMapApp(app: MapApp) {
  Settings.set({ [MAP_APP]: app });
  listeners.forEach((onChange) => onChange());
}

/** The app that Directions opens, or undefined until one is chosen. */
export const useMapApp = () => useSyncExternalStore(listen, readMapApp);

/** Opens the remembered app, or asks which one. */
export function openDirections(stop: OutingStop) {
  const app = readMapApp();
  if (app) openIn(app, stop);
  else askForMapApp({ title: `Directions to ${stop.name}` }, (chosen) => openIn(chosen, stop));
}

export const changeMapApp = () => askForMapApp({ title: 'Open directions in' }, rememberMapApp);

/** Remembers the app only when it opened. When it didn't, the choice comes back. */
async function openIn(app: MapApp, stop: OutingStop) {
  try {
    await Linking.openURL(directionsLink(app, stop));
  } catch {
    askForMapApp({ title: `Couldn't open ${app}`, message: 'Try another map app.' }, (other) => openIn(other, stop));
    return;
  }
  rememberMapApp(app);
}

function askForMapApp(words: { title: string; message?: string }, onChoose: (app: MapApp) => void) {
  ActionSheetIOS.showActionSheetWithOptions(
    { ...words, options: [...MAP_APPS, 'Cancel'], cancelButtonIndex: MAP_APPS.length },
    (choice) => {
      const app = MAP_APPS[choice];
      if (app) onChoose(app);
    },
  );
}
