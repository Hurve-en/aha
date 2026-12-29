import { useRouter } from 'expo-router';

export function useGoBack() {
  const router = useRouter();
  // Opened by a link, there is no screen to go back to.
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}
