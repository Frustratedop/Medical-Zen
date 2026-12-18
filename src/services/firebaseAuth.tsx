import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutGoogle } from '../firebase.ts';

interface FirebaseAuthContextType {
  firebaseUser: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  signIn: () => Promise<User | null>;
  signInWithCustomId: (emailOrId: string) => Promise<User | null>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextType | null>(null);

export function normalizeLoginIdToEmail(emailOrId: string): string {
  const trimmed = emailOrId.trim().toLowerCase();
  if (!trimmed) {
    throw new Error('Please enter your Google email address or ID.');
  }
  if (trimmed.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new Error('Please enter a valid email address.');
    }
    return trimmed;
  }
  const cleanedHandle = trimmed.replace(/\s+/g, '');
  if (!/^[a-z0-9._+-]+$/.test(cleanedHandle)) {
    throw new Error('Enter a valid Google username or full email address.');
  }
  return `${cleanedHandle}@gmail.com`;
}

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const signIn = async (): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      return cred.user;
    } catch (err: any) {
      const msg = err?.message || 'Google sign-in failed. Please allow popups and try again.';
      setAuthError(msg);
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const signInWithCustomId = async (emailOrId: string): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const emailHint = normalizeLoginIdToEmail(emailOrId);
      const cred = await signInWithGoogle(emailHint);
      return cred.user;
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-in with Google ID failed. Please allow popups and try again.');
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutGoogle();
      setFirebaseUser(null);
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-out failed');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        authBusy,
        authError,
        signIn,
        signInWithCustomId,
        signOut,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used within FirebaseAuthProvider');
  }
  return ctx;
}
