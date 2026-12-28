import * as N from "expo-notifications";
import { Platform } from "react-native";
import {
  refreshChannelNames,
  requestNotificationPermissions,
  clearNotifications,
  reconcile,
  reminderList,
  currentAlert,
} from "../services/notificationService";
import { deviceDefaults } from "../services/settingsService";
import { makeTask } from "../services/tasksService";
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getNotificationChannelsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  cancelAllScheduledNotificationsAsync: jest.fn(),
  dismissAllNotificationsAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn().mockResolvedValue([]),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
}));
const task = makeTask(
  { title: "Private task", date: "2030-01-02", time: "10:00", priority: "low" },
  "a",
  1000,
);
const list = reminderList([task], deviceDefaults, 0, 0, false, 1000);
beforeEach(() => {
  jest.clearAllMocks();
});
it("creates a private channel before prompting", async () => {
  const previous = Platform.OS;
  Platform.OS = "android";
  try {
    (N.getPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
      canAskAgain: true,
    });
    (N.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
    });
    expect(await requestNotificationPermissions()).toBe(false);
    expect(
      (N.setNotificationChannelAsync as jest.Mock).mock.invocationCallOrder[0],
    ).toBeLessThan(
      (N.requestPermissionsAsync as jest.Mock).mock.invocationCallOrder[0],
    );
  } finally {
    Platform.OS = previous;
  }
});
it("removes local alerts on logout and revoked access", async () => {
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  const denied = jest.fn();
  await reconcile(true, deviceDefaults, list, denied);
  expect(denied).toHaveBeenCalled();
  await clearNotifications();
  expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
});
it("keeps task and cycle information private by default", () => {
  expect(JSON.stringify(list)).not.toContain(task.title);
  expect(
    reminderList(
      [{ ...task, completed: true }],
      deviceDefaults,
      0,
      0,
      false,
      1000,
    ),
  ).toEqual([]);
  expect(reminderList([], deviceDefaults, 0, 2000, false, 1000)[0].body).toBe(
    "You have a private reminder.",
  );
});
it("replaces stale reminders when signed in as another account", async () => {
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValueOnce([
    { identifier: "old", content: { data: {} } },
  ]);
  await reconcile(true, deviceDefaults, list, jest.fn());
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith("old");
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
});

it("rejects delayed delivery at or beyond the task deadline", () => {
  expect(currentAlert(1001, 1000)).toBe(true);
  expect(currentAlert(1000, 1000)).toBe(false);
  expect(currentAlert(999, 1000)).toBe(false);
  expect(currentAlert(undefined, 1000)).toBe(true);
});
it("excludes overdue tasks even with future legacy alarms and check-ins enabled", () => {
  const expired = {
    ...task,
    date: "2020-01-01",
    reminderAt: Date.now() + 100000,
  };
  expect(
    reminderList([expired, expired, expired], deviceDefaults, 0, 0, true),
  ).toEqual([]);
});
it("cancels a task alarm and dismisses it when the task drops out of the upcoming list", async () => {
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValueOnce([
    { identifier: "task-a", content: { data: {} } },
  ]);
  await reconcile(true, deviceDefaults, [], jest.fn());
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith("task-a");
  expect(N.dismissNotificationAsync).toHaveBeenCalledWith("task-a");
});

it("renames only existing planner channels without changing channel IDs", async () => {
  const previous = Platform.OS;
  Platform.OS = "android";
  try {
    (N.getNotificationChannelsAsync as jest.Mock).mockResolvedValueOnce([
      { id: "taskara-private-01", name: "Old quiet channel" },
      { id: "taskara-private-10", name: null },
      { id: "taskara-private-11", name: "Taskara sound & vibration" },
      { id: "other", name: "Other" },
    ]);
    await refreshChannelNames();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledTimes(2);
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith(
      "taskara-private-01",
      expect.objectContaining({
        name: "Taskara quiet & vibration",
        enableVibrate: true,
        sound: null,
      }),
    );
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith(
      "taskara-private-10",
      expect.objectContaining({ name: "Taskara sound", enableVibrate: false }),
    );
  } finally {
    Platform.OS = previous;
  }
});
