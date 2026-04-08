import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import { auth } from "../config/firebase";

interface AuthContextValue {
  user: User | null;
  initializing: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapAuthError(error: unknown): Error {
  if (!(error instanceof Error)) {
    return new Error("Authentication failed.");
  }

  const message = error.message.toLowerCase();
  if (message.includes("invalid-credential") || message.includes("wrong-password")) {
    return new Error("Incorrect email or password.");
  }
  if (message.includes("email-already-in-use")) {
    return new Error("That email is already registered.");
  }
  if (message.includes("invalid-email")) {
    return new Error("Email format is invalid.");
  }
  if (message.includes("network-request-failed")) {
    return new Error("Network error. Please check your connection.");
  }

  return error;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setInitializing(false);
    });

    return unsubscribe;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      initializing,
      authLoading,
      signIn: async (email, password) => {
        setAuthLoading(true);
        try {
          await signInWithEmailAndPassword(auth, email, password);
        } catch (error) {
          throw mapAuthError(error);
        } finally {
          setAuthLoading(false);
        }
      },
      signUp: async (email, password) => {
        setAuthLoading(true);
        try {
          await createUserWithEmailAndPassword(auth, email, password);
        } catch (error) {
          throw mapAuthError(error);
        } finally {
          setAuthLoading(false);
        }
      },
      signOutUser: async () => {
        await signOut(auth);
      },
    }),
    [authLoading, initializing, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
