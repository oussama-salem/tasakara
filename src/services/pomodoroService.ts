import { isSameDay, isSameWeek } from "date-fns";
import type { PomodoroSettings, PomodoroSession } from "../types";
export const defaultPomodoroSettings: PomodoroSettings = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  notificationsEnabled: true,
  autoStart: false,
};
export function focusMinutes(
  sessions: PomodoroSession[],
  now: number,
  week = false,
) {
  return Math.round(
    sessions.reduce(
      (total, s) =>
        total +
        (s.type === "work" &&
        (week
          ? isSameWeek(s.completedAt, now, { weekStartsOn: 1 })
          : isSameDay(s.completedAt, now))
          ? s.durationSeconds
          : 0),
      0,
    ) / 60,
  );
}
