import { combineDateAndTime } from "../utils/date";
import * as N from "expo-notifications";
import { Platform } from "react-native";
import type { Task } from "../types";
import { DeviceSettings } from "./settingsService";
export function currentAlert(expiresAt: unknown, now = Date.now()) {
  return (
    expiresAt === undefined ||
    expiresAt === null ||
    (typeof expiresAt === "number" && expiresAt > now)
  );
}
const web = new Map<string, ReturnType<typeof setTimeout>>();
N.setNotificationHandler({
  handleNotification: async (n) => ({
    shouldShowBanner: currentAlert(n.request.content.data?.expiresAt),
    shouldShowList: currentAlert(n.request.content.data?.expiresAt),
    shouldSetBadge: false,
    shouldPlaySound:
      currentAlert(n.request.content.data?.expiresAt) &&
      n.request.content.data?.audible === true,
  }),
});
let serial = Promise.resolve();
function ordered(action: () => Promise<void>) {
  const next = serial.then(action);
  serial = next.catch(() => {});
  return next;
}
async function channel(sound: boolean, vibrate: boolean) {
  const id = "taskara-private-" + Number(sound) + Number(vibrate);
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync(id, {
      name:
        "Taskara " +
        (sound ? "sound" : "quiet") +
        (vibrate ? " & vibration" : ""),
      importance: N.AndroidImportance.HIGH,
      sound: sound ? "default" : null,
      enableVibrate: vibrate,
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
    });
  return id;
}
// Refresh the visible names of channels created before the rebrand.
export async function refreshChannelNames() {
  if (Platform.OS !== "android") return;
  const channels = await N.getNotificationChannelsAsync();
  for (const { id, name } of channels ?? []) {
    const match = /^taskara-private-([01])([01])$/.exec(id);
    if (match && !name?.startsWith("Taskara ")) {
      await channel(match[1] === "1", match[2] === "1");
    }
  }
}
export async function requestNotificationPermissions() {
  if (Platform.OS === "web")
    return (
      typeof Notification !== "undefined" &&
      (await Notification.requestPermission()) === "granted"
    );
  await channel(true, true);
  const current = await N.getPermissionsAsync();
  return (
    current.granted ||
    (current.canAskAgain && (await N.requestPermissionsAsync()).granted)
  );
}
async function cancelAll() {
  web.forEach((timer) => clearTimeout(timer));
  web.clear();
  if (Platform.OS !== "web") {
    await N.cancelAllScheduledNotificationsAsync();
    await N.dismissAllNotificationsAsync();
  }
}
export const clearNotifications = () => ordered(cancelAll);
export function reminderList(
  tasks: Task[],
  prefs: DeviceSettings,
  deadline: number,
  privateAt: number | number[],
  motivate: boolean,
  now = Date.now(),
) {
  const entries: {
    id: string;
    at: number;
    body: string;
    expiresAt?: number;
  }[] = [];
  const upcoming: number[] = [];
  for (const t of tasks) {
    if (t.completed || t.reminderMinutes === -1) continue;
    const due = combineDateAndTime(t.date, t.time);
    if (!due || due <= now) continue;
    const at = t.reminderAt;
    if (!at || at >= due || at <= now) continue;
    upcoming.push(due);
    entries.push({
      id: "task-" + t.id,
      at,
      expiresAt: due,
      body: prefs.showTitles
        ? t.title + " · " + t.time
        : "A task is due at " + t.time + ".",
    });
  }
  if (deadline > now)
    entries.push({
      id: "focus",
      at: deadline,
      body: "Your timer is complete.",
    });
  const events = Array.isArray(privateAt) ? privateAt : [privateAt];
  events.forEach((at, index) => {
    if (at > now)
      entries.push({
        id: "private-" + index,
        at,
        expiresAt: at + 4 * 3600000,
        body: "You have a private reminder.",
      });
  });
  if (motivate) {
    const checkIn = now + 86400000;
    const future = upcoming.filter((due) => due > checkIn);
    if (future.length)
      entries.push({
        id: "activity",
        at: checkIn,
        expiresAt: Math.min(...future),
        body: "Take a moment to plan your day.",
      });
    const pending = upcoming.filter((due) => due > now + 7200000);
    if (pending.length >= 3)
      entries.push({
        id: "pending",
        at: now + 7200000,
        expiresAt: Math.min(...pending),
        body: "Choose one small task to finish.",
      });
  }
  const reserved = entries.filter(
    (e) => e.id === "focus" || e.id.startsWith("private-"),
  );
  return [
    ...reserved,
    ...entries
      .filter((e) => !reserved.includes(e))
      .sort((a, b) => a.at - b.at)
      .slice(0, 60 - reserved.length),
  ].sort((a, b) => a.at - b.at);
}
export function reconcile(
  enabled: boolean,
  prefs: DeviceSettings,
  entries: ReturnType<typeof reminderList>,
  denied: () => void,
) {
  return ordered(async () => {
    if (!enabled) {
      await cancelAll();
      return;
    }
    const channelId = await channel(prefs.sound, prefs.haptics);
    const granted =
      Platform.OS === "web"
        ? typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        : (await N.getPermissionsAsync()).granted;
    if (!granted) {
      await cancelAll();
      denied();
      return;
    }
    const existing =
      Platform.OS === "web" ? [] : await N.getAllScheduledNotificationsAsync();
    const desired = new Map(entries.map((e) => [e.id, e]));
    const version = (e: (typeof entries)[number]) =>
      ["Taskara", e.at, e.expiresAt, e.body, channelId].join("|");
    if (Platform.OS !== "web") {
      for (const { request: n } of await N.getPresentedNotificationsAsync()) {
        if (
          (n.identifier.startsWith("task-") ||
            n.identifier.startsWith("private-") ||
            n.identifier === "pending" ||
            n.identifier === "activity") &&
          (!desired.has(n.identifier) ||
            !currentAlert(n.content.data?.expiresAt))
        )
          await N.dismissNotificationAsync(n.identifier);
      }
    }
    for (const n of existing) {
      const match = desired.get(n.identifier);
      if (match && version(match) === n.content.data?.version)
        desired.delete(n.identifier);
      else {
        await N.cancelScheduledNotificationAsync(n.identifier);
        await N.dismissNotificationAsync(n.identifier);
      }
    }
    web.forEach((timer) => clearTimeout(timer));
    web.clear();
    for (const e of desired.values()) {
      if (!currentAlert(e.expiresAt) || e.at <= Date.now()) continue;
      if (Platform.OS === "web") {
        const send = () => {
          const ms = e.at - Date.now();
          if (ms > 0) web.set(e.id, setTimeout(send, Math.min(ms, 2147483647)));
          else if (currentAlert(e.expiresAt))
            new Notification("Taskara", { body: e.body });
        };
        send();
        continue;
      }
      await N.scheduleNotificationAsync({
        identifier: e.id,
        content: {
          title: "Taskara",
          body: e.body,
          sound: prefs.sound ? "default" : false,
          data: {
            version: version(e),
            audible: prefs.sound,
            ...(e.expiresAt ? { expiresAt: e.expiresAt } : {}),
          },
        },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DATE,
          date: new Date(e.at),
          channelId,
        },
      });
    }
  });
}
