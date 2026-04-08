import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { Task } from "../types";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowList: true,
  }),
});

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

  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  const response = await Notifications.requestPermissionsAsync();
  return response.granted;
}

export async function scheduleTaskReminder(task: Task): Promise<string | null> {
  if (!task.reminderAt || task.reminderAt <= Date.now()) {
    return null;
  }

  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    return null;
  }

  if (Platform.OS === "web") {
    const delay = Math.max(task.reminderAt - Date.now(), 0);
    setTimeout(() => {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(`Task reminder: ${task.title}`, {
          body: `${task.date} at ${task.time}`,
          tag: task.id,
        });
      }
    }, delay);
    return `web-${task.id}-${task.reminderAt}`;
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Task Reminder",
      body: `${task.title} (${task.date} ${task.time})`,
      sound: "default",
      data: { taskId: task.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(task.reminderAt),
    },
  });
}

export async function cancelScheduledReminder(notificationId: string | null | undefined) {
  if (!notificationId || notificationId.startsWith("web-")) {
    return;
  }
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
