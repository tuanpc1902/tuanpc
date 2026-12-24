import { doc, getDoc } from 'firebase/firestore';
import { db, getCurrentUser } from '~alias~/lib/firebase';

// A user is an admin when /admins/{uid} exists. firestore.rules enforces the same
// check on the server; this one only decides what the UI shows and attempts.
const ADMINS_COLLECTION = 'admins';

const adminChecks = new Map<string, Promise<boolean>>();

export const isAdminUser = (uid: string): Promise<boolean> => {
  const cached = adminChecks.get(uid);
  if (cached) return cached;

  const check = getDoc(doc(db, ADMINS_COLLECTION, uid))
    .then((snapshot) => snapshot.exists())
    .catch((error) => {
      console.error('Error checking admin access:', error);
      adminChecks.delete(uid); // Allow a retry after a transient failure
      return false;
    });

  adminChecks.set(uid, check);
  return check;
};

export const isCurrentUserAdmin = async (): Promise<boolean> => {
  const user = getCurrentUser();
  return !!user && isAdminUser(user.uid);
};
