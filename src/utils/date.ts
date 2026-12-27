import { format } from "date-fns";

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function combineDateAndTime(date: string, time: string): number | null {
  if (!DATE_PATTERN.test(date) || !TIME_PATTERN.test(time)) {
    return null;
  }

  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const timestamp = new Date(
    year,
    month - 1,
    day,
    hours,
    minutes,
    0,
    0,
  ).getTime();
  const actual = new Date(timestamp);
  return actual.getFullYear() === year &&
    actual.getMonth() === month - 1 &&
    actual.getDate() === day &&
    actual.getHours() === hours &&
    actual.getMinutes() === minutes
    ? timestamp
    : null;
}

export function formatDateLabel(date: string): string {
  const timestamp = combineDateAndTime(date, "12:00");
  if (timestamp === null) {
    return date;
  }
  return format(timestamp, "EEE, MMM d");
}

export function formatTimeLabel(time: string): string {
  if (!TIME_PATTERN.test(time)) {
    return time;
  }
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date(2000, 0, 1);
  date.setHours(hours, minutes, 0, 0);
  return format(date, "hh:mm a");
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(totalSeconds, 0);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}
