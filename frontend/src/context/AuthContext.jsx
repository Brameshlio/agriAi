// Firebase Auth + User Context
// ==============================
// Provides authentication state to the entire app.
// Wraps Firebase onAuthStateChanged so any component can
// read `currentUser` without prop-drilling.

import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../services/firebase';

// Create context
const AuthContext = createContext(null);

// ── Provider ─────────────────────────────────────────────────
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading]         = useState(true);
  const [isMockAuth, setIsMockAuth]   = useState(false);

  // Sign up a new user and create their Firestore profile
  const signup = async (email, password, displayName) => {
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      // Set display name on the Auth account
      await updateProfile(credential.user, { displayName });
      // Create Firestore user document
      await setDoc(doc(db, 'users', credential.user.uid), {
        uid:         credential.user.uid,
        displayName,
        email,
        photoURL:    '',
        bio:         '',
        location:    '',
        postCount:   0,
        followers:   [],
        following:   [],
        createdAt:   serverTimestamp(),
      });
      return credential;
    } catch (error) {
      const errStr = (error.code + ' ' + error.message).toLowerCase();
      if (errStr.includes('api-key') || errStr.includes('api key')) {
        console.warn("Firebase not configured properly. Using mock auth.");
        const mockUser = { uid: 'mock-123', email, displayName };
        setCurrentUser(mockUser);
        setUserProfile({ ...mockUser, bio: 'Mock profile due to missing Firebase config', location: 'Demo Mode' });
        setIsMockAuth(true);
        return { user: mockUser };
      }
      throw error;
    }
  };

  // Log in existing user
  const login = async (email, password) => {
    try {
      return await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      const errStr = (error.code + ' ' + error.message).toLowerCase();
      if (errStr.includes('api-key') || errStr.includes('api key')) {
        console.warn("Firebase not configured properly. Using mock auth.");
        const mockUser = { uid: 'mock-123', email, displayName: 'Demo Farmer' };
        setCurrentUser(mockUser);
        setUserProfile({ ...mockUser, bio: 'Mock profile due to missing Firebase config', location: 'Demo Mode' });
        setIsMockAuth(true);
        return { user: mockUser };
      }
      throw error;
    }
  };

  // Log out
  const logout = () => {
    if (isMockAuth) {
      setCurrentUser(null);
      setUserProfile(null);
      setIsMockAuth(false);
      return Promise.resolve();
    }
    return signOut(auth);
  };

  // Fetch Firestore profile document
  const fetchProfile = async (uid) => {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) setUserProfile(snap.data());
  };

  // Subscribe to auth state
  useEffect(() => {
    try {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (!isMockAuth) {
          setCurrentUser(user);
          if (user) fetchProfile(user.uid);
          else setUserProfile(null);
        }
        setLoading(false);
      }, (error) => {
        console.warn("Auth listener error:", error.message);
        setLoading(false);
      });
      return unsubscribe;
    } catch (error) {
      console.warn("Firebase init error:", error.message);
      setLoading(false);
    }
  }, [isMockAuth]);

  const value = { currentUser, userProfile, signup, login, logout, loading };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
