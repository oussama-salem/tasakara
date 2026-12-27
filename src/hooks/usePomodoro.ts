import { useMemo } from "react";
import { usePlanner } from "../context/PlannerContext";
import { PomodoroSettings } from "../types";
import { fields } from "../services/planner";
export function usePomodoro(_uid?: string) {
  const store = usePlanner(),
    raw = store.current.data.pomodoro?.sessions;
  const sessions = useMemo(
    () =>
      Object.values(raw ?? {}).sort((a, b) => b.completedAt - a.completedAt),
    [raw],
  );
  return {
    settings: store.settings,
    sessions,
    updateSettings: (p: Partial<PomodoroSettings>) =>
      store.patch(fields("pomodoro/settings", p)),
  };
}
