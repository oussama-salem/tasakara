import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp, getApps } from "firebase/app";
import {
  Auth,
  browserLocalPersistence,
  getAuth,
  initializeAuth,
  setPersistence,
} from "firebase/auth";
import { getDatabase } from "firebase/database";
import { Platform } from "react-native";

// Source of truth: ./firebase auth.txt (provided in the project).
export const firebaseConfig = {
  apiKey: "AIzaSyBV6CeJlg0rt56sOuYWl4O3EeBx-qbREjE",
  authDomain: "taskara-ac750.firebaseapp.com",
  databaseURL: "https://taskara-ac750-default-rtdb.firebaseio.com",
  projectId: "taskara-ac750",
  storageBucket: "taskara-ac750.firebasestorage.app",
  messagingSenderId: "177796675376",
  appId: "1:177796675376:web:cfc8b3da2246b53958baf5",
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

let auth: Auth;

interface ReactNativePersistenceAdapter {
  type: "LOCAL";
  _isAvailable: () => Promise<boolean>;
  _set: (key: string, value: unknown) => Promise<void>;
  _get: <T>(key: string) => Promise<T | null>;
  _remove: (key: string) => Promise<void>;
  _addListener: (key: string, listener: (value?: unknown) => void) => void;
  _removeListener: (key: string, listener: (value?: unknown) => void) => void;
}

function createReactNativePersistence(): ReactNativePersistenceAdapter {
  return {
    type: "LOCAL",
    async _isAvailable() {
      try {
        const probeKey = "@taskara/auth/persistence-check";
        await AsyncStorage.setItem(probeKey, "1");
        await AsyncStorage.removeItem(probeKey);
        return true;
      } catch {
        return false;
      }
    },
    async _set(key: string, value: unknown) {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    },
    async _get<T>(key: string) {
      const stored = await AsyncStorage.getItem(key);
      if (!stored) {
        return null;
      }
      try {
        return JSON.parse(stored) as T;
      } catch {
        return stored as T;
      }
    },
    async _remove(key: string) {
      await AsyncStorage.removeItem(key);
    },
    _addListener(_key: string, _listener: (value?: unknown) => void) {
      // AsyncStorage has no native key listener API.
    },
    _removeListener(_key: string, _listener: (value?: unknown) => void) {
      // AsyncStorage has no native key listener API.
    },
  };
}

function isAlreadyInitializedError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.toLowerCase().includes("already-initialized");
}

if (Platform.OS === "web") {
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Persistence can fail in locked-down browsers; Firebase still works in-memory.
  });
} else {
  try {
    auth = initializeAuth(app, {
      persistence: createReactNativePersistence() as never,
    });
  } catch (error) {
    if (!isAlreadyInitializedError(error)) {
      throw error;
    }
    // Reuse the existing instance when auth was initialized elsewhere.
    auth = getAuth(app);
  }
}

const database = getDatabase(app);

export { app, auth, database };
