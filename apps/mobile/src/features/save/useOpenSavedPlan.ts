import { useRouter } from 'expo-router';

import { usePlan } from '../../plan';

/** The one way out after saving. Back from the saved plan goes to Home, not to the form that made it. */
export function useOpenSavedPlan() {
  const router = useRouter();
  const { markSaved } = usePlan();
  return (id: string) => {
    markSaved(id);
    router.dismissTo('/');
    router.push({ pathname: '/plan/[id]', params: { id } });
  };
}
