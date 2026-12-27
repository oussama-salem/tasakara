import { ref, update } from "firebase/database";
import { database } from "../config/firebase";
import { UserProfile } from "../types";
import { defaultUserSettings } from "./settingsService";

export async function initializeUserProfile(uid: string, profile: UserProfile) {
  await update(ref(database, "users/" + uid), {
    profile,
    settings: defaultUserSettings,
  });
}
