import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { UserGender } from "../types";
import {
  initializeNotificationRuntime,
  recordUserActivity,
  syncNotificationPreference,
} from "../services/notificationService";

interface UseNotificationManagerArgs {
  gender: UserGender;
  notificationsEnabled: boolean;
  uid: string | undefined;
}

export function useNotificationManager({
  uid,
  gender,
  notificationsEnabled,
}: UseNotificationManagerArgs) {
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const previousPreference = useRef<boolean | null>(null);

  useEffect(() => {
    const cleanup = initializeNotificationRuntime();
    return cleanup;
  }, []);

  useEffect(() => {
    if (!uid) {
      previousPreference.current = null;
      return;
    }

    appState.current = AppState.currentState;
    const preferenceChanged = previousPreference.current !== notificationsEnabled;
    previousPreference.current = notificationsEnabled;

    if (preferenceChanged) {
      void syncNotificationPreference(uid, notificationsEnabled, gender).catch(() => {
        // Preference sync is best-effort and should not block the UI.
      });
    }

    if (!notificationsEnabled) {
      return;
    }

    if (!preferenceChanged) {
      void recordUserActivity(uid, gender).catch(() => {
        // Activity tracking is best-effort and should not block the UI.
      });
    }

    const subscription = AppState.addEventListener("change", (nextState) => {
      const wasInactive =
        appState.current === "background" || appState.current === "inactive";
      appState.current = nextState;

      if (!wasInactive || nextState !== "active") {
        return;
      }

      void recordUserActivity(uid, gender).catch(() => {
        // Activity tracking is best-effort and should not block the UI.
      });
    });

    return () => {
      subscription.remove();
    };
  }, [gender, notificationsEnabled, uid]);
}
