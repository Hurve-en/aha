import { useRouter } from 'expo-router';

/** The one way out after saving. Back from the saved plan goes to Home, not to the form that made it. */
export function useOpenSavedPlan() {
  const router = useRouter();
  return (id: string) => {
    router.dismissTo('/');
    router.push({ pathname: '/plan/[id]', params: { id, saved: '1' } });
  };
}
