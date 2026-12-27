// Metro selects this module only for a separate QA application ID.
import { nativeAuthStorage } from "../services/storage";
import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import { getDatabase, connectDatabaseEmulator } from "firebase/database";
export const app = initializeApp({
  projectId: "demo-tasakara",
  apiKey: "demo-only",
  databaseURL: "https://demo-tasakara-default-rtdb.firebaseio.com",
});
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(nativeAuthStorage),
});
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
export const database = getDatabase(app);
connectDatabaseEmulator(database, "127.0.0.1", 9000);
