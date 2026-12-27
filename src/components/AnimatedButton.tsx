import { PropsWithChildren, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { useAppTheme } from "../context/ThemeContext";
import { fonts, radius, spacing, sizes } from "../theme";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface AnimatedButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

function getVariantStyle(
  variant: ButtonVariant,
  colors: {
    danger: string;
    primary: string;
    secondary: string;
    text: string;
  },
) {
  switch (variant) {
    case "secondary":
      return {
        backgroundColor: colors.secondary,
        textColor: "#FFFFFF",
      };
    case "ghost":
      return {
        backgroundColor: "transparent",
        textColor: colors.text,
      };
    case "danger":
      return {
        backgroundColor: colors.danger,
        textColor: "#FFFFFF",
      };
    default:
      return {
        backgroundColor: colors.primary,
        textColor: "#FFFFFF",
      };
  }
}

export function AnimatedButton({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
}: PropsWithChildren<AnimatedButtonProps>) {
  const { colors, dark, haptics, reduced } = useAppTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const stylesForVariant = getVariantStyle(variant, colors);
  if (dark && variant !== "ghost") stylesForVariant.textColor = "#191620";

  const animate = (to: number) => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: to,
      friction: 6,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => animate(0.97)}
      onPressOut={() => animate(1)}
      onPress={async () => {
        if (disabled || loading) {
          return;
        }
        if (haptics)
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => {},
          );
        onPress();
      }}
      disabled={disabled || loading}
      style={style}
    >
      <Animated.View
        style={[
          buttonStyles.button,
          {
            transform: [{ scale }],
            backgroundColor: stylesForVariant.backgroundColor,
          },
          disabled ? buttonStyles.disabled : null,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={stylesForVariant.textColor} />
        ) : (
          <Text
            style={[buttonStyles.label, { color: stylesForVariant.textColor }]}
          >
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

const buttonStyles = StyleSheet.create({
  button: {
    minHeight: sizes.button,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: fonts.bodyStrong,
    fontSize: sizes.body,
    textAlign: "center",
  },
  disabled: {
    opacity: sizes.disabledOpacity,
  },
});
