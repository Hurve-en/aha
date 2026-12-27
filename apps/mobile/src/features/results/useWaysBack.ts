import { useRouter } from 'expo-router';

/** Goes back to a screen, or opens it if nothing is behind this one. A second tap does nothing more. */
export function useWaysBack() {
  const router = useRouter();
  return { toChoose: () => router.dismissTo('/choose'), toGroup: () => router.dismissTo('/group') };
}
