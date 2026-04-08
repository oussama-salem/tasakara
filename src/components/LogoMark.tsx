import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts, spacing } from "../theme";

interface LogoMarkProps {
  size?: number;
  subtitle?: string;
}

export function LogoMark({ size = 78, subtitle }: LogoMarkProps) {
  return (
    <View style={styles.wrapper}>
      <Image source={require("../../assets/logo.png")} style={{ width: size, height: size }} />
      <Text style={styles.title}>Tasakara</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    gap: spacing.xs,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 30,
    color: colors.text,
    letterSpacing: 0.4,
  },
  subtitle: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 14,
  },
});
