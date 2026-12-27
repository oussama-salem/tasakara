export type TaskPriority = "low" | "medium" | "high";
export type TaskSource = "manual" | "chatbot";
export type UserGender = "male" | "female";
export type ThemeKey = "sunset" | "mint-bloom" | "ocean-breeze" | "berry-blush";

export interface TaskExtras {
  description?: string;
  category?: string;
  repeat?: "none" | "daily" | "weekly" | "monthly";
  reminderMinutes?: number;
  checklist?: { label: string; done: boolean }[];
}
export interface Task extends TaskExtras {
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

export interface TaskInput extends TaskExtras {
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
  autoStart?: boolean;
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  notificationsEnabled: boolean;
}

export interface UserSettings {
  showPeriod?: boolean;
  remindersEnabled: boolean;
  motivationalMode: boolean;
  defaultPriority: TaskPriority;
  theme: ThemeKey;
}

export interface UserProfile {
  username: string;
  email: string;
  gender: UserGender;
}

export interface PeriodStartRecord {
  id: string;
  date: string;
  timestamp: number;
  durationDays: number | null;
}

export interface PeriodPrediction {
  nextPeriodDate: string;
  ovulationDate: string;
  fertilityWindowStart: string;
  fertilityWindowEnd: string;
  updatedAt: number;
}

export interface PeriodData {
  cycleLength: number;
  periodDuration: number | null;
  startDates: PeriodStartRecord[];
  prediction: PeriodPrediction | null;
}

export interface ParsedTaskDraft extends TaskExtras {
  clarification?: string;
  title: string;
  date: string;
  time: string;
  priority: TaskPriority;
  confidence: number;
  sourceModel: string;
}
