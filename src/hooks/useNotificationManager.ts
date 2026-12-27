import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { usePlanner } from "../context/PlannerContext";
import {
  clearNotifications,
  reconcile,
  reminderList,
} from "../services/notificationService";
import { useUserSettings } from "./useUserSettings";
import { usePeriodTracker } from "./usePeriodTracker";
import { cycleReminders } from "../services/periodService";
export function useNotificationManager(uid?: string) {
  const store = usePlanner(),
    { settings, device } = useUserSettings(),
    { periodData } = usePeriodTracker();
  const [tick, refresh] = useState(0);
  const [issue, setIssue] = useState("");
  const { known, data } = store.current;
  const { deadline } = store.timer;
  const alerts = store.settings.notificationsEnabled;
  const failed = store.failed;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  useEffect(
    () => () => {
      if (uid) void clearNotifications().catch(() => {});
    },
    [uid],
  );
  useEffect(() => {
    if (!uid || !known) return;
    let active = true;
    setIssue("");
    const list = reminderList(
      Object.values(data.tasks ?? {}),
      device,
      alerts ? deadline : 0,
      settings.showPeriod ? cycleReminders(periodData, device) : [],
      settings.motivationalMode,
    );
    void reconcile(settings.remindersEnabled && !failed, device, list, () => {
      if (active) setIssue("Alerts blocked by device settings.");
    }).catch(() => {
      if (active) setIssue("Alerts could not be scheduled.");
    });
    return () => {
      active = false;
    };
  }, [
    uid,
    known,
    data.tasks,
    device,
    deadline,
    alerts,
    periodData,
    settings.showPeriod,
    settings.remindersEnabled,
    settings.motivationalMode,
    tick,
    failed,
  ]);
  return issue;
}
