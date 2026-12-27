import type {
  PomodoroSessionType as Mode,
  PomodoroSettings,
  PomodoroSession,
} from "../types";
export type Timer = {
  mode: Mode;
  phase: "idle" | "running" | "paused";
  cycles: number;
  id: string;
  startedAt: number;
  duration: number;
  remaining: number;
  deadline: number;
};
export function idle(
  settings: PomodoroSettings,
  mode: Mode = "work",
  cycles = 0,
): Timer {
  const duration =
    60000 *
    (mode === "work"
      ? settings.workMinutes
      : mode === "short-break"
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes);
  return {
    mode,
    cycles,
    phase: "idle",
    duration,
    remaining: duration,
    id: "",
    startedAt: 0,
    deadline: 0,
  };
}
export function left(t: Timer, now: number) {
  return t.phase === "running"
    ? Math.max(0, Math.min(t.remaining, t.deadline - now))
    : t.remaining;
}
export function start(t: Timer, now: number, id: string): Timer {
  if (t.phase === "running") return t;
  return {
    ...t,
    phase: "running",
    id: t.id || id,
    startedAt: t.startedAt || now,
    deadline: now + t.remaining,
  };
}
export function pause(t: Timer, now: number): Timer {
  if (t.phase !== "running" || now >= t.deadline) return t;
  return { ...t, phase: "paused", remaining: left(t, now), deadline: 0 };
}
export function advance(
  t: Timer,
  settings: PomodoroSettings,
  now: number,
  nextId: string,
) {
  if (t.phase !== "running" || now < t.deadline) return null;
  const session: PomodoroSession = {
    id: t.id,
    type: t.mode,
    durationSeconds: t.duration / 1000,
    startedAt: Math.min(t.startedAt, t.deadline - t.duration),
    completedAt: t.deadline,
  };
  const cycles = t.cycles + Number(t.mode === "work");
  const next = idle(
    settings,
    t.mode !== "work"
      ? "work"
      : cycles % settings.longBreakInterval === 0
        ? "long-break"
        : "short-break",
    cycles,
  );
  return {
    session,
    timer: settings.autoStart ? start(next, now, nextId) : next,
  };
}
