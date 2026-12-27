import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
} from "date-fns";
import type { Task } from "../types";
import { combineDateAndTime } from "../utils/date";
import { makeTask, taskPatch } from "./tasksService";

export const templates = [
  {
    name: "Squat & push",
    exercises: [
      "Chair squat",
      "Incline push-up",
      "Light band row",
      "Glute bridge",
      "Dead bug",
    ],
  },
  {
    name: "Hinge & pull",
    exercises: [
      "Hip hinge without weights",
      "Seated cable row",
      "Wall push-up",
      "Low step-up",
      "Bird dog",
    ],
  },
  {
    name: "Balance & core",
    exercises: [
      "Supported split squat",
      "Light chest press",
      "Lat pulldown",
      "Glute bridge",
      "Standing knee raise",
    ],
  },
] as const;
export const schedules = ["Mon · Wed · Fri", "Tue · Thu · Sat"] as const;
export const levels = ["1 set", "2 sets"] as const;
export type GymOptions = {
  schedule: (typeof schedules)[number];
  level: (typeof levels)[number];
  time: string;
  alerts: boolean;
};
export function gymWeek(options: GymOptions, now: number) {
  const monday = startOfWeek(new Date(now), { weekStartsOn: 1 });
  let first = addDays(monday, options.schedule === schedules[0] ? 0 : 1);
  const start = combineDateAndTime(format(first, "yyyy-MM-dd"), options.time);
  if (!start) throw Error("Choose a valid workout time.");
  if (start <= now) first = addDays(first, 7);
  return templates.map(({ name, exercises }, index) => {
    const date = format(addDays(first, 2 * index), "yyyy-MM-dd");
    const id = "gym-" + date;
    return makeTask(
      {
        title: "Gym · " + name,
        description:
          "Use light resistance and controlled movements. Rest between sets. Stop if you feel pain. Under 18? Train with qualified adult supervision.",
        category: "Gym",
        date,
        time: options.time,
        priority: "medium",
        repeat: "none",
        reminderMinutes: options.alerts ? 30 : -1,
        checklist: [
          "Warm up · 5–10 min walk",
          ...exercises.map((x) => x + " · " + options.level + " of 8–12 reps"),
          "Cool down · easy walk & gentle stretch",
        ].map((label) => ({ label, done: false })),
      },
      id,
      now,
    );
  });
}
export function gymPatch(
  week: Task[],
  existing: Record<string, Task> = {},
  now = Date.now(),
) {
  const entries = Object.values(existing).filter(
    (t) => t.id.startsWith("gym-") || t.category === "Gym",
  );
  const patch: Record<string, unknown> = {};
  for (const t of week) {
    if ((combineDateAndTime(t.date, t.time) ?? 0) <= now)
      throw Error("That time has passed. Reopen the plan to refresh dates.");
    if (
      existing[t.id] ||
      entries.some(
        (e) =>
          Math.abs(
            differenceInCalendarDays(parseISO(e.date), parseISO(t.date)),
          ) < 2,
      )
    )
      throw Error(
        "There’s a workout on or next to a planned day. Keep a rest day between workouts. Review Gym in Tasks.",
      );
    Object.assign(patch, taskPatch(t.id, t));
  }
  return patch;
}
