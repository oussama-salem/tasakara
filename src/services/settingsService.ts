import { onValue, ref, update, type Unsubscribe } from "firebase/database";
import { database } from "../config/firebase";
import { UserSettings } from "../types";

const defaultUserSettings: UserSettings = {
  remindersEnabled: true,
  motivationalMode: true,
  defaultPriority: "medium",
  theme: "sunset",
};

const settingsPath = (uid: string) => `users/${uid}/settings`;

export function subscribeToUserSettings(
  uid: string,
  callback: (settings: UserSettings) => void,
): Unsubscribe {
  return onValue(ref(database, settingsPath(uid)), (snapshot) => {
    const raw = snapshot.val() as Partial<UserSettings> | null;
    callback({
      ...defaultUserSettings,
      ...(raw ?? {}),
    });
  });
}

export async function updateUserSettings(uid: string, settings: Partial<UserSettings>) {
  await update(ref(database, settingsPath(uid)), settings);
}

export { defaultUserSettings };
