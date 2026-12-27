import { PropsWithChildren, useMemo } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useAppTheme } from "../context/ThemeContext";
import { radius, shadow, spacing } from "../theme";

interface GlassCardProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
}

export function GlassCard({ children, style }: GlassCardProps) {
  const { colors } = useAppTheme();
  const styles = useMemo(
    () => createStyles(colors.border, colors.card),
    [colors.border, colors.card],
  );

  return <View style={[styles.card, shadow, style]}>{children}</View>;
}

function createStyles(border: string, card: string) {
  return StyleSheet.create({
    card: {
      backgroundColor: card,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: border,
      padding: spacing.md,
      gap: spacing.sm,
    },
  });
}
