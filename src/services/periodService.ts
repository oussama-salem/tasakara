import type { DeviceSettings } from "./settingsService";
import { format, addDays, differenceInCalendarDays, parseISO } from "date-fns";
import type { PeriodData, PeriodStartRecord } from "../types";
import { combineDateAndTime } from "../utils/date";
import { calculatePredictionFromHistory } from "../utils/period";

export type StoredPeriod = Partial<Omit<PeriodData, "startDates">> & {
  startDates?: Record<string, Omit<PeriodStartRecord, "id">>;
};
export function periodView(data: StoredPeriod = {}): PeriodData {
  const startDates = Object.entries(data.startDates ?? {})
    .map(([id, r]) => ({ ...r, id }))
    .filter((r) => combineDateAndTime(r.date, "12:00") !== null)
    .sort((a, b) => b.date.localeCompare(a.date));
  const cycleLength = data.cycleLength ?? 28;
  return {
    cycleLength,
    periodDuration: data.periodDuration ?? null,
    startDates,
    prediction: calculatePredictionFromHistory(startDates, cycleLength),
  };
}
export type PeriodEdit = {
  cycleLength?: number;
  periodDuration?: number | null;
  date?: string;
  durationDays?: number | null;
  editId?: string;
  removeId?: string;
};
export function periodPatch(current: StoredPeriod = {}, edit: PeriodEdit) {
  const cycleLength = edit.cycleLength ?? current.cycleLength ?? 28;
  const periodDuration =
    edit.periodDuration !== undefined
      ? edit.periodDuration
      : (edit.durationDays ?? current.periodDuration ?? null);
  if (!Number.isInteger(cycleLength) || cycleLength < 18 || cycleLength > 45)
    throw Error("Cycle length must be 18–45 days.");
  for (const n of [periodDuration, edit.durationDays])
    if (n != null && (!Number.isInteger(n) || n < 1 || n > 10))
      throw Error("Duration must be 1–10 days.");
  const startDates = { ...current.startDates };
  const changes: Record<string, unknown> = {};
  if (edit.cycleLength !== undefined)
    changes["period/cycleLength"] = cycleLength;
  if (
    edit.periodDuration !== undefined ||
    (!edit.editId && edit.durationDays != null)
  )
    changes["period/periodDuration"] = periodDuration;
  const previous = edit.editId || edit.removeId;
  if (previous) {
    if (!startDates[previous])
      throw Error("This entry is no longer available.");
    delete startDates[previous];
    changes["period/startDates/" + previous] = null;
  }
  if (edit.date !== undefined) {
    const date = edit.date;
    const timestamp = combineDateAndTime(date, "12:00");
    if (!timestamp || timestamp < 0 || date > format(new Date(), "yyyy-MM-dd"))
      throw Error("Select a valid start date up to today.");
    if (Object.values(startDates).some((r) => r.date === date))
      throw Error("This date is already logged. Select the entry to edit it.");
    const record = { date, timestamp, durationDays: edit.durationDays ?? null };
    startDates[date] = record;
    changes["period/startDates/" + date] = record;
  }
  changes["period/prediction"] = periodView({
    cycleLength,
    startDates,
  }).prediction;
  return changes;
}

export function cycleCalendar(records: PeriodStartRecord[]) {
  const days = new Set<string>();
  const intervals: number[] = [];
  for (const [index, record] of records.entries()) {
    const start = parseISO(record.date);
    for (let day = 0; day < Math.min(10, record.durationDays ?? 1); day++)
      days.add(format(addDays(start, day), "yyyy-MM-dd"));
    if (index > 0) {
      const gap = differenceInCalendarDays(
        parseISO(records[index - 1].date),
        start,
      );
      if (gap > 0) intervals.push(gap);
    }
  }
  return { days, intervals };
}

export function cycleReminders(
  data: PeriodData,
  prefs: DeviceSettings,
  now = Date.now(),
) {
  if (!data.prediction || !prefs.privateReminders) return [];
  const { nextPeriodDate, ovulationDate } = data.prediction;
  const dates: string[] = [];
  if (prefs.estimatedDay) dates.push(nextPeriodDate);
  if (prefs.earlyDays > 0)
    dates.push(
      format(addDays(parseISO(nextPeriodDate), -prefs.earlyDays), "yyyy-MM-dd"),
    );
  if (prefs.ovulationReminder) dates.push(ovulationDate);
  return [...new Set(dates)]
    .map((d) => combineDateAndTime(d, prefs.reminderTime))
    .filter((n): n is number => n !== null && n > now)
    .sort((a, b) => a - b);
}

export function cycleSummary(data: PeriodData, today: string) {
  const first = data.startDates[0];
  if (!first || !data.prediction) return null;
  const age = differenceInCalendarDays(parseISO(today), parseISO(first.date));
  const until = differenceInCalendarDays(
    parseISO(data.prediction.nextPeriodDate),
    parseISO(today),
  );
  return {
    day: age + 1,
    until,
    progress: Math.min(1, Math.max(0, (age + 1) / data.cycleLength)),
  };
}
export function endOnSelectedDay(
  entries: PeriodStartRecord[],
  selected: string,
  today: string,
) {
  if (selected > today || !combineDateAndTime(selected, "12:00")) return null;
  const record = entries.find((r) => r.date <= selected);
  if (!record) return null;
  const durationDays =
    1 + differenceInCalendarDays(parseISO(selected), parseISO(record.date));
  if (
    durationDays < 2 ||
    durationDays > 10 ||
    record.durationDays === durationDays
  )
    return null;
  return { editId: record.id, date: record.date, durationDays };
}
