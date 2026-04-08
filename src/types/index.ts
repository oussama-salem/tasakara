export type TaskPriority = "low" | "medium" | "high";
export type TaskSource = "manual" | "chatbot";

export interface Task {
  id: string;
  title: string;
  date: string;
  time: string;
  priority: TaskPriority;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
  reminderAt: number | null;
  source: TaskSource;
}

export interface TaskInput {
  title: string;
  date: string;
  time: string;
  priority: TaskPriority;
  reminderAt?: number | null;
  source?: TaskSource;
}

export interface Reminder {
  id: string;
  taskId: string;
  title: string;
  triggerAt: number;
  createdAt: number;
}

export type PomodoroSessionType = "work" | "short-break" | "long-break";

export interface PomodoroSession {
  id: string;
  type: PomodoroSessionType;
  durationSeconds: number;
  startedAt: number;
  completedAt: number;
}

export interface PomodoroSettings {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  notificationsEnabled: boolean;
}

export interface UserSettings {
  remindersEnabled: boolean;
  motivationalMode: boolean;
  defaultPriority: TaskPriority;
}

export interface ParsedTaskDraft {
  title: string;
  date: string;
  time: string;
  priority: TaskPriority;
  confidence: number;
  sourceModel: string;
}
