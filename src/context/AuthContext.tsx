import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  updateProfile,
  doc,
  getDoc,
  onSnapshot,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
  writeBatch,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { BrandKit, UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  activeBrand: BrandKit | null;
  authReady: boolean;
  loadingProfile: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshBrand: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeBrand, setActiveBrand] = useState<BrandKit | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const ensureUserDocument = useCallback(async (user: FirebaseUser) => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const displayName = (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 120);
        const batch = writeBatch(db);
        batch.set(userRef, {
          uid: user.uid,
          email: (user.email || '').slice(0, 200),
          displayName,
          photoURL: (user.photoURL || '').slice(0, 500),
          businessName: '',
          plan: 'free',
          credits: 25,
          designsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const txId = `signup_${user.uid}`;
        const txRef = doc(db, 'creditTransactions', txId);
        batch.set(txRef, {
          id: txId,
          ownerId: user.uid,
          type: 'signup_bonus',
          delta: 25,
          balanceAfter: 25,
          description: 'Starter workspace allocation (25 AI credits)',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  const refreshBrand = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setActiveBrand(null);
      return;
    }
    try {
      const q = query(collection(db, 'brands'), where('ownerId', '==', uid), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        setActiveBrand(snap.docs[0].data() as BrandKit);
      } else {
        setActiveBrand(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'brands');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setActiveBrand(null);
        setAuthReady(true);
        setLoadingProfile(false);
        return;
      }

      if (!user.emailVerified) {
        setUserProfile(null);
        setAuthReady(true);
        setLoadingProfile(false);
        return;
      }

      setLoadingProfile(true);
      try {
        await ensureUserDocument(user);
        await refreshBrand();
      } catch (err) {
        console.error(err);
      } finally {
        setAuthReady(true);
        setLoadingProfile(false);
      }
    });
    return unsubscribe;
  }, [ensureUserDocument, refreshBrand]);

  // Live subscription to user profile (for instant credit updates)
  const uid = firebaseUser?.uid;
  const emailVerified = firebaseUser?.emailVerified;
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return unsub;
  }, [authReady, uid, emailVerified]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return false;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
        setAuthError('Please verify your email address using the link we sent to your inbox before accessing the studio.');
        return false;
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid email or password.';
      if (msg.includes('operation-not-allowed')) {
        setAuthError('Email/password sign-in is not enabled on this Firebase project. Please use Google Sign-In.');
      } else {
        setAuthError(msg);
      }
      return false;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
        setAuthError('Account created. Check your inbox to verify your email, or sign in instantly with Google.');
        return false;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Registration failed.';
        if (msg.includes('operation-not-allowed')) {
          setAuthError('Email/password registration is not enabled on this Firebase project. Please use Continue with Google.');
        } else {
          setAuthError(msg);
        }
        return false;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    setActiveBrand(null);
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        activeBrand,
        authReady,
        loadingProfile,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        logout,
        refreshBrand,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
