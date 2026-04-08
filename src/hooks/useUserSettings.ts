import { useCallback, useEffect, useState } from "react";
import { defaultUserSettings, subscribeToUserSettings, updateUserSettings } from "../services/settingsService";
import { UserSettings } from "../types";

export function useUserSettings(uid: string | undefined) {
  const [settings, setSettings] = useState<UserSettings>(defaultUserSettings);

  useEffect(() => {
    if (!uid) {
      setSettings(defaultUserSettings);
      return;
    }
    const unsubscribe = subscribeToUserSettings(uid, setSettings);
    return () => unsubscribe();
  }, [uid]);

  const update = useCallback(
    async (updates: Partial<UserSettings>) => {
      if (!uid) {
        throw new Error("You must be logged in to update settings.");
      }
      await updateUserSettings(uid, updates);
    },
    [uid],
  );

  return { settings, update };
}
