import { useCallback, useEffect, useState } from "react";
import { PomodoroSession, PomodoroSessionType, PomodoroSettings } from "../types";
import {
  defaultPomodoroSettings,
  recordPomodoroSession,
  savePomodoroSettings,
  subscribeToPomodoroSessions,
  subscribeToPomodoroSettings,
} from "../services/pomodoroService";

export function usePomodoro(uid: string | undefined) {
  const [settings, setSettings] = useState<PomodoroSettings>(defaultPomodoroSettings);
  const [sessions, setSessions] = useState<PomodoroSession[]>([]);

  useEffect(() => {
    if (!uid) {
      setSettings(defaultPomodoroSettings);
      setSessions([]);
      return;
    }

    const unsubscribeSettings = subscribeToPomodoroSettings(uid, setSettings);
    const unsubscribeSessions = subscribeToPomodoroSessions(uid, setSessions);

    return () => {
      unsubscribeSettings();
      unsubscribeSessions();
    };
  }, [uid]);

  const updateSettings = useCallback(
    async (updates: Partial<PomodoroSettings>) => {
      if (!uid) {
        throw new Error("You must be logged in to update pomodoro settings.");
      }
      await savePomodoroSettings(uid, updates);
    },
    [uid],
  );

  const saveSession = useCallback(
    async (type: PomodoroSessionType, durationSeconds: number, startedAt: number) => {
      if (!uid) {
        throw new Error("You must be logged in to track sessions.");
      }
      await recordPomodoroSession(uid, type, durationSeconds, startedAt);
    },
    [uid],
  );

  return {
    settings,
    sessions,
    updateSettings,
    saveSession,
  };
}
