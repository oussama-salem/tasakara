import { useState, useEffect } from "react";
import { AppState } from "react-native";
export function useNow(interval = 30000) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => set(Date.now());
    tick();
    let handle: ReturnType<typeof setInterval> | undefined;
    const refresh = (state: string) => {
      clearInterval(handle);
      if (state === "active") {
        tick();
        if (interval) handle = setInterval(tick, interval);
      }
    };
    refresh(AppState.currentState);
    const sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(handle);
      sub.remove();
    };
  }, [interval]);
  return now;
}
