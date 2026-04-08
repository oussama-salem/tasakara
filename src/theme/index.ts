import { Platform } from "react-native";

export const colors = {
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
};

export const gradients = {
  hero: ["#FFEFDF", "#FFE0CC", "#FFD7CF"] as const,
  card: ["#FFFFFF", "#FFF6EF"] as const,
  pomodoro: ["#FFE8D5", "#FFD6BC", "#FFC7AF"] as const,
  assistant: ["#DFF7F2", "#ECFFF7"] as const,
};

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
    boxShadow: "0px 12px 30px rgba(210, 145, 105, 0.16)",
  },
  default: {
    shadowColor: "#C58B66",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 9 },
    elevation: 4,
  },
});
