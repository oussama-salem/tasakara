import { useMemo } from "react";
import { usePlanner } from "../context/PlannerContext";
import { periodView, periodPatch, PeriodEdit } from "../services/periodService";
export function usePeriodTracker(_uid?: string) {
  const store = usePlanner(),
    raw = store.current.data.period;
  const periodData = useMemo(() => periodView(raw), [raw]);
  const modify = (edit: PeriodEdit) =>
    store.patch((data) => periodPatch(data.period, edit));
  return {
    periodData,
    saveStartDate: modify,
    updatePreferences: modify,
    deleteStartDate: (removeId: string) => modify({ removeId }),
    resetAllData: () => store.patch({ period: null }),
  };
}
