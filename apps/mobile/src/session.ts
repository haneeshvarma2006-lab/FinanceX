import { createContext, use } from 'react';
import type { Session, User } from './api';

type Value = {
  user: User | null;
  signIn: (session: Session) => Promise<void>;
  signOut: () => Promise<void>;
  /** Clears this phone only, for when the server has already ended the session. */
  forget: () => void;
};

export const SessionContext = createContext<Value | null>(null);

export function useAccount(): Omit<Value, 'user'> & { user: User } {
  const value = use(SessionContext);
  if (!value?.user) throw new Error('No one is signed in');
  return value as Omit<Value, 'user'> & { user: User };
}
