import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase/config';
import { INITIAL_USERS } from '../data/seedData';
import { logAudit } from '../services/crmService';

const AuthContext = createContext(null);
const LOCAL_AUTH_KEY = 'pulsecrm_v1_current_user';
const LOCAL_USERS_KEY = 'pulsecrm_v1_users';

function getLocalUsers() {
  const raw = localStorage.getItem(LOCAL_USERS_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return INITIAL_USERS;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isFirebaseConfigured && auth && db) {
      const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        if (!fbUser) {
          setUser(null);
          setLoading(false);
          return;
        }
        try {
          const userRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const profile = { id: fbUser.uid, ...snap.data() };
            if (profile.isActive === false) {
              await signOut(auth);
              setUser(null);
            } else {
              setUser(profile);
            }
          } else {
            // Auto-create user profile on first Google Sign-In
            const newProfile = {
              fullName: fbUser.displayName || fbUser.email?.split('@')[0] || 'CRM User',
              email: fbUser.email,
              role: 'Administrator',
              isActive: true,
              photoURL: fbUser.photoURL || '',
              authProvider: fbUser.providerData?.[0]?.providerId || 'firebase',
              createdAt: new Date().toISOString(),
            };
            await setDoc(userRef, newProfile);
            setUser({ id: fbUser.uid, ...newProfile });
          }
        } catch (err) {
          console.error('Error loading user profile:', err);
          setUser({
            id: fbUser.uid,
            fullName: fbUser.displayName || fbUser.email,
            email: fbUser.email,
            role: 'Administrator',
            isActive: true,
          });
        } finally {
          setLoading(false);
        }
      });
      return () => unsubscribe();
    }

    // Local Demo Mode session restore
    const saved = localStorage.getItem(LOCAL_AUTH_KEY);
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  const registerWithEmail = async ({ fullName, email, password, role }) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim()) throw new Error('Full Name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Invalid Email Format. Please enter a valid email address.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    if (isFirebaseConfigured && auth && db) {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      const profile = {
        fullName: fullName.trim(),
        email: cleanEmail,
        role: role || 'Sales Representative',
        isActive: true,
        authProvider: 'password',
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), profile);
      const merged = { id: cred.user.uid, ...profile };
      setUser(merged);
      await logAudit(`Registered new account (${merged.role})`, 'User', merged.fullName);
      return merged;
    }

    // Local Demo registration
    const users = getLocalUsers();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('Duplicate Email Address — an account with this email already exists.');
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      fullName: fullName.trim(),
      email: cleanEmail,
      password,
      role: role || 'Sales Representative',
      isActive: true,
      authProvider: 'demo-password',
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify([newUser, ...users]));
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(newUser));
    setUser(newUser);
    await logAudit(`Registered new account (${newUser.role})`, 'User', newUser.fullName);
    return newUser;
  };

  const loginWithEmail = async ({ email, password }) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Invalid Email Format.');
    }
    if (!password) {
      throw new Error('Password is required.');
    }

    if (isFirebaseConfigured && auth && db) {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      const profile = snap.exists()
        ? { id: cred.user.uid, ...snap.data() }
        : {
            id: cred.user.uid,
            fullName: cred.user.displayName || cleanEmail,
            email: cleanEmail,
            role: 'Sales Representative',
            isActive: true,
          };
      if (profile.isActive === false) {
        await signOut(auth);
        throw new Error('Unauthorized Access — your account has been deactivated by an Administrator.');
      }
      setUser(profile);
      return profile;
    }

    // Local Demo login
    const users = getLocalUsers();
    const match = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!match) {
      throw new Error('Incorrect Credentials — no account found with this email.');
    }
    if (match.password && match.password !== password) {
      throw new Error('Incorrect Credentials — password does not match.');
    }
    if (match.isActive === false) {
      throw new Error('Unauthorized Access — account is inactive.');
    }
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(match));
    setUser(match);
    return match;
  };

  const loginWithGoogle = async (preferredRole = 'Administrator') => {
    if (isFirebaseConfigured && auth && db && googleProvider) {
      const cred = await signInWithPopup(auth, googleProvider);
      const userRef = doc(db, 'users', cred.user.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const profile = { id: cred.user.uid, ...snap.data() };
        if (profile.isActive === false) {
          await signOut(auth);
          throw new Error('Unauthorized Access — account is inactive.');
        }
        setUser(profile);
        return profile;
      }
      const newProfile = {
        fullName: cred.user.displayName || 'Google User',
        email: cred.user.email,
        role: preferredRole,
        isActive: true,
        photoURL: cred.user.photoURL || '',
        authProvider: 'google.com',
        createdAt: new Date().toISOString(),
      };
      await setDoc(userRef, newProfile);
      const merged = { id: cred.user.uid, ...newProfile };
      setUser(merged);
      await logAudit(`Signed in via Google Auth (${merged.role})`, 'User', merged.fullName);
      return merged;
    }

    // Local Demo Google Sign-In simulation (when Firebase keys aren't pasted yet)
    const users = getLocalUsers();
    const demoAdmin = users[0] || INITIAL_USERS[0];
    const logged = { ...demoAdmin, authProvider: 'demo-google' };
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(logged));
    setUser(logged);
    return logged;
  };

  const quickDemoLogin = (role) => {
    const users = getLocalUsers();
    const found = users.find((u) => u.role === role) || INITIAL_USERS.find((u) => u.role === role) || INITIAL_USERS[0];
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(found));
    setUser(found);
    return found;
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    localStorage.removeItem(LOCAL_AUTH_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isFirebaseConfigured,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        quickDemoLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
