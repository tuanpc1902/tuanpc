import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react';
import {
  User,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { isFirebaseConfigured } from '~alias~/lib/firebase';
import { auth } from '~alias~/lib/firebaseAuth';
import { isAdminUser } from '~alias~/lib/services/adminService';
import { auditAuth } from '~alias~/lib/services/auditService';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setLoading(false);
      return;
    }

    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      // Stay in the loading state until we know whether this user is an admin
      setLoading(true);
      setIsAdmin(false);
      setUser(currentUser);

      const admin = currentUser ? await isAdminUser(currentUser.uid) : false;

      // Ignore the result if the user changed or signed out in the meantime
      if (!active || auth.currentUser?.uid !== currentUser?.uid) return;
      setIsAdmin(admin);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!isFirebaseConfigured()) {
      throw new Error('Firebase is not configured');
    }
    await signInWithEmailAndPassword(auth, email, password);
    await auditAuth.login(email);
  };

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured()) {
      throw new Error('Firebase is not configured');
    }
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const email = result.user.email || 'unknown';
    await auditAuth.login(email);
  };

  const logout = async () => {
    if (!isFirebaseConfigured()) {
      return;
    }
    try {
      const email = auth.currentUser?.email || 'unknown';
      // Audit log TRƯỚC khi sign out
      try {
        await auditAuth.logout(email);
      } catch (auditError) {
        // Không fail logout nếu audit logging fails
        console.warn('Audit log failed:', auditError);
      }
      // Sign out sau khi audit
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn,
      signInWithGoogle,
      logout,
      isAuthenticated: !!user,
      isAdmin,
    }),
    [user, isAdmin, loading]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}