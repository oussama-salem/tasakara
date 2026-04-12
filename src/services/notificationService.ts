import * as Notifications from "expo-notifications";
import { get, ref, update } from "firebase/database";
import { Platform } from "react-native";
import { database } from "../config/firebase";
import { Task, UserGender, UserSettings } from "../types";
import { combineDateAndTime } from "../utils/date";
import { pickDifferentRandomIndex, resolveTaskReminderTimestamp } from "../utils/notification";

const NOTIFICATION_CHANNEL_ID = "taskara-main";
const INACTIVITY_DELAY_MS = 24 * 60 * 60 * 1000;
const PENDING_TASK_THRESHOLD = 3;
const PENDING_TASK_NOTIFICATION_DELAY_MS = 2 * 60 * 60 * 1000;
const PENDING_TASK_NOTIFICATION_COOLDOWN_MS = 12 * 60 * 60 * 1000;
const COMPLETION_NOTIFICATION_COOLDOWN_MS = 2 * 60 * 60 * 1000;
const WEB_NOTIFICATION_PREFIX = "web-";

const femaleInactivityMessages = [
  "Hey cutie 💖 we missed you today!",
  "Don't forget your goals today 🌸",
  "A little progress today is better than nothing ✨",
  "Your future self will thank you 💕",
  "Come back, we have things to achieve 💫",
] as const;

const maleInactivityMessages = [
  "You didn't show up today 💪 fix that.",
  "No progress today? Let's change that.",
  "Discipline > excuses 🔥",
  "Get back on track NOW.",
  "You're better than this. Move.",
] as const;

type WebTimeoutHandle = ReturnType<typeof setTimeout>;

interface ActivityState {
  inactivityNotificationId: string | null;
  inactivityScheduledAt: number | null;
  lastActive: number | null;
  lastCompletionNotificationAt: number | null;
  lastInactivityMessageIndex: number | null;
  lastPendingTasksNotificationAt: number | null;
  pendingTasksNotificationId: string | null;
  pendingTasksScheduledAt: number | null;
}

interface StoredTask extends Task {
  reminderNotificationId?: string | null;
}

const webNotificationTimers = new Map<string, WebTimeoutHandle>();

let runtimeInitialized = false;
let runtimeCleanup: (() => void) | null = null;
let androidChannelInitialized = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowList: true,
  }),
});

const settingsPath = (uid: string) => `users/${uid}/settings`;
const profilePath = (uid: string) => `users/${uid}/profile`;
const tasksPath = (uid: string) => `users/${uid}/tasks`;
const taskPath = (uid: string, taskId: string) => `${tasksPath(uid)}/${taskId}`;
const activityPath = (uid: string) => `users/${uid}/activity`;

function getInactivityMessages(gender: UserGender) {
  return gender === "female" ? femaleInactivityMessages : maleInactivityMessages;
}

function isWebNotificationId(notificationId: string) {
  return notificationId.startsWith(WEB_NOTIFICATION_PREFIX);
}

function safeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseActivityState(raw: unknown): ActivityState {
  const data = (raw ?? {}) as Partial<ActivityState>;
  return {
    inactivityNotificationId:
      typeof data.inactivityNotificationId === "string" ? data.inactivityNotificationId : null,
    inactivityScheduledAt: safeNumber(data.inactivityScheduledAt),
    lastActive: safeNumber(data.lastActive),
    lastCompletionNotificationAt: safeNumber(data.lastCompletionNotificationAt),
    lastInactivityMessageIndex: safeNumber(data.lastInactivityMessageIndex),
    lastPendingTasksNotificationAt: safeNumber(data.lastPendingTasksNotificationAt),
    pendingTasksNotificationId:
      typeof data.pendingTasksNotificationId === "string" ? data.pendingTasksNotificationId : null,
    pendingTasksScheduledAt: safeNumber(data.pendingTasksScheduledAt),
  };
}

async function ensureAndroidChannel() {
  if (Platform.OS !== "android" || androidChannelInitialized) {
    return;
  }

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
    name: "Taskara Alerts",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 200, 250],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: "default",
  });

  androidChannelInitialized = true;
}

function clearWebNotification(notificationId: string) {
  const timeout = webNotificationTimers.get(notificationId);
  if (!timeout) {
    return;
  }

  clearTimeout(timeout);
  webNotificationTimers.delete(notificationId);
}

function clearAllWebNotifications() {
  webNotificationTimers.forEach((timeout) => clearTimeout(timeout));
  webNotificationTimers.clear();
}

async function scheduleNotification(params: {
  body: string;
  data: Record<string, unknown>;
  title: string;
  triggerAt: number | null;
}): Promise<string | null> {
  if (Platform.OS === "web") {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") {
      return null;
    }

    const triggerAt = params.triggerAt ?? Date.now();
    const delay = Math.max(triggerAt - Date.now(), 0);
    const notificationId = `${WEB_NOTIFICATION_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const timeout = setTimeout(() => {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(params.title, {
          body: params.body,
          data: params.data,
          tag: notificationId,
        });
      }
      webNotificationTimers.delete(notificationId);
    }, delay);

    webNotificationTimers.set(notificationId, timeout);
    return notificationId;
  }

  await ensureAndroidChannel();

  const trigger: Notifications.NotificationTriggerInput =
    params.triggerAt === null
      ? Platform.OS === "android"
        ? { channelId: NOTIFICATION_CHANNEL_ID }
        : null
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(params.triggerAt),
          channelId: Platform.OS === "android" ? NOTIFICATION_CHANNEL_ID : undefined,
        };

  return Notifications.scheduleNotificationAsync({
    content: {
      title: params.title,
      body: params.body,
      sound: "default",
      data: params.data,
    },
    trigger,
  });
}

async function readUserSettings(uid: string): Promise<UserSettings> {
  const snapshot = await get(ref(database, settingsPath(uid)));
  const raw = (snapshot.val() ?? {}) as Partial<UserSettings>;
  return {
    remindersEnabled: raw.remindersEnabled ?? true,
    motivationalMode: raw.motivationalMode ?? true,
    defaultPriority: raw.defaultPriority ?? "medium",
    theme: raw.theme ?? "sunset",
  };
}

async function readUserGender(uid: string): Promise<UserGender> {
  const snapshot = await get(ref(database, profilePath(uid)));
  const raw = snapshot.val() as Partial<{ gender: UserGender }> | null;
  return raw?.gender === "female" ? "female" : "male";
}

async function readActivity(uid: string): Promise<ActivityState> {
  const snapshot = await get(ref(database, activityPath(uid)));
  return parseActivityState(snapshot.val());
}

async function updateActivity(uid: string, payload: Partial<ActivityState>) {
  await update(ref(database, activityPath(uid)), payload);
}

async function clearNotificationById(notificationId: string | null | undefined) {
  if (!notificationId) {
    return;
  }

  if (isWebNotificationId(notificationId)) {
    clearWebNotification(notificationId);
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // IDs can become stale across reinstalls or device migrations.
  }
}

async function clearInactivityNotification(uid: string, state?: ActivityState) {
  const activity = state ?? (await readActivity(uid));
  await clearNotificationById(activity.inactivityNotificationId);
  await updateActivity(uid, {
    inactivityNotificationId: null,
    inactivityScheduledAt: null,
  });
}

async function clearPendingTasksNotification(uid: string, state?: ActivityState) {
  const activity = state ?? (await readActivity(uid));
  await clearNotificationById(activity.pendingTasksNotificationId);
  await updateActivity(uid, {
    pendingTasksNotificationId: null,
    pendingTasksScheduledAt: null,
  });
}

async function scheduleTaskReminderInternal(uid: string, task: Task): Promise<string | null> {
  if (!task.reminderAt || task.reminderAt <= Date.now()) {
    return null;
  }

  return scheduleNotification({
    title: "Your task is due soon ⏳",
    body: `${task.title} is coming up at ${task.time}.`,
    triggerAt: task.reminderAt,
    data: {
      uid,
      taskId: task.id,
      type: "task-reminder",
    },
  });
}

async function disableAllUserNotifications(uid: string) {
  const activity = await readActivity(uid);
  await Promise.all([
    clearNotificationById(activity.inactivityNotificationId),
    clearNotificationById(activity.pendingTasksNotificationId),
  ]);

  if (Platform.OS === "web") {
    clearAllWebNotifications();
  } else {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  await updateActivity(uid, {
    inactivityNotificationId: null,
    inactivityScheduledAt: null,
    pendingTasksNotificationId: null,
    pendingTasksScheduledAt: null,
  });
}

async function remapStoredTask(uid: string, taskId: string, payload: StoredTask, now: number) {
  if (payload.reminderNotificationId) {
    await clearNotificationById(payload.reminderNotificationId);
  }

  const dueAt = combineDateAndTime(payload.date ?? "", payload.time ?? "");
  const reminderAt = !payload.completed ? resolveTaskReminderTimestamp(dueAt, now) : null;

  const task: Task = {
    id: taskId,
    title: payload.title ?? "",
    date: payload.date ?? "",
    time: payload.time ?? "",
    priority: payload.priority ?? "medium",
    completed: Boolean(payload.completed),
    createdAt: payload.createdAt ?? now,
    updatedAt: payload.updatedAt ?? now,
    reminderAt,
    source: payload.source ?? "manual",
  };

  const reminderNotificationId = reminderAt ? await scheduleTaskReminderInternal(uid, task) : null;

  await update(ref(database, taskPath(uid, taskId)), {
    reminderAt,
    reminderNotificationId,
  });
}

async function rescheduleAllTaskReminders(uid: string) {
  const snapshot = await get(ref(database, tasksPath(uid)));
  if (!snapshot.exists()) {
    return;
  }

  const raw = snapshot.val() as Record<string, StoredTask>;
  const now = Date.now();
  for (const [taskId, payload] of Object.entries(raw)) {
    await remapStoredTask(uid, taskId, payload, now);
  }
}

function handleNotificationResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  const uid = typeof data?.uid === "string" ? data.uid : null;
  if (!uid) {
    return;
  }

  void recordUserActivity(uid).catch(() => {
    // Safe fallback: notification taps should never crash the app.
  });
}

export function initializeNotificationRuntime() {
  if (runtimeInitialized) {
    return runtimeCleanup ?? (() => undefined);
  }

  runtimeInitialized = true;

  const receivedSubscription = Notifications.addNotificationReceivedListener(() => {
    // Kept intentionally lightweight; UI feedback is handled by Expo notification handler.
  });

  const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
    handleNotificationResponse(response);
  });

  void Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) {
        handleNotificationResponse(response);
      }
    })
    .catch(() => {
      // Ignore startup response read failures.
    });

  runtimeCleanup = () => {
    receivedSubscription.remove();
    responseSubscription.remove();
    runtimeInitialized = false;
    runtimeCleanup = null;
  };

  return runtimeCleanup;
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof Notification === "undefined") {
      return false;
    }
    if (Notification.permission === "granted") {
      return true;
    }
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  const current = await Notifications.getPermissionsAsync();
  const grantedNow =
    current.granted ||
    current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

  if (grantedNow) {
    await ensureAndroidChannel();
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  if (!requested.granted) {
    return false;
  }

  await ensureAndroidChannel();
  return true;
}

export async function scheduleTaskReminder(uid: string, task: Task): Promise<string | null> {
  if (!task.reminderAt || task.reminderAt <= Date.now()) {
    return null;
  }

  const settings = await readUserSettings(uid);
  if (!settings.remindersEnabled) {
    return null;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    return null;
  }

  return scheduleTaskReminderInternal(uid, task);
}

export async function cancelScheduledReminder(notificationId: string | null | undefined) {
  await clearNotificationById(notificationId);
}

export async function recordUserActivity(uid: string, genderOverride?: UserGender) {
  const now = Date.now();
  await updateActivity(uid, { lastActive: now });

  const settings = await readUserSettings(uid);
  if (!settings.remindersEnabled) {
    await clearInactivityNotification(uid);
    return;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    return;
  }

  const [activity, gender] = await Promise.all([
    readActivity(uid),
    genderOverride ? Promise.resolve(genderOverride) : readUserGender(uid),
  ]);

  if (activity.inactivityNotificationId) {
    await clearNotificationById(activity.inactivityNotificationId);
  }

  const messages = getInactivityMessages(gender);
  const messageIndex = pickDifferentRandomIndex(messages.length, activity.lastInactivityMessageIndex);
  const triggerAt = now + INACTIVITY_DELAY_MS;
  const title = gender === "female" ? "We missed you 💖" : "Back to work 🔥";
  const notificationId = await scheduleNotification({
    title,
    body: messages[messageIndex] ?? messages[0],
    triggerAt,
    data: {
      uid,
      type: "inactivity",
      gender,
    },
  });

  await updateActivity(uid, {
    lastActive: now,
    lastInactivityMessageIndex: messageIndex,
    inactivityNotificationId: notificationId,
    inactivityScheduledAt: notificationId ? triggerAt : null,
  });
}

export async function syncSmartPendingTasksNotification(uid: string) {
  const settings = await readUserSettings(uid);
  const activity = await readActivity(uid);

  if (!settings.remindersEnabled) {
    await clearPendingTasksNotification(uid, activity);
    return;
  }

  const snapshot = await get(ref(database, tasksPath(uid)));
  const raw = (snapshot.val() ?? {}) as Record<string, StoredTask>;
  const incompleteCount = Object.values(raw).filter((task) => !task.completed).length;

  if (incompleteCount < PENDING_TASK_THRESHOLD) {
    await clearPendingTasksNotification(uid, activity);
    return;
  }

  const now = Date.now();

  const hasFuturePending =
    activity.pendingTasksNotificationId &&
    activity.pendingTasksScheduledAt &&
    activity.pendingTasksScheduledAt > now + 5 * 60 * 1000;

  if (hasFuturePending) {
    return;
  }

  const coolingDown =
    activity.lastPendingTasksNotificationAt !== null &&
    now - activity.lastPendingTasksNotificationAt < PENDING_TASK_NOTIFICATION_COOLDOWN_MS;

  if (coolingDown) {
    return;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    return;
  }

  if (activity.pendingTasksNotificationId) {
    await clearNotificationById(activity.pendingTasksNotificationId);
  }

  const triggerAt = now + PENDING_TASK_NOTIFICATION_DELAY_MS;
  const notificationId = await scheduleNotification({
    title: "You have pending tasks 👀",
    body: `${incompleteCount} tasks are waiting. Start one and build momentum.`,
    triggerAt,
    data: {
      uid,
      type: "pending-tasks",
      pendingCount: incompleteCount,
    },
  });

  await updateActivity(uid, {
    pendingTasksNotificationId: notificationId,
    pendingTasksScheduledAt: notificationId ? triggerAt : null,
    lastPendingTasksNotificationAt: now,
  });
}

export async function sendTaskCompletionNotification(uid: string, taskTitle: string) {
  const settings = await readUserSettings(uid);
  if (!settings.remindersEnabled || !settings.motivationalMode) {
    return;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    return;
  }

  const activity = await readActivity(uid);
  const now = Date.now();
  const coolingDown =
    activity.lastCompletionNotificationAt !== null &&
    now - activity.lastCompletionNotificationAt < COMPLETION_NOTIFICATION_COOLDOWN_MS;

  if (coolingDown) {
    return;
  }

  await scheduleNotification({
    title: "Great job! Keep going 🔥",
    body: `You completed "${taskTitle}". Keep that streak alive.`,
    triggerAt: null,
    data: {
      uid,
      type: "task-completed",
      taskTitle,
    },
  });

  await updateActivity(uid, {
    lastCompletionNotificationAt: now,
  });
}

export async function syncNotificationPreference(
  uid: string,
  enabled: boolean,
  genderOverride?: UserGender,
): Promise<boolean> {
  if (!enabled) {
    await disableAllUserNotifications(uid);
    return true;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    await update(ref(database, settingsPath(uid)), { remindersEnabled: false });
    await disableAllUserNotifications(uid);
    return false;
  }

  await rescheduleAllTaskReminders(uid);
  await recordUserActivity(uid, genderOverride);
  await syncSmartPendingTasksNotification(uid);
  return true;
}
