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

if (Platform.OS === "web") {
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Persistence can fail in locked-down browsers; Firebase still works in-memory.
  });
} else {
  const reactNativePersistence = {
    type: "LOCAL" as const,
    async _isAvailable() {
      return true;
    },
    async _set(key: string, value: unknown) {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    },
    async _get<T>(key: string) {
      const stored = await AsyncStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : null;
    },
    async _remove(key: string) {
      await AsyncStorage.removeItem(key);
    },
    _addListener() {
      // AsyncStorage has no native key listener API.
    },
    _removeListener() {
      // AsyncStorage has no native key listener API.
    },
  };

  try {
    auth = initializeAuth(app, {
      persistence: reactNativePersistence as never,
    });
  } catch {
    auth = getAuth(app);
  }
}

const database = getDatabase(app);

export { app, auth, database };
