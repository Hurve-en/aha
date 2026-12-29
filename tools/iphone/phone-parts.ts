import { registerHooks } from 'node:module';

/** Lets Node load the app's request code. These two parts exist only on a phone, and nobody is logged in here. */
const STAND_INS: Record<string, string> = {
  'react-native': 'export const Settings = { get: () => true, set() {} };',
  'expo-secure-store': 'export const getItemAsync = async () => null, setItemAsync = async () => {}, deleteItemAsync = async () => {};\nexport const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 0;',
};

registerHooks({
  resolve(name, context, next) {
    const standIn = STAND_INS[name];
    if (standIn) return { url: `data:text/javascript,${encodeURIComponent(standIn)}`, shortCircuit: true };
    // The app leaves out `.ts`, which Expo adds and Node doesn't.
    const isOfApp = /^\.\.?\//.test(name) && context.parentURL?.includes('/apps/mobile/src/');
    return next(isOfApp && !name.endsWith('.ts') ? `${name}.ts` : name, context);
  },
});
