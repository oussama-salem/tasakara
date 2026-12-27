import type {
  Task,
  UserProfile,
  UserSettings,
  PomodoroSettings,
  PomodoroSession,
} from "../types";
import type { Timer } from "../utils/timer";
import type { StoredPeriod } from "./periodService";
import { deviceDefaults, DeviceSettings } from "./settingsService";

export type Records = {
  tasks?: Record<string, Task>;
  profile?: UserProfile;
  settings?: Partial<UserSettings>;
  pomodoro?: {
    settings?: Partial<PomodoroSettings>;
    sessions?: Record<string, PomodoroSession>;
  };
  period?: StoredPeriod;
};
export type Patch = Record<string, unknown>;
export type Snapshot = {
  data: Records;
  pending: Patch[];
  device: DeviceSettings;
  timer?: Timer;
  known: boolean;
};
export function emptySnapshot(local = false): Snapshot {
  return { data: {}, pending: [], device: deviceDefaults, known: local };
}
// Copy only paths being changed. Firebase interprets a null value as deletion.
export function applyPatch(data: Records, patch: Patch): Records {
  const result = { ...data };
  for (const [path, value] of Object.entries(patch)) {
    const names = path.split("/");
    if (
      names.some(
        (n) => !n || ["__proto__", "constructor", "prototype"].includes(n),
      )
    )
      throw Error("Invalid record path");
    let node: Record<string, unknown> = result;
    for (const name of names.slice(0, -1)) {
      const child = { ...(node[name] as Record<string, unknown> | undefined) };
      node[name] = child;
      node = child;
    }
    const last = names[names.length - 1];
    if (value == null) delete node[last];
    else node[last] = value;
  }
  return result;
}
export function enqueue(
  state: Snapshot,
  patch: Patch,
  local: boolean,
): Snapshot {
  return {
    ...state,
    data: applyPatch(state.data, patch),
    pending: local ? state.pending : [...state.pending, patch],
  };
}
export function mergeRemote(state: Snapshot, remote: Records): Snapshot {
  return {
    ...state,
    known: true,
    data: state.pending.reduce<Records>(applyPatch, remote),
  };
}
export function fields(path: string, patch: object): Patch {
  return Object.fromEntries(
    Object.entries(patch).map(([k, v]) => [path + "/" + k, v]),
  );
}
