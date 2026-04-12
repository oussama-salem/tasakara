import {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  defaultThemeKey,
  getThemePalette,
  themeOptions,
  ThemeColors,
  ThemeGradients,
} from "../theme";
import { subscribeToUserSettings, updateUserSettings } from "../services/settingsService";
import { ThemeKey } from "../types";

interface ThemeContextValue {
  themeKey: ThemeKey;
  colors: ThemeColors;
  gradients: ThemeGradients;
  themeOptions: typeof themeOptions;
  setTheme: (theme: ThemeKey) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const [themeKey, setThemeKey] = useState<ThemeKey>(defaultThemeKey);

  useEffect(() => {
    if (!user?.uid) {
      setThemeKey(defaultThemeKey);
      return;
    }

    const unsubscribe = subscribeToUserSettings(user.uid, (settings) => {
      setThemeKey(settings.theme ?? defaultThemeKey);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  const setTheme = useCallback(
    async (theme: ThemeKey) => {
      setThemeKey(theme);
      if (!user?.uid) {
        return;
      }
      await updateUserSettings(user.uid, { theme });
    },
    [user?.uid],
  );

  const palette = useMemo(() => getThemePalette(themeKey), [themeKey]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeKey,
      colors: palette.colors,
      gradients: palette.gradients,
      themeOptions,
      setTheme,
    }),
    [palette.colors, palette.gradients, setTheme, themeKey],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within ThemeProvider.");
  }
  return context;
}
