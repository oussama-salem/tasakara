import { useCallback, useEffect, useState } from "react";
import { UserProfile } from "../types";
import {
  defaultUserProfile,
  subscribeToUserProfile,
  updateProfileUsername,
} from "../services/profileService";

function fallbackUsername(email: string | undefined): string {
  if (!email) {
    return "";
  }
  const [name] = email.split("@");
  return name ?? "";
}

export function useUserProfile(uid: string | undefined, fallbackEmail?: string | null) {
  const [profile, setProfile] = useState<UserProfile>({
    ...defaultUserProfile,
    email: fallbackEmail ?? "",
    username: fallbackUsername(fallbackEmail ?? undefined),
  });

  useEffect(() => {
    if (!uid) {
      setProfile({
        ...defaultUserProfile,
        email: fallbackEmail ?? "",
        username: fallbackUsername(fallbackEmail ?? undefined),
      });
      return;
    }

    const unsubscribe = subscribeToUserProfile(uid, (nextProfile) => {
      setProfile({
        ...nextProfile,
        email: nextProfile.email || fallbackEmail || "",
        username: nextProfile.username || fallbackUsername(fallbackEmail ?? undefined),
      });
    });

    return () => unsubscribe();
  }, [fallbackEmail, uid]);

  const updateUsername = useCallback(
    async (username: string) => {
      if (!uid) {
        throw new Error("You must be logged in to update username.");
      }
      await updateProfileUsername(uid, username.trim(), {
        email: profile.email || fallbackEmail || "",
        gender: profile.gender,
      });
    },
    [fallbackEmail, profile.email, profile.gender, uid],
  );

  return {
    profile,
    updateUsername,
  };
}
