import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';
import { randomCode } from '../lib/format';
import { registerForPush } from '../lib/push';

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: 'customer' | 'dealer';
  businessName?: string;
  gstin?: string;
  referredBy?: string;
}

interface AuthValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: { name?: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setProfileReady(false);
        if (!u) setProfile(null);
        setAuthReady(true);
      }),
    [],
  );

  // Live profile listener: an admin approval flips dealerStatus and the app reacts instantly.
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        setProfile(snap.exists() ? ({ ...snap.data(), uid } as UserProfile) : null);
        setProfileReady(true);
      },
      () => setProfileReady(true),
    );
  }, [uid]);

  const profileUid = profile?.uid;
  const profileRole = profile?.role;
  useEffect(() => {
    if (profileUid && profileRole && profileRole !== 'admin') registerForPush(profileUid);
  }, [profileUid, profileRole]);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
    const data: Record<string, unknown> = {
      uid: cred.user.uid,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone,
      role: input.role,
      dealerStatus: input.role === 'dealer' ? 'pending' : 'none',
      referralCode: randomCode(6),
      createdAt: serverTimestamp(),
    };
    if (input.role === 'dealer') {
      if (input.businessName) data.businessName = input.businessName.trim();
      if (input.gstin) data.gstin = input.gstin.trim().toUpperCase();
    }
    if (input.referredBy) data.referredBy = input.referredBy.trim().toUpperCase();
    await setDoc(doc(db, 'users', cred.user.uid), data);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const updateProfile = useCallback(
    async (patch: { name?: string; phone?: string }) => {
      if (!uid) return;
      await updateDoc(doc(db, 'users', uid), patch);
    },
    [uid],
  );

  const loading = !authReady || (!!user && !profileReady);
  const value = useMemo(
    () => ({ user, profile, loading, signIn, signUp, signOut, updateProfile }),
    [user, profile, loading, signIn, signUp, signOut, updateProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
