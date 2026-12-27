import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useRef,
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
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  sendEmailVerification,
} from "firebase/auth";
import { ref, get, remove, set } from "firebase/database";
import { Alert } from "react-native";
import { auth, database } from "../config/firebase";
import { initializeUserProfile } from "../services/profileService";
import { clearNotifications } from "../services/notificationService";
import { UserGender } from "../types";
import { getRandomBytes } from "expo-crypto";
import { bytesToHex } from "@noble/ciphers/utils";
import { removePrivate } from "../services/storage";

interface Account {
  uid: string;
  email: string | null;
}
interface AuthContextValue {
  user: Account | null;
  local: boolean;
  initializing: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: {
    username: string;
    email: string;
    password: string;
    gender: UserGender;
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (password: string, current: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  openLocalPlanner: () => Promise<void>;
  verify: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}
const Context = createContext<AuthContextValue | undefined>(undefined);
const key = "@taskara/auth/session";
function authError(e: unknown) {
  const code = (e as { code?: string })?.code?.replace("auth/", "");
  const reasons: Record<string, string> = {
    "invalid-credential": "Incorrect email or password.",
    "user-not-found": "Incorrect email or password.",
    "wrong-password": "Incorrect email or password.",
    "invalid-login-credentials": "Incorrect email or password.",
    "email-already-in-use": "That email is already registered. Try signing in.",
    "invalid-email": "Please check your email address.",
    "user-disabled": "This account is disabled.",
    "weak-password": "Use a stronger password.",
    "requires-recent-login": "Sign in again and retry.",
    "too-many-requests": "Too many attempts. Please wait before trying again.",
    "network-request-failed": "Check your connection and try again.",
    "operation-not-allowed": "Email sign-in is unavailable for this project.",
  };
  return Error(
    (code && reasons[code]) ||
      "Could not complete this request. Check your connection and retry.",
  );
}
async function reauth(password: string) {
  const u = auth.currentUser;
  if (!u?.email || !password) throw Error();
  await reauthenticateWithCredential(
    u,
    EmailAuthProvider.credential(u.email, password),
  );
  return u;
}
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<Account | null>(null);
  const [initializing, setInitializing] = useState(true),
    [authLoading, setLoading] = useState(false);
  const locked = useRef(false);
  const local = !!user?.uid.startsWith("device:");
  useEffect(() => {
    let current = 0;
    const stop = onAuthStateChanged(
      auth,
      async (u) => {
        const token = ++current;
        const saved = u
          ? null
          : await AsyncStorage.getItem(key).catch(() => null);
        if (token !== current) return;
        const guest =
          saved && /^device:[a-f0-9]{24}$/.test(saved)
            ? { uid: saved, email: null }
            : null;
        setUser(u ?? guest);
        setInitializing(false);
        if (!u && !guest) void clearNotifications().catch(() => {});
      },
      () => setInitializing(false),
    );
    const timeout = setTimeout(() => setInitializing(false), 12000);
    return () => {
      current++;
      clearTimeout(timeout);
      stop();
    };
  }, []);
  const run = async (fn: () => Promise<unknown>) => {
    if (locked.current) return;
    locked.current = true;
    setLoading(true);
    try {
      await fn();
    } catch (e) {
      throw authError(e);
    } finally {
      locked.current = false;
      setLoading(false);
    }
  };
  const value: AuthContextValue = {
    user,
    local,
    initializing,
    authLoading,
    signIn: (email, password) =>
      run(() => signInWithEmailAndPassword(auth, email.trim(), password)),
    signUp: ({ username, email, password, gender }) =>
      run(async () => {
        const { user: u } = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await Promise.allSettled([
          updateProfile(u, { displayName: username }),
          initializeUserProfile(u.uid, {
            username,
            email: email.trim(),
            gender,
          }),
        ]).then(([, db]) => {
          if (db.status === "rejected")
            Alert.alert(
              "Account created",
              "Your profile could not sync. Check your connection and save your name in Settings.",
            );
        });
      }),
    resetPassword: (email) =>
      run(() => sendPasswordResetEmail(auth, email.trim())),
    changePassword: (password, current) =>
      run(async () => updatePassword(await reauth(current), password)),
    verify: () =>
      run(async () => {
        if (!auth.currentUser) throw Error();
        await sendEmailVerification(auth.currentUser);
      }),
    deleteAccount: (password) =>
      run(async () => {
        const u = await reauth(password);
        const path = ref(database, "users/" + u.uid);
        const data = (await get(path)).val();
        await remove(path);
        try {
          await deleteUser(u);
        } catch (error) {
          if (auth.currentUser?.uid === u.uid && data) await set(path, data);
          throw error;
        }
        await Promise.allSettled([
          clearNotifications(),
          removePrivate("@taskara/planner/v1/" + u.uid),
        ]);
      }),
    openLocalPlanner: () =>
      run(async () => {
        if (auth.currentUser) throw Error();
        const uid = "device:" + bytesToHex(getRandomBytes(12));
        await AsyncStorage.setItem(key, uid);
        setUser({ uid, email: null });
      }),
    signOutUser: () =>
      run(async () => {
        await clearNotifications();
        await AsyncStorage.removeItem(key);
        if (local && user) {
          await removePrivate("@taskara/planner/v1/" + user.uid);
          setUser(null);
        } else await signOut(auth);
      }),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth() {
  const c = useContext(Context);
  if (!c) throw Error("Missing authentication provider");
  return c;
}
