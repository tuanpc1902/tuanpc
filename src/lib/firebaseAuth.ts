import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { app, registerAuth } from '~alias~/lib/firebase';

// Import this file only from admin code: it pulls in firebase/auth (and its Google API loader).
export const auth = getAuth(app);

// Used only by the end-to-end tests, see firebase.ts.
if (import.meta.env.VITE_FIREBASE_EMULATOR === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

registerAuth(auth);
