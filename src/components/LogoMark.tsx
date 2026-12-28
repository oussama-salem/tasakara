import { useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../context/ThemeContext";
import { fonts, spacing } from "../theme";

interface LogoMarkProps {
  size?: number;
  subtitle?: string;
}

export function LogoMark({ size = 78, subtitle }: LogoMarkProps) {
  const { colors } = useAppTheme();
  const styles = useMemo(
    () => createStyles(colors.text, colors.textMuted),
    [colors.text, colors.textMuted],
  );

  return (
    <View style={styles.wrapper}>
      <View
        style={{
          height: size * 0.68,
          width: size * 0.68,
          borderRadius: size,
          overflow: "hidden",
          alignItems: "center",
        }}
      >
        <Image
          accessibilityLabel="Taskara mascot"
          source={require("../../assets/logo.png")}
          style={{ width: size, height: size, flexShrink: 0 }}
        />
      </View>
      <Text style={styles.title}>Taskara</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function createStyles(text: string, textMuted: string) {
  return StyleSheet.create({
    wrapper: {
      alignItems: "center",
      gap: spacing.xs,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 30,
      color: text,
      letterSpacing: 0.4,
    },
    subtitle: {
      fontFamily: fonts.body,
      color: textMuted,
      fontSize: 14,
    },
  });
}
