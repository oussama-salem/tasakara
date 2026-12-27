// Selected by Metro only for local integration tests.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectDatabaseEmulator, getDatabase } from "firebase/database";
export const app = initializeApp({
  projectId: "demo-tasakara",
  apiKey: "demo-only",
  databaseURL: "https://demo-tasakara-default-rtdb.firebaseio.com",
});
export const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
export const database = getDatabase(app);
connectDatabaseEmulator(database, "127.0.0.1", 9000);
