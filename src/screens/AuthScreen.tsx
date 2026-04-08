import { useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../context/AuthContext";
import { colors, fonts, gradients, radius, shadow, spacing } from "../theme";
import { authSchema, getValidationMessage } from "../utils/validation";
import { AnimatedButton } from "../components/AnimatedButton";
import { LogoMark } from "../components/LogoMark";
import { ScreenContainer } from "../components/ScreenContainer";

function AuthCard() {
  const { signIn, signUp, authLoading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 7,
      useNativeDriver: true,
    }).start();
  }, [enterAnim]);

  const isCompact = width < 520;

  const onSubmit = async () => {
    setError(null);
    setSuccess(null);

    try {
      authSchema.parse({ email, password });
      if (mode === "login") {
        await signIn(email.trim(), password);
        setSuccess("Welcome back. Syncing your workspace...");
      } else {
        await signUp(email.trim(), password);
        setSuccess("Account created. Preparing your planner...");
      }
    } catch (submitError) {
      setError(getValidationMessage(submitError));
    }
  };

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.hero}>
        <LogoMark subtitle="Plan beautifully, focus deeply." />
      </View>

      <Animated.View
        style={[
          styles.cardWrapper,
          {
            transform: [
              { scale: enterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
              { translateY: enterAnim.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) },
            ],
            opacity: enterAnim,
            maxWidth: 560,
            alignSelf: "center",
          },
        ]}
      >
        <LinearGradient colors={gradients.card} style={[styles.card, shadow]}>
          <View style={styles.modeSwitch}>
            <AnimatedButton
              label="Login"
              onPress={() => setMode("login")}
              variant={mode === "login" ? "primary" : "ghost"}
              style={styles.switchButton}
            />
            <AnimatedButton
              label="Sign Up"
              onPress={() => setMode("signup")}
              variant={mode === "signup" ? "secondary" : "ghost"}
              style={styles.switchButton}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              secureTextEntry
              placeholder="At least 8 characters"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}

          <AnimatedButton
            label={mode === "login" ? "Enter Tasakara" : "Create Account"}
            onPress={onSubmit}
            loading={authLoading}
          />
        </LinearGradient>
      </Animated.View>

      {!isCompact ? (
        <Text style={styles.footer}>Realtime tasks, reminders, and pomodoro sessions across web + Android.</Text>
      ) : null}
    </ScreenContainer>
  );
}

export function AuthScreen() {
  return <AuthCard />;
}

const styles = StyleSheet.create({
  hero: {
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  cardWrapper: {
    width: "100%",
    flex: 1,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modeSwitch: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  switchButton: {
    flex: 1,
  },
  inputGroup: {
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.bodyStrong,
    color: colors.textMuted,
    fontSize: 13,
  },
  input: {
    borderRadius: radius.md,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.body,
    color: colors.text,
    backgroundColor: colors.card,
    fontSize: 16,
  },
  error: {
    fontFamily: fonts.bodyStrong,
    color: colors.danger,
    fontSize: 14,
  },
  success: {
    fontFamily: fonts.bodyStrong,
    color: colors.success,
    fontSize: 14,
  },
  footer: {
    textAlign: "center",
    marginTop: spacing.md,
    color: colors.textMuted,
    fontFamily: fonts.body,
    fontSize: 13,
  },
});
