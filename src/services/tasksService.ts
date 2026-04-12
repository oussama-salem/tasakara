import {
  get,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
  type Unsubscribe,
} from "firebase/database";
import { database } from "../config/firebase";
import { Task, TaskInput } from "../types";
import { combineDateAndTime } from "../utils/date";
import { resolveTaskReminderTimestamp } from "../utils/notification";
import { taskSchema } from "../utils/validation";
import {
  cancelScheduledReminder,
  scheduleTaskReminder,
  sendTaskCompletionNotification,
  syncSmartPendingTasksNotification,
} from "./notificationService";

interface StoredTask extends Task {
  reminderNotificationId?: string | null;
}

const basePath = (uid: string) => `users/${uid}`;

function mapTaskEntry(id: string, payload: Partial<StoredTask>): Task {
  return {
    id,
    title: payload.title ?? "",
    date: payload.date ?? "",
    time: payload.time ?? "",
    priority: payload.priority ?? "medium",
    completed: Boolean(payload.completed),
    createdAt: payload.createdAt ?? Date.now(),
    updatedAt: payload.updatedAt ?? Date.now(),
    reminderAt: payload.reminderAt ?? null,
    source: payload.source ?? "manual",
  };
}

function buildReminderPayload(task: Task, createdAt = Date.now()) {
  if (!task.reminderAt || task.reminderAt <= Date.now()) {
    return null;
  }
  return {
    id: task.id,
    taskId: task.id,
    title: task.title,
    triggerAt: task.reminderAt,
    createdAt,
  };
}

async function syncReminder(uid: string, task: Task) {
  const reminderRef = ref(database, `${basePath(uid)}/reminders/${task.id}`);
  const reminder = buildReminderPayload(task, task.updatedAt);
  if (!reminder) {
    await remove(reminderRef);
    return;
  }
  await set(reminderRef, reminder);
}

export function subscribeToTasks(uid: string, callback: (tasks: Task[]) => void): Unsubscribe {
  const tasksRef = ref(database, `${basePath(uid)}/tasks`);
  return onValue(tasksRef, (snapshot) => {
    const raw = snapshot.val() as Record<string, StoredTask> | null;
    if (!raw) {
      callback([]);
      return;
    }

    const tasks = Object.entries(raw)
      .map(([id, payload]) => mapTaskEntry(id, payload))
      .sort((a, b) => {
        const aTimestamp = combineDateAndTime(a.date, a.time) ?? 0;
        const bTimestamp = combineDateAndTime(b.date, b.time) ?? 0;
        return aTimestamp - bTimestamp;
      });

    callback(tasks);
  });
}

async function fetchTask(uid: string, taskId: string): Promise<StoredTask | null> {
  const snapshot = await get(ref(database, `${basePath(uid)}/tasks/${taskId}`));
  if (!snapshot.exists()) {
    return null;
  }
  return snapshot.val() as StoredTask;
}

export async function createTask(uid: string, input: TaskInput): Promise<Task> {
  const validated = taskSchema.parse(input);
  const now = Date.now();
  const dueAt = combineDateAndTime(validated.date, validated.time);
  const reminderAt = resolveTaskReminderTimestamp(dueAt, now);
  const taskRef = push(ref(database, `${basePath(uid)}/tasks`));

  if (!taskRef.key) {
    throw new Error("Unable to generate task id.");
  }

  const task: Task = {
    id: taskRef.key,
    title: validated.title,
    date: validated.date,
    time: validated.time,
    priority: validated.priority,
    completed: false,
    createdAt: now,
    updatedAt: now,
    reminderAt,
    source: input.source ?? "manual",
  };

  const reminderNotificationId = await scheduleTaskReminder(uid, task);
  await set(taskRef, { ...task, reminderNotificationId });
  await syncReminder(uid, task);
  void syncSmartPendingTasksNotification(uid).catch(() => {
    // Smart notifications are best-effort and should not block task creation.
  });
  return task;
}

export async function updateTask(uid: string, taskId: string, input: TaskInput): Promise<Task> {
  const validated = taskSchema.parse(input);
  const existing = await fetchTask(uid, taskId);

  if (!existing) {
    throw new Error("Task not found.");
  }

  if (existing.reminderNotificationId) {
    await cancelScheduledReminder(existing.reminderNotificationId);
  }

  const updatedAt = Date.now();
  const dueAt = combineDateAndTime(validated.date, validated.time);
  const task: Task = {
    id: taskId,
    title: validated.title,
    date: validated.date,
    time: validated.time,
    priority: validated.priority,
    completed: existing.completed ?? false,
    createdAt: existing.createdAt ?? updatedAt,
    updatedAt,
    reminderAt: resolveTaskReminderTimestamp(dueAt, updatedAt),
    source: existing.source ?? input.source ?? "manual",
  };

  const reminderNotificationId = await scheduleTaskReminder(uid, task);
  await update(ref(database, `${basePath(uid)}/tasks/${taskId}`), {
    ...task,
    reminderNotificationId,
  });
  await syncReminder(uid, task);
  void syncSmartPendingTasksNotification(uid).catch(() => {
    // Smart notifications are best-effort and should not block task updates.
  });
  return task;
}

export async function toggleTaskCompletion(uid: string, taskId: string, completed: boolean) {
  const existing = await fetchTask(uid, taskId);
  if (!existing) {
    throw new Error("Task not found.");
  }

  const updatedAt = Date.now();
  const updates: {
    completed: boolean;
    reminderAt?: number | null;
    reminderNotificationId?: string | null;
    updatedAt: number;
  } = {
    completed,
    updatedAt,
  };

  if (completed) {
    updates.reminderAt = null;
    updates.reminderNotificationId = null;
    if (existing.reminderNotificationId) {
      await cancelScheduledReminder(existing.reminderNotificationId);
    }
  } else {
    if (existing.reminderNotificationId) {
      await cancelScheduledReminder(existing.reminderNotificationId);
    }
    const dueAt = combineDateAndTime(existing.date ?? "", existing.time ?? "");
    const reminderAt = resolveTaskReminderTimestamp(dueAt, updatedAt);
    updates.reminderAt = reminderAt;

    if (reminderAt) {
      const reminderTask: Task = {
        id: taskId,
        title: existing.title ?? "",
        date: existing.date ?? "",
        time: existing.time ?? "",
        priority: existing.priority ?? "medium",
        completed: false,
        createdAt: existing.createdAt ?? updatedAt,
        updatedAt,
        reminderAt,
        source: existing.source ?? "manual",
      };
      updates.reminderNotificationId = await scheduleTaskReminder(uid, reminderTask);
    } else {
      updates.reminderNotificationId = null;
    }
  }

  await update(ref(database, `${basePath(uid)}/tasks/${taskId}`), updates);
  const nextReminderAt = Object.prototype.hasOwnProperty.call(updates, "reminderAt")
    ? updates.reminderAt ?? null
    : existing.reminderAt ?? null;
  await syncReminder(uid, {
    id: taskId,
    title: existing.title ?? "",
    date: existing.date ?? "",
    time: existing.time ?? "",
    priority: existing.priority ?? "medium",
    completed,
    createdAt: existing.createdAt ?? updatedAt,
    updatedAt,
    reminderAt: nextReminderAt,
    source: existing.source ?? "manual",
  });

  if (completed && !existing.completed) {
    void sendTaskCompletionNotification(uid, existing.title ?? "your task").catch(() => {
      // Completion notifications are best-effort.
    });
  }

  void syncSmartPendingTasksNotification(uid).catch(() => {
    // Smart notifications are best-effort and should not block task updates.
  });
}

export async function deleteTask(uid: string, taskId: string) {
  const existing = await fetchTask(uid, taskId);
  if (existing?.reminderNotificationId) {
    await cancelScheduledReminder(existing.reminderNotificationId);
  }

  await Promise.all([
    remove(ref(database, `${basePath(uid)}/tasks/${taskId}`)),
    remove(ref(database, `${basePath(uid)}/reminders/${taskId}`)),
  ]);

  void syncSmartPendingTasksNotification(uid).catch(() => {
    // Smart notifications are best-effort and should not block task deletion.
  });
}
