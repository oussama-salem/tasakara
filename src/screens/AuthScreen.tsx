import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { fonts, radius, shadow, spacing } from "../theme";
import {
  authSchema,
  forgotPasswordSchema,
  getValidationMessage,
  signupSchema,
} from "../utils/validation";
import { AnimatedButton } from "../components/AnimatedButton";
import { LogoMark } from "../components/LogoMark";
import { ScreenContainer } from "../components/ScreenContainer";
import { UserGender } from "../types";

function AuthCard() {
  const { signIn, signUp, resetPassword, authLoading, openLocalPlanner } =
    useAuth();
  const { colors, gradients, reduced } = useAppTheme();
  const styles = useMemo(
    () =>
      createStyles({
        border: colors.border,
        card: colors.card,
        cardSoft: colors.cardSoft,
        danger: colors.danger,
        primary: colors.primary,
        primaryDark: colors.primaryDark,
        success: colors.success,
        text: colors.text,
        textMuted: colors.textMuted,
      }),
    [
      colors.border,
      colors.card,
      colors.cardSoft,
      colors.danger,
      colors.primary,
      colors.primaryDark,
      colors.success,
      colors.text,
      colors.textMuted,
    ],
  );

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [visible, toggle] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [gender, setGender] = useState<UserGender>("female");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      enterAnim.setValue(1);
      return;
    }
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 7,
      useNativeDriver: true,
    }).start();
  }, [enterAnim, reduced]);

  useEffect(() => {
    setError(null);
    setSuccess(null);
    setShowForgotPassword(false);
    toggle(false);
    setPassword("");
    setConfirmPassword("");
  }, [mode]);

  const isCompact = width < 520;

  const onSubmit = async () => {
    setError(null);
    setSuccess(null);

    try {
      if (mode === "login") {
        authSchema.parse({ email, password });
        await signIn(email.trim(), password);
        setSuccess("Welcome back. Syncing your workspace...");
        return;
      }

      signupSchema.parse({
        username,
        email,
        password,
        confirmPassword,
        gender,
      });

      await signUp({
        username: username.trim(),
        email: email.trim(),
        password,
        gender,
      });
      setSuccess("Account created. Preparing your planner...");
    } catch (submitError) {
      setError(getValidationMessage(submitError));
    }
  };

  const onSendResetEmail = async () => {
    setError(null);
    setSuccess(null);

    try {
      forgotPasswordSchema.parse({ email: forgotEmail });
      await resetPassword(forgotEmail.trim());
      setSuccess("Password reset email sent. Please check your inbox.");
      setShowForgotPassword(false);
    } catch (submitError) {
      setError(getValidationMessage(submitError));
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.hero}>
        <LogoMark subtitle="One small step at a time." />
      </View>

      <Animated.View
        style={[
          styles.cardWrapper,
          {
            transform: [
              {
                scale: enterAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.94, 1],
                }),
              },
              {
                translateY: enterAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [26, 0],
                }),
              },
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

          {mode === "signup" ? (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                autoCapitalize="words"
                placeholder="Your name"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                value={username}
                onChangeText={setUsername}
              />
            </View>
          ) : null}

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
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text style={styles.label}>Password</Text>
              <Pressable
                accessibilityRole="button"
                hitSlop={10}
                onPress={() => toggle(!visible)}
              >
                <Text style={styles.forgotPassword}>
                  {visible ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>
            <TextInput
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={
                mode === "signup"
                  ? "8+ chars, upper/lower, number"
                  : "Your password"
              }
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {mode === "signup" ? (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Repeat Password</Text>
                <TextInput
                  secureTextEntry={!visible}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Re-enter password"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Gender</Text>
                <View style={styles.genderRow}>
                  <Pressable
                    onPress={() => setGender("female")}
                    style={[
                      styles.genderOption,
                      gender === "female" ? styles.genderOptionSelected : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderOptionLabel,
                        gender === "female"
                          ? styles.genderOptionLabelSelected
                          : null,
                      ]}
                    >
                      Female
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setGender("male")}
                    style={[
                      styles.genderOption,
                      gender === "male" ? styles.genderOptionSelected : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderOptionLabel,
                        gender === "male"
                          ? styles.genderOptionLabelSelected
                          : null,
                      ]}
                    >
                      Male
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : null}

          {mode === "login" ? (
            <Pressable
              onPress={() => {
                setShowForgotPassword((current) => !current);
                setForgotEmail(email.trim());
                setError(null);
                setSuccess(null);
              }}
            >
              <Text style={styles.forgotPassword}>Forgot Password?</Text>
            </Pressable>
          ) : null}

          {mode === "login" && showForgotPassword ? (
            <View style={styles.forgotContainer}>
              <Text style={styles.label}>Reset Email</Text>
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
              <AnimatedButton
                label="Send Reset Email"
                variant="secondary"
                onPress={onSendResetEmail}
                loading={authLoading}
              />
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}

          <AnimatedButton
            label={mode === "login" ? "Enter Tasakara" : "Create Account"}
            onPress={onSubmit}
            loading={authLoading}
          />
          {mode === "login" && !showForgotPassword && (
            <>
              <AnimatedButton
                label="Use on this device"
                variant="ghost"
                disabled={authLoading}
                onPress={() =>
                  openLocalPlanner().catch((e) => setError(e.message))
                }
              />
              <Text style={[styles.label, { textAlign: "center" }]}>
                Device-only plans stay here until you erase them or sign out.
              </Text>
            </>
          )}
        </LinearGradient>
      </Animated.View>

      {!isCompact ? (
        <Text style={styles.footer}>
          Realtime tasks, reminders, and pomodoro sessions across web + Android.
        </Text>
      ) : null}
    </ScreenContainer>
  );
}

export function AuthScreen() {
  return <AuthCard />;
}

function createStyles(colors: {
  border: string;
  card: string;
  cardSoft: string;
  danger: string;
  primary: string;
  primaryDark: string;
  success: string;
  text: string;
  textMuted: string;
}) {
  return StyleSheet.create({
    hero: {
      alignItems: "center",
      marginTop: spacing.xs,
      marginBottom: 0,
    },
    cardWrapper: {
      width: "100%",
      flex: 1,
    },
    card: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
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
    forgotPassword: {
      fontFamily: fonts.bodyStrong,
      color: colors.primaryDark,
      fontSize: 13,
      textAlign: "right",
    },
    forgotContainer: {
      gap: spacing.xs,
      padding: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardSoft,
    },
    genderRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    genderOption: {
      flex: 1,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.xs,
      alignItems: "center",
      backgroundColor: colors.cardSoft,
    },
    genderOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.cardSoft,
      opacity: 0.85,
    },
    genderOptionLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    genderOptionLabelSelected: {
      color: colors.primaryDark,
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
}
