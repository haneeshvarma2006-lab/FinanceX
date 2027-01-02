import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, View } from 'react-native';
import * as Auth from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import { Tile } from './art';
import { useColors } from './theme';
import { Button, Text } from './ui';

const KEY = 'lock';
/** Long enough to fetch an amount from the bank's app without being asked again. */
const AWAY_MS = 60_000;

const isOn = () => {
  try {
    return SecureStore.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};
const ask = async (promptMessage: string) =>
  (await Auth.authenticateAsync({ promptMessage })).success;

export const lock = {
  isOn,
  /** Whoever signs in next on this phone starts without one. */
  clear: () => void SecureStore.deleteItemAsync(KEY),
  /** Turning it on or off takes the same fingerprint or PIN that opens it. */
  async toggle(): Promise<boolean> {
    if ((await Auth.getEnrolledLevelAsync()) === Auth.SecurityLevel.NONE) {
      if (isOn()) await SecureStore.deleteItemAsync(KEY);
      else {
        Alert.alert(
          'Your phone has no lock yet',
          'Set a PIN or fingerprint in your phone’s settings first. The app uses the same one.',
        );
      }
    } else if (await ask(isOn() ? 'Turn the app lock off' : 'Turn the app lock on')) {
      if (isOn()) await SecureStore.deleteItemAsync(KEY);
      else await SecureStore.setItemAsync(KEY, 'on');
    }
    return isOn();
  },
};

/** Covers the app until the phone's own fingerprint, face or PIN says who it is. */
export function LockCover({ signOut }: { signOut: () => void }) {
  const colors = useColors();
  const [locked, setLocked] = useState(isOn);
  const left = useRef(0);
  const asking = useRef(false);

  const open = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      // A phone whose own lock was taken off since can never answer.
      const none = (await Auth.getEnrolledLevelAsync()) === Auth.SecurityLevel.NONE;
      if (!none && (await ask('Open Nested Flow'))) {
        left.current = 0;
        setLocked(false);
      }
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    if (locked) void open();
  }, [locked, open]);
  useEffect(() => {
    const watch = AppState.addEventListener('change', (state) => {
      if (state === 'background') left.current = Date.now();
      else if (state === 'active' && left.current) {
        if (!asking.current && isOn() && Date.now() - left.current > AWAY_MS) setLocked(true);
        left.current = 0;
      }
    });
    return () => watch.remove();
  }, []);

  if (!locked) return null;
  return (
    <View
      accessibilityViewIsModal
      style={{
        position: 'absolute',
        inset: 0,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 32,
        backgroundColor: colors.surfaceSunken,
      }}
    >
      <Tile icon={LockKeyhole} size={64} />
      <Text size="title" weight="bold" accessibilityRole="header">
        Locked
      </Text>
      <Text tone="textSecondary" style={{ textAlign: 'center' }}>
        Use your fingerprint or your phone’s PIN. If your phone no longer has a lock, sign out and
        sign in again.
      </Text>
      <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
        <Button label="Unlock" onPress={() => void open()} />
        <Button kind="secondary" label="Sign out" onPress={signOut} />
      </View>
    </View>
  );
}
