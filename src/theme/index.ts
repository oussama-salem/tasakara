import { Platform } from "react-native";
import { ThemeKey } from "../types";

export interface ThemeColors {
  background: string;
  backgroundAlt: string;
  card: string;
  cardSoft: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  border: string;
  success: string;
  danger: string;
  lowPriority: string;
  mediumPriority: string;
  highPriority: string;
  tabBarBackground: string;
}

export interface ThemeGradients {
  hero: readonly [string, string, string];
  card: readonly [string, string];
  pomodoro: readonly [string, string, string];
  assistant: readonly [string, string];
  period: readonly [string, string, string];
}

interface ThemePalette {
  label: string;
  colors: ThemeColors;
  gradients: ThemeGradients;
}

export const defaultThemeKey: ThemeKey = "sunset";

const themePalettes: Record<ThemeKey, ThemePalette> = {
  sunset: {
    label: "Sunset",
    colors: {
      background: "#FFF6EF",
      backgroundAlt: "#FDEDD9",
      card: "#FFFFFF",
      cardSoft: "#FFF4E8",
      text: "#2B2522",
      textMuted: "#7A6A63",
      primary: "#FF7A59",
      primaryDark: "#E85E3B",
      secondary: "#2AB7A9",
      accent: "#F7C948",
      border: "#F1D9C7",
      success: "#4FA877",
      danger: "#E65A6E",
      lowPriority: "#4FA877",
      mediumPriority: "#F7C948",
      highPriority: "#E65A6E",
      tabBarBackground: "#FFF8F2",
    },
    gradients: {
      hero: ["#FFEFDF", "#FFE0CC", "#FFD7CF"],
      card: ["#FFFFFF", "#FFF6EF"],
      pomodoro: ["#FFE8D5", "#FFD6BC", "#FFC7AF"],
      assistant: ["#DFF7F2", "#ECFFF7"],
      period: ["#FFE8F2", "#FFE0F7", "#FEE9FF"],
    },
  },
  "mint-bloom": {
    label: "Mint Bloom",
    colors: {
      background: "#F2FFF9",
      backgroundAlt: "#E4F8EE",
      card: "#FFFFFF",
      cardSoft: "#ECFFF5",
      text: "#20322A",
      textMuted: "#587569",
      primary: "#35B37E",
      primaryDark: "#248C62",
      secondary: "#2A8FCF",
      accent: "#F8BA4D",
      border: "#CBEBDD",
      success: "#2DA36B",
      danger: "#DF5D7C",
      lowPriority: "#2DA36B",
      mediumPriority: "#F8BA4D",
      highPriority: "#DF5D7C",
      tabBarBackground: "#F4FFF9",
    },
    gradients: {
      hero: ["#E8FFF5", "#D9FCEB", "#E3FFF8"],
      card: ["#FFFFFF", "#F6FFF9"],
      pomodoro: ["#DFF7EE", "#CCF0E2", "#BFEAD9"],
      assistant: ["#E5F5FF", "#F3FCFF"],
      period: ["#FFE6F4", "#FFEFF8", "#FFF6FB"],
    },
  },
  "ocean-breeze": {
    label: "Ocean Breeze",
    colors: {
      background: "#EEF8FF",
      backgroundAlt: "#E2F2FF",
      card: "#FFFFFF",
      cardSoft: "#F0F8FF",
      text: "#1F2E3D",
      textMuted: "#5F7388",
      primary: "#3C90E8",
      primaryDark: "#2A6FB8",
      secondary: "#35B7A3",
      accent: "#F8C45C",
      border: "#CBE2F4",
      success: "#2FA373",
      danger: "#E0668A",
      lowPriority: "#2FA373",
      mediumPriority: "#F8C45C",
      highPriority: "#E0668A",
      tabBarBackground: "#F3FAFF",
    },
    gradients: {
      hero: ["#E6F6FF", "#D8EDFF", "#E2F4FF"],
      card: ["#FFFFFF", "#F2FAFF"],
      pomodoro: ["#DCF0FF", "#CCE9FF", "#BFE0FA"],
      assistant: ["#DEFFF8", "#ECFFF9"],
      period: ["#FFE6F6", "#FFEAFB", "#FFF4FF"],
    },
  },
  "berry-blush": {
    label: "Berry Blush",
    colors: {
      background: "#FFF1F5",
      backgroundAlt: "#FFE6EE",
      card: "#FFFFFF",
      cardSoft: "#FFF2F7",
      text: "#372534",
      textMuted: "#7B5B71",
      primary: "#E75E8C",
      primaryDark: "#B93C68",
      secondary: "#43B6AD",
      accent: "#F8B959",
      border: "#F3CFDD",
      success: "#3EAB74",
      danger: "#D74E75",
      lowPriority: "#3EAB74",
      mediumPriority: "#F8B959",
      highPriority: "#D74E75",
      tabBarBackground: "#FFF5F8",
    },
    gradients: {
      hero: ["#FFE9F1", "#FFDDEB", "#FFEAF7"],
      card: ["#FFFFFF", "#FFF4F8"],
      pomodoro: ["#FFE1EA", "#FFD4E2", "#FFC9DA"],
      assistant: ["#E8FFF9", "#F2FFFC"],
      period: ["#FFDFF3", "#F3E2FF", "#FFE9F9"],
    },
  },
};

export const themeOptions = (
  Object.entries(themePalettes) as [ThemeKey, ThemePalette][]
).map(([key, value]) => ({
  key,
  label: value.label,
  color: value.colors.primary,
}));

export const sizes = {
  icon: 22,
  button: 48,
  body: 16,
  heading: 26,
  duration: 230,
  disabledOpacity: 0.55,
};
export function getThemePalette(
  themeKey: ThemeKey,
  dark = false,
): ThemePalette {
  const base = themePalettes[themeKey] ?? themePalettes.sunset;
  const deep =
    {
      sunset: "#A94028",
      "mint-bloom": "#146848",
      "ocean-breeze": "#1E60A5",
      "berry-blush": "#A32958",
    }[themeKey] ?? "#A94028";
  if (!dark)
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: deep,
        primaryDark: deep,
        secondary: "#147169",
        danger: "#A62C4B",
        textMuted: "#625962",
        success: "#17644D",
      },
    };
  const tint = base.colors.primary;
  const shade =
    {
      sunset: "#382723",
      "mint-bloom": "#18362F",
      "ocean-breeze": "#1A2D46",
      "berry-blush": "#3A2539",
    }[themeKey] ?? "#382723";
  return {
    ...base,
    colors: {
      ...base.colors,
      background: "#181820",
      backgroundAlt: shade,
      card: "#24242F",
      cardSoft: "#30303E",
      text: "#FFF9F3",
      textMuted: "#CEC6D0",
      primary: tint,
      primaryDark: "#FBE6D5",
      secondary: "#74D7C5",
      danger: "#FF9AAE",
      border: "#494552",
      tabBarBackground: "#21212C",
      success: "#74D7C5",
    },
    gradients: {
      hero: [shade, "#181820", "#181820"],
      card: ["#252530", "#24242F"],
      pomodoro: [shade, "#24242F", shade],
      period: ["#40233A", "#302335", "#26202B"],
      assistant: ["#193735", "#24242F"],
    },
  };
}

// Backward-compatible static tokens for bootstrapping and tests.
export const colors = getThemePalette(defaultThemeKey).colors;
export const gradients = getThemePalette(defaultThemeKey).gradients;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 10,
  md: 18,
  lg: 28,
  full: 999,
};

export const fonts = {
  heading: "Poppins_700Bold",
  body: "Nunito_500Medium",
  bodyStrong: "Nunito_700Bold",
};

export const shadow = Platform.select({
  web: {
    boxShadow: "0px 12px 30px rgba(101, 77, 58, 0.16)",
  },
  default: {
    shadowColor: "#8F6A54",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 9 },
    elevation: 4,
  },
});
