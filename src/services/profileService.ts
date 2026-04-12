import { get, onValue, ref, set, update, type Unsubscribe } from "firebase/database";
import { database } from "../config/firebase";
import { ThemeKey, UserProfile } from "../types";
import { defaultUserSettings } from "./settingsService";

const profilePath = (uid: string) => `users/${uid}/profile`;
const settingsPath = (uid: string) => `users/${uid}/settings`;

export const defaultUserProfile: UserProfile = {
  username: "",
  email: "",
  gender: "male",
};

export function subscribeToUserProfile(
  uid: string,
  callback: (profile: UserProfile) => void,
): Unsubscribe {
  return onValue(ref(database, profilePath(uid)), (snapshot) => {
    const raw = snapshot.val() as Partial<UserProfile> | null;
    callback({
      ...defaultUserProfile,
      ...(raw ?? {}),
    });
  });
}

export async function initializeUserProfile(
  uid: string,
  profile: UserProfile,
  theme: ThemeKey = defaultUserSettings.theme,
) {
  await Promise.all([
    set(ref(database, profilePath(uid)), profile),
    set(ref(database, settingsPath(uid)), {
      ...defaultUserSettings,
      theme,
    }),
  ]);
}

export async function updateProfileUsername(
  uid: string,
  username: string,
  fallback?: Partial<UserProfile>,
) {
  const profileRef = ref(database, profilePath(uid));
  const snapshot = await get(profileRef);

  const current = snapshot.val() as Partial<UserProfile> | null;
  const isEmailValid = typeof current?.email === "string" && current.email.includes("@");
  const isGenderValid = current?.gender === "male" || current?.gender === "female";

  if (!snapshot.exists() || !isEmailValid || !isGenderValid) {
    const nextEmail = fallback?.email ?? current?.email ?? "";
    if (!nextEmail.includes("@")) {
      throw new Error("A valid email is required to initialize your profile.");
    }

    await set(profileRef, {
      username,
      email: nextEmail,
      gender: fallback?.gender ?? current?.gender ?? "male",
    } satisfies UserProfile);
    return;
  }

  await update(profileRef, { username });
}
