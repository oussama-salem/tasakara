import type { UserSettings } from "../types";
export const defaultUserSettings: UserSettings = {
  remindersEnabled: false,
  motivationalMode: true,
  defaultPriority: "medium",
  theme: "sunset",
};
export const deviceDefaults = {
  appearance: "system" as "system" | "light" | "dark",
  language: "English" as "English" | "Français",
  sound: true,
  haptics: true,
  privateReminders: false,
  earlyDays: 2,
  reminderTime: "09:00",
  estimatedDay: true,
  ovulationReminder: false,
  showTitles: false,
  cloudAssistant: false,
};
export type DeviceSettings = typeof deviceDefaults;
