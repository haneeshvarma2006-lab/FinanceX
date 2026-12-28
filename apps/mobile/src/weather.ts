import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const KEY = 'city';
let city: string | null | undefined;
const watching = new Set<(city: string | null) => void>();

/** The city typed for the weather: undefined until the phone's store has been read, null for none. */
export function useCity() {
  const [now, setNow] = useState(city);
  useEffect(() => {
    watching.add(setNow);
    if (city === undefined) {
      void SecureStore.getItemAsync(KEY)
        .catch(() => null)
        .then((saved) => {
          city ??= saved;
          setNow(city);
        });
    }
    return () => void watching.delete(setNow);
  }, []);
  return now;
}

export async function rememberCity(next: string) {
  city = next || null;
  watching.forEach((tell) => tell(next || null));
  await (next ? SecureStore.setItemAsync(KEY, next) : SecureStore.deleteItemAsync(KEY));
}
