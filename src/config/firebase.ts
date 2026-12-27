import { nativeAuthStorage } from "../services/storage";
import { initializeApp, getApps } from "firebase/app";
import {
  getReactNativePersistence,
  browserLocalPersistence,
  initializeAuth,
} from "firebase/auth";
import { getDatabase } from "firebase/database";
import { Platform } from "react-native";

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

export const auth = initializeAuth(app, {
  persistence:
    Platform.OS === "web"
      ? browserLocalPersistence
      : getReactNativePersistence(nativeAuthStorage),
});
export const database = getDatabase(app);
export { app };
