import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Svg, { Path } from 'react-native-svg';
import { api, DEVICE, type Session } from './api';

/**
 * Google sign-in, in the phone's own browser: Google refuses to run inside an
 * app. The website sends the person back with `nestedflow://signed-in?code=…`,
 * which only works together with the claim kept here.
 */
const KEY = 'google-claim';

export function useGoogle(
  save: (work: () => Promise<unknown>) => Promise<void>,
  signIn: (session: Session) => Promise<void>,
) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    api<{ available: boolean }>('GET', 'auth/google').then(
      (answer) => setAvailable(answer.available),
      () => {}, // Offline: signing in with a password says so.
    );
  }, []);

  useEffect(() => {
    const finish = async (url?: string | null) => {
      const code = /^nestedflow:\/\/signed-in\/?\?code=([\w-]{43})$/.exec(url ?? '')?.[1];
      const claim = code && (await SecureStore.getItemAsync(KEY));
      // No claim: this phone did not ask, or the link was used already.
      if (!claim) return;
      await save(async () => {
        await SecureStore.deleteItemAsync(KEY);
        await signIn(
          await api<Session>('POST', 'auth/google/session', { code, claim, deviceName: DEVICE }),
        );
      });
    };
    const links = Linking.addEventListener('url', ({ url }) => void finish(url));
    // Android may have closed the app while the browser was in front.
    void Linking.getInitialURL().then(finish);
    return () => links.remove();
  }, [save, signIn]);

  const start = () =>
    save(async () => {
      const { url, claim } = await api<{ url: string; claim: string }>('POST', 'auth/google');
      await SecureStore.setItemAsync(KEY, claim);
      await Linking.openURL(url);
    });

  return { available, start };
}

/** Google's own mark, in the colours it asks for. */
export const GoogleMark = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 18 18">
    <Path
      fill="#4285F4"
      d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
    />
    <Path
      fill="#34A853"
      d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"
    />
    <Path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z" />
    <Path
      fill="#EA4335"
      d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"
    />
  </Svg>
);
