import {
  onValue,
  push,
  ref,
  set,
  update,
  type Unsubscribe,
} from "firebase/database";
import { database } from "../config/firebase";
import { PomodoroSession, PomodoroSessionType, PomodoroSettings } from "../types";

const basePath = (uid: string) => `users/${uid}/pomodoro`;

export const defaultPomodoroSettings: PomodoroSettings = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  notificationsEnabled: true,
};

export function subscribeToPomodoroSettings(
  uid: string,
  callback: (settings: PomodoroSettings) => void,
): Unsubscribe {
  const settingsRef = ref(database, `${basePath(uid)}/settings`);
  return onValue(settingsRef, (snapshot) => {
    const raw = snapshot.val() as Partial<PomodoroSettings> | null;
    callback({
      ...defaultPomodoroSettings,
      ...(raw ?? {}),
    });
  });
}

export async function savePomodoroSettings(uid: string, settings: Partial<PomodoroSettings>) {
  await update(ref(database, `${basePath(uid)}/settings`), settings);
}

export function subscribeToPomodoroSessions(
  uid: string,
  callback: (sessions: PomodoroSession[]) => void,
): Unsubscribe {
  const sessionsRef = ref(database, `${basePath(uid)}/sessions`);
  return onValue(sessionsRef, (snapshot) => {
    const raw = snapshot.val() as Record<string, PomodoroSession> | null;
    if (!raw) {
      callback([]);
      return;
    }
    const sessions = Object.entries(raw)
      .map(([id, session]) => ({ ...session, id }))
      .sort((a, b) => b.completedAt - a.completedAt);
    callback(sessions);
  });
}

export async function recordPomodoroSession(
  uid: string,
  type: PomodoroSessionType,
  durationSeconds: number,
  startedAt: number,
) {
  const sessionsRef = ref(database, `${basePath(uid)}/sessions`);
  const sessionRef = push(sessionsRef);

  if (!sessionRef.key) {
    throw new Error("Unable to generate a pomodoro session id.");
  }

  await set(sessionRef, {
    id: sessionRef.key,
    type,
    durationSeconds,
    startedAt,
    completedAt: Date.now(),
  } satisfies PomodoroSession);
}
