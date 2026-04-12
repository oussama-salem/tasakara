import { useCallback, useEffect, useState } from "react";
import { PeriodData } from "../types";
import {
  deletePeriodStart,
  defaultPeriodData,
  resetPeriodData,
  savePeriodStart,
  subscribeToPeriodData,
  updatePeriodPreferences,
} from "../services/periodService";
import { calculatePredictionFromHistory } from "../utils/period";

export function usePeriodTracker(uid: string | undefined) {
  const [periodData, setPeriodData] = useState<PeriodData>(defaultPeriodData);

  useEffect(() => {
    if (!uid) {
      setPeriodData(defaultPeriodData);
      return;
    }

    const unsubscribe = subscribeToPeriodData(uid, setPeriodData);
    return () => unsubscribe();
  }, [uid]);

  const saveStartDate = useCallback(
    async (input: { date: string; durationDays?: number | null; cycleLength?: number }) => {
      if (!uid) {
        throw new Error("You must be logged in to update period data.");
      }
      await savePeriodStart(uid, input);
    },
    [uid],
  );

  const updatePreferences = useCallback(
    async (updates: { cycleLength?: number; periodDuration?: number | null }) => {
      if (!uid) {
        throw new Error("You must be logged in to update period settings.");
      }
      await updatePeriodPreferences(uid, updates);
    },
    [uid],
  );

  const deleteStartDate = useCallback(
    async (recordId: string) => {
      if (!uid) {
        throw new Error("You must be logged in to update period data.");
      }

      const previousData = periodData;
      const nextStartDates = periodData.startDates.filter((record) => record.id !== recordId);
      const prediction = calculatePredictionFromHistory(nextStartDates, periodData.cycleLength);

      setPeriodData({
        ...periodData,
        startDates: nextStartDates,
        prediction,
      });

      try {
        await deletePeriodStart(uid, recordId);
      } catch (error) {
        setPeriodData(previousData);
        throw error;
      }
    },
    [periodData, uid],
  );

  const resetAllData = useCallback(async () => {
    if (!uid) {
      throw new Error("You must be logged in to reset period data.");
    }

    const previousData = periodData;
    setPeriodData(defaultPeriodData);

    try {
      await resetPeriodData(uid);
    } catch (error) {
      setPeriodData(previousData);
      throw error;
    }
  }, [periodData, uid]);

  return {
    periodData,
    saveStartDate,
    updatePreferences,
    deleteStartDate,
    resetAllData,
  };
}
