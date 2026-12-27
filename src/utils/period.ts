import { addDays, format, isValid, parseISO } from "date-fns";
import { PeriodPrediction, PeriodStartRecord } from "../types";

function ensureIsoDate(date: string): Date | null {
  const parsed = parseISO(date);
  if (!isValid(parsed) || format(parsed, "yyyy-MM-dd") !== date) {
    return null;
  }
  return parsed;
}

export function calculatePeriodPrediction(
  latestStartDate: string,
  cycleLength: number,
): PeriodPrediction | null {
  const startDate = ensureIsoDate(latestStartDate);
  if (!startDate) {
    return null;
  }

  const safeCycleLength = Math.max(18, Math.min(cycleLength, 45));
  const nextPeriod = addDays(startDate, safeCycleLength);
  const ovulation = addDays(nextPeriod, -14);
  const fertilityStart = addDays(ovulation, -5);
  const fertilityEnd = addDays(ovulation, 1);

  return {
    nextPeriodDate: format(nextPeriod, "yyyy-MM-dd"),
    ovulationDate: format(ovulation, "yyyy-MM-dd"),
    fertilityWindowStart: format(fertilityStart, "yyyy-MM-dd"),
    fertilityWindowEnd: format(fertilityEnd, "yyyy-MM-dd"),
    updatedAt: Date.now(),
  };
}

export function calculatePredictionFromHistory(
  startDates: PeriodStartRecord[],
  cycleLength: number,
): PeriodPrediction | null {
  if (startDates.length === 0) {
    return null;
  }

  const latest = [...startDates].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  return calculatePeriodPrediction(latest.date, cycleLength);
}
