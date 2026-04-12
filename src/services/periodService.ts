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
import { isValid, parseISO } from "date-fns";
import { database } from "../config/firebase";
import { PeriodData, PeriodPrediction, PeriodStartRecord } from "../types";
import { calculatePredictionFromHistory } from "../utils/period";

const periodPath = (uid: string) => `users/${uid}/period`;

const defaultCycleLength = 28;

export const defaultPeriodData: PeriodData = {
  cycleLength: defaultCycleLength,
  periodDuration: null,
  startDates: [],
  prediction: null,
};

interface StoredPeriodRecord {
  date?: string;
  timestamp?: number;
  durationDays?: number | null;
}

interface StoredPeriodData {
  cycleLength?: number;
  periodDuration?: number | null;
  prediction?: PeriodPrediction | null;
  startDates?: Record<string, StoredPeriodRecord>;
}

function parseStartDates(raw: StoredPeriodData | null): PeriodStartRecord[] {
  const startDates = raw?.startDates;
  if (!startDates) {
    return [];
  }

  return Object.entries(startDates)
    .map(([id, record]) => ({
      id,
      date: record.date ?? "",
      timestamp: typeof record.timestamp === "number" ? record.timestamp : 0,
      durationDays:
        typeof record.durationDays === "number" ? record.durationDays : null,
    }))
    .filter((record) => Boolean(record.date) && record.timestamp > 0)
    .sort((a, b) => b.timestamp - a.timestamp);
}

function normalizePeriodData(raw: StoredPeriodData | null): PeriodData {
  const cycleLength =
    typeof raw?.cycleLength === "number" && Number.isFinite(raw.cycleLength)
      ? Math.max(18, Math.min(raw.cycleLength, 45))
      : defaultCycleLength;
  const periodDuration =
    typeof raw?.periodDuration === "number" ? Math.max(1, Math.min(raw.periodDuration, 10)) : null;
  const startDates = parseStartDates(raw);
  const computedPrediction = calculatePredictionFromHistory(startDates, cycleLength);

  return {
    cycleLength,
    periodDuration,
    startDates,
    prediction: raw?.prediction ?? computedPrediction,
  };
}

export function subscribeToPeriodData(
  uid: string,
  callback: (periodData: PeriodData) => void,
): Unsubscribe {
  return onValue(ref(database, periodPath(uid)), (snapshot) => {
    const raw = snapshot.val() as StoredPeriodData | null;
    callback(normalizePeriodData(raw));
  });
}

async function readCurrentPeriodData(uid: string): Promise<PeriodData> {
  const snapshot = await get(ref(database, periodPath(uid)));
  const raw = (snapshot.exists() ? snapshot.val() : null) as StoredPeriodData | null;
  return normalizePeriodData(raw);
}

function normalizeDateInput(date: string): { isoDate: string; timestamp: number } {
  const parsed = parseISO(date);
  if (!isValid(parsed)) {
    throw new Error("Please choose a valid period start date.");
  }

  parsed.setHours(0, 0, 0, 0);
  return {
    isoDate: parsed.toISOString().slice(0, 10),
    timestamp: parsed.getTime(),
  };
}

export async function savePeriodStart(
  uid: string,
  input: {
    date: string;
    durationDays?: number | null;
    cycleLength?: number;
  },
) {
  const current = await readCurrentPeriodData(uid);
  const { isoDate, timestamp } = normalizeDateInput(input.date);

  const cycleLength =
    typeof input.cycleLength === "number"
      ? Math.max(18, Math.min(input.cycleLength, 45))
      : current.cycleLength;

  const durationFromInput =
    typeof input.durationDays === "number" ? Math.max(1, Math.min(input.durationDays, 10)) : null;
  const periodDuration = durationFromInput ?? current.periodDuration;

  const startDateRef = push(ref(database, `${periodPath(uid)}/startDates`));
  if (!startDateRef.key) {
    throw new Error("Unable to save period start date.");
  }

  const record: StoredPeriodRecord = {
    date: isoDate,
    timestamp,
    durationDays: durationFromInput,
  };

  await set(startDateRef, record);

  const nextStartDates: PeriodStartRecord[] = [
    {
      id: startDateRef.key,
      date: isoDate,
      timestamp,
      durationDays: durationFromInput,
    },
    ...current.startDates,
  ];

  const prediction = calculatePredictionFromHistory(nextStartDates, cycleLength);

  await update(ref(database, periodPath(uid)), {
    cycleLength,
    periodDuration,
    prediction,
  });
}

export async function updatePeriodPreferences(
  uid: string,
  updates: {
    cycleLength?: number;
    periodDuration?: number | null;
  },
) {
  const current = await readCurrentPeriodData(uid);

  const cycleLength =
    typeof updates.cycleLength === "number"
      ? Math.max(18, Math.min(updates.cycleLength, 45))
      : current.cycleLength;

  const periodDuration =
    typeof updates.periodDuration === "number"
      ? Math.max(1, Math.min(updates.periodDuration, 10))
      : updates.periodDuration === null
        ? null
        : current.periodDuration;

  const prediction = calculatePredictionFromHistory(current.startDates, cycleLength);

  await update(ref(database, periodPath(uid)), {
    cycleLength,
    periodDuration,
    prediction,
  });
}

export async function deletePeriodStart(uid: string, recordId: string) {
  if (!recordId) {
    throw new Error("A valid period entry is required.");
  }

  const current = await readCurrentPeriodData(uid);
  const nextStartDates = current.startDates.filter((record) => record.id !== recordId);
  const prediction = calculatePredictionFromHistory(nextStartDates, current.cycleLength);

  await Promise.all([
    remove(ref(database, `${periodPath(uid)}/startDates/${recordId}`)),
    update(ref(database, periodPath(uid)), { prediction }),
  ]);
}

export async function resetPeriodData(uid: string) {
  await set(ref(database, periodPath(uid)), {
    cycleLength: defaultCycleLength,
    periodDuration: null,
    prediction: null,
  });
}
