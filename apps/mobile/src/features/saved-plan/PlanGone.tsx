import { useRouter } from 'expo-router';

import { MessageScreen } from '../../components';
import { useGoBack } from '../login/useGoBack';

/** The same for a plan that was deleted, that ended, and that is somebody else's. */
export function PlanGone() {
  const router = useRouter();
  return (
    <MessageScreen
      title="This plan isn't here any more"
      body="Plans are deleted 30 days after their last change, or when you delete them."
      onBack={useGoBack()}
      buttons={[{ label: 'See saved plans', onPress: () => router.dismissTo('/plans') }]}
    />
  );
}
