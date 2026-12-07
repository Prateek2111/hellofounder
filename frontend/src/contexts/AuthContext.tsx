import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '@/lib/firebase';
import { apiRequest } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';

const GMAIL_TOKEN_STORAGE_KEY = 'hellofounder_gmail_token';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  gmailAccessToken: string | null;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  connectGmail: () => Promise<{ token: string | null; error: Error | null }>;
  clearGmailToken: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(GMAIL_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const saveGmailToken = (token: string | null) => {
    setGmailAccessToken(token);
    try {
      if (token) {
        sessionStorage.setItem(GMAIL_TOKEN_STORAGE_KEY, token);
      } else {
        sessionStorage.removeItem(GMAIL_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const clearGmailToken = () => saveGmailToken(null);

  const syncUserWithBackend = async () => {
    try {
      await apiRequest('/api/auth/sync', { method: 'POST' });
    } catch (err) {
      console.warn('Failed to sync user profile with backend:', err);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setIsLoading(false);

      if (firebaseUser) {
        await syncUserWithBackend();
      } else {
        saveGmailToken(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured) {
      return {
        error: new Error(
          'Firebase is not configured. Please set VITE_FIREBASE_* variables in frontend/.env.'
        ),
      };
    }

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        saveGmailToken(credential.accessToken);
        trackEvent('gmail_connected', { source: 'signin' });
      }
      if (result.user) {
        trackEvent('login', { method: 'google' });
        await syncUserWithBackend();
      }
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const connectGmail = async () => {
    if (!isFirebaseConfigured) {
      return {
        token: null,
        error: new Error('Firebase is not configured.'),
      };
    }

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken || null;
      if (token) {
        saveGmailToken(token);
        trackEvent('gmail_connected', { source: 'reauthorize' });
      }
      return { token, error: token ? null : new Error('Gmail permission was not granted.') };
    } catch (error) {
      return { token: null, error: error as Error };
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    saveGmailToken(null);
    trackEvent('logout');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        gmailAccessToken,
        signInWithGoogle,
        connectGmail,
        clearGmailToken,
        signOut,
      }}
    >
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
