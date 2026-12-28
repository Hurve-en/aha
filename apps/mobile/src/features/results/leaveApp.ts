import type { Outing, OutingStop } from '@aha/api';
import { ActionSheetIOS, Alert, Linking, Share } from 'react-native';

import { chatText, directionsLink, MAP_APPS } from '../../outingLinks';

export function askForDirections(stop: OutingStop) {
  ActionSheetIOS.showActionSheetWithOptions(
    { title: `Directions to ${stop.name}`, options: [...MAP_APPS, 'Cancel'], cancelButtonIndex: MAP_APPS.length },
    async (choice) => {
      const app = MAP_APPS[choice];
      if (!app) return;
      try {
        await Linking.openURL(directionsLink(app, stop));
      } catch {
        Alert.alert(`Couldn't open ${app}`, 'Try another map app.');
      }
    },
  );
}

/** Closing the share sheet isn't an error, so nothing happens then. */
export async function sendToChat(outing: Outing) {
  try {
    await Share.share({ message: chatText(outing) });
  } catch {
    Alert.alert("Couldn't open the share sheet", 'Try again.');
  }
}
