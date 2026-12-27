import {
  PropsWithChildren,
  createContext,
  useEffect,
  useState,
  useMemo,
  useContext,
} from "react";
import { AccessibilityInfo, useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { getThemePalette, themeOptions, sizes } from "../theme";
import { ThemeKey } from "../types";
import { useUserSettings } from "../hooks/useUserSettings";
function useAppearance() {
  const { settings, device, update } = useUserSettings();
  const system = useColorScheme();
  const [reduced, reduce] = useState(true);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(reduce)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      reduce,
    );
    return () => sub.remove();
  }, []);
  const dark =
    device.appearance === "dark" ||
    (device.appearance === "system" && system === "dark");
  const palette = useMemo(
    () => getThemePalette(settings.theme, dark),
    [settings.theme, dark],
  );
  return {
    ...palette,
    themeKey: settings.theme,
    themeOptions,
    setTheme: (theme: ThemeKey) => update({ theme }),
    dark,
    reduced,
    fr: device.language === "Français",
    haptics: device.haptics,
    duration: reduced ? 0 : sizes.duration,
  };
}
const Context = createContext<ReturnType<typeof useAppearance> | null>(null);
export function ThemeProvider({ children }: PropsWithChildren) {
  const value = useAppearance();
  return (
    <Context.Provider value={value}>
      <StatusBar style={value.dark ? "light" : "dark"} />
      {children}
    </Context.Provider>
  );
}
export function useAppTheme() {
  const c = useContext(Context);
  if (!c) throw Error("Missing theme");
  return c;
}
