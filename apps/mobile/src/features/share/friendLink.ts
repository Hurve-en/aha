import type { ShareLink } from '@aha/api';
import { Alert, Share } from 'react-native';

/** The website's address, or null while there is none. Without it, a link would lead nowhere. */
export const webUrl = () => process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/+$/, '') || null;

/** Only the sentence and the link: the friend's page says the rest. Closing the share sheet changes nothing. */
export async function sendFriendLink(address: string, { token }: Pick<ShareLink, 'token'>) {
  try {
    await Share.share({ message: `Which of these works for you?\n${address}/r#${token}` });
  } catch {
    Alert.alert("Couldn't open the share sheet", 'Try again.');
  }
}
