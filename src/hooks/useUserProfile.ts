import { usePlanner } from "../context/PlannerContext";
import type { UserProfile } from "../types";
export function useUserProfile(_uid?: string, fallbackEmail?: string | null) {
  const store = usePlanner();
  const profile: UserProfile = store.current.data.profile ?? {
    username: fallbackEmail?.split("@")[0] || "Planner",
    gender: "male",
    email: fallbackEmail ?? "",
  };
  return {
    profile,
    updateUsername: (username: string) =>
      store.patch({ profile: { ...profile, username } }),
  };
}
