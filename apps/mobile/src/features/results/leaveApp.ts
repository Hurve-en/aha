import type { Outing } from '@aha/api';
import { Alert, Share } from 'react-native';

import { chatText } from '../../outingLinks';

/** Closing the share sheet isn't an error, so nothing happens then. */
export async function sendToChat(outing: Outing) {
  try {
    await Share.share({ message: chatText(outing) });
  } catch {
    Alert.alert("Couldn't open the share sheet", 'Try again.');
  }
}
