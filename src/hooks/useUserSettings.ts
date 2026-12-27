import { usePlanner } from "../context/PlannerContext";
import { fields } from "../services/planner";
import {
  defaultUserSettings,
  DeviceSettings,
} from "../services/settingsService";
import { UserSettings } from "../types";
export function useUserSettings(_uid?: string) {
  const store = usePlanner();
  return {
    settings: { ...defaultUserSettings, ...store.current.data.settings },
    device: store.current.device,
    update: (p: Partial<UserSettings>) => store.patch(fields("settings", p)),
    deviceUpdate: (p: Partial<DeviceSettings>) =>
      store.persist((s) => ({ ...s, device: { ...s.device, ...p } })),
  };
}
