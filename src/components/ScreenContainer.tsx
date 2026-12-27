import { SafeAreaView } from "react-native-safe-area-context";
import { PropsWithChildren } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTheme } from "../context/ThemeContext";
import { spacing } from "../theme";

interface ScreenContainerProps extends PropsWithChildren {
  scroll?: boolean;
  scrollRef?: React.RefObject<ScrollView | null>;
  contentStyle?: ViewStyle;
}

export function ScreenContainer({
  children,
  scroll = true,
  scrollRef,
  contentStyle,
}: ScreenContainerProps) {
  const { gradients } = useAppTheme();

  const content = (
    <View style={[styles.content, !scroll && { flex: 1 }, contentStyle]}>
      {children}
    </View>
  );

  return (
    <LinearGradient colors={gradients.hero} style={styles.gradient}>
      <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
          style={styles.safe}
        >
          {scroll ? (
            <ScrollView
              ref={scrollRef}
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
            >
              {content}
            </ScrollView>
          ) : (
            content
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    paddingBottom: spacing.xl,
  },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 780,
    alignSelf: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
});
