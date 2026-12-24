import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import type { Auth, User } from 'firebase/auth';

// Firebase configuration
// These should be set as environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

// Initialize Firebase. getAuth throws on an empty API key, which would break pages that never use
// Firebase when it is not configured, so give it a placeholder. isFirebaseConfigured() still looks
// at the real value.
export const app = initializeApp({ ...firebaseConfig, apiKey: firebaseConfig.apiKey || 'not-configured' });

// Initialize Firestore
export const db = getFirestore(app);

// Used only by the end-to-end tests: build with VITE_FIREBASE_EMULATOR=true to talk to the local
// Firebase emulators (Auth 9099, Firestore 8080) instead of production. The Auth half is in
// firebaseAuth.ts.
if (import.meta.env.VITE_FIREBASE_EMULATOR === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Check if Firebase is properly configured
export const isFirebaseConfigured = () => {
  return !!(
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.authDomain
  );
};

// Firebase Auth lives in firebaseAuth.ts so that pages which never sign anyone in (the homepage)
// do not download it. Importing that file registers the Auth instance here.
let authInstance: Auth | null = null;
export const registerAuth = (instance: Auth) => {
  authInstance = instance;
};

/** The signed-in user, or null. Always null until the admin code has loaded Auth. */
export const getCurrentUser = (): User | null => authInstance?.currentUser ?? null;

export default app;