import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from "firebase/auth";
import { auth } from "../config/firebase";
import { initializeUserProfile } from "../services/profileService";
import { UserGender } from "../types";

interface SignUpPayload {
  username: string;
  email: string;
  password: string;
  gender: UserGender;
}

interface AuthContextValue {
  user: User | null;
  initializing: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (nextPassword: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const AUTH_SESSION_KEY = "@taskara/auth/session";

interface SessionSnapshot {
  lastSeenAt: number;
  uid: string;
}

async function persistSessionSnapshot(nextUser: User | null) {
  if (!nextUser) {
    await AsyncStorage.removeItem(AUTH_SESSION_KEY);
    return;
  }

  const snapshot: SessionSnapshot = {
    uid: nextUser.uid,
    lastSeenAt: Date.now(),
  };

  await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(snapshot));
}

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
  if (message.includes("user-not-found")) {
    return new Error("No account exists for that email.");
  }
  if (message.includes("weak-password")) {
    return new Error("Password is too weak. Use upper/lowercase letters and a number.");
  }
  if (message.includes("requires-recent-login")) {
    return new Error("For security, please sign out and sign back in before changing your password.");
  }
  if (message.includes("too-many-requests")) {
    return new Error("Too many attempts. Please wait a moment and try again.");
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
      void persistSessionSnapshot(nextUser).catch(() => {
        // Session metadata is non-critical and should not block authentication.
      });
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
      signUp: async ({ username, email, password, gender }) => {
        setAuthLoading(true);
        try {
          const credential = await createUserWithEmailAndPassword(auth, email, password);
          await updateProfile(credential.user, { displayName: username }).catch(() => {
            // Profile metadata is also stored in the database, so this can fail safely.
          });
          await initializeUserProfile(credential.user.uid, {
            username,
            email,
            gender,
          });
        } catch (error) {
          throw mapAuthError(error);
        } finally {
          setAuthLoading(false);
        }
      },
      resetPassword: async (email) => {
        setAuthLoading(true);
        try {
          await sendPasswordResetEmail(auth, email);
        } catch (error) {
          throw mapAuthError(error);
        } finally {
          setAuthLoading(false);
        }
      },
      changePassword: async (nextPassword) => {
        setAuthLoading(true);
        try {
          const currentUser = auth.currentUser;
          if (!currentUser) {
            throw new Error("You must be logged in to change your password.");
          }
          await updatePassword(currentUser, nextPassword);
        } catch (error) {
          throw mapAuthError(error);
        } finally {
          setAuthLoading(false);
        }
      },
      signOutUser: async () => {
        try {
          await signOut(auth);
        } finally {
          await AsyncStorage.removeItem(AUTH_SESSION_KEY).catch(() => {
            // Best-effort cleanup of local session metadata on sign out.
          });
        }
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
