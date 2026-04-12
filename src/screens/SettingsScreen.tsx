import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { usePomodoro } from "../hooks/usePomodoro";
import { useUserProfile } from "../hooks/useUserProfile";
import { requestNotificationPermissions } from "../services/notificationService";
import { fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskPriority } from "../types";
import { getValidationMessage, updatePasswordSchema } from "../utils/validation";

const priorities: TaskPriority[] = ["low", "medium", "high"];

export function SettingsScreen() {
  const { user, signOutUser, changePassword } = useAuth();
  const { settings, update } = useUserSettings(user?.uid);
  const { profile, updateUsername } = useUserProfile(user?.uid, user?.email);
  const { settings: pomodoroSettings, updateSettings } = usePomodoro(user?.uid);
  const { colors, themeKey, themeOptions, setTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [status, setStatus] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [newPassword, setNewPassword] = useState("");
  const [updatingUsername, setUpdatingUsername] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setUsernameInput(profile.username);
  }, [profile.username]);

  const updateToggle = async (field: "remindersEnabled" | "motivationalMode", value: boolean) => {
    try {
      if (field === "remindersEnabled" && value) {
        const granted = await requestNotificationPermissions();
        if (!granted) {
          await update({ remindersEnabled: false });
          setStatus("Notification permission denied. Enable it from system settings.");
          return;
        }
      }
      await update({ [field]: value });
      if (field === "remindersEnabled") {
        setStatus(value ? "Notifications enabled." : "Notifications disabled.");
      } else {
        setStatus("Settings synced.");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update settings.");
    }
  };

  const updatePriority = async (defaultPriority: TaskPriority) => {
    try {
      await update({ defaultPriority });
      setStatus("Default priority updated.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update priority.");
    }
  };

  const saveUsername = async () => {
    setUpdatingUsername(true);
    setStatus(null);
    try {
      const value = usernameInput.trim();
      if (value.length < 2 || value.length > 40) {
        throw new Error("Username must be between 2 and 40 characters.");
      }
      await updateUsername(value);
      setStatus("Username updated.");
    } catch (error) {
      setStatus(getValidationMessage(error));
    } finally {
      setUpdatingUsername(false);
    }
  };

  const savePassword = async () => {
    setChangingPassword(true);
    setStatus(null);
    try {
      updatePasswordSchema.parse({ password: newPassword });
      await changePassword(newPassword);
      setNewPassword("");
      setStatus("Password updated successfully.");
    } catch (error) {
      setStatus(getValidationMessage(error));
    } finally {
      setChangingPassword(false);
    }
  };

  const applyTheme = async (nextTheme: typeof themeKey) => {
    try {
      await setTheme(nextTheme);
      setStatus("Theme updated across your app.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update theme.");
    }
  };

  return (
    <ScreenContainer>
      <GlassCard>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>Username</Text>
          <Text style={styles.profileValue}>{profile.username || "Not set"}</Text>
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>Email</Text>
          <Text style={styles.profileValue}>{profile.email || user?.email || "-"}</Text>
        </View>
        <View style={styles.profileRow}>
          <Text style={styles.profileLabel}>Gender</Text>
          <Text style={styles.profileValue}>{profile.gender === "female" ? "Female" : "Male"}</Text>
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.title}>Preferences</Text>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.label}>Notifications</Text>
            <Text style={styles.hint}>Task, inactivity, and smart alerts on this device</Text>
          </View>
          <Switch
            value={settings.remindersEnabled}
            onValueChange={(value) => updateToggle("remindersEnabled", value)}
            thumbColor={colors.card}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.label}>Motivational Mode</Text>
            <Text style={styles.hint}>Show extra encouragement in focus flow</Text>
          </View>
          <Switch
            value={settings.motivationalMode}
            onValueChange={(value) => updateToggle("motivationalMode", value)}
            thumbColor={colors.card}
            trackColor={{ true: colors.secondary, false: colors.border }}
          />
        </View>

        <View style={styles.priorityGroup}>
          <Text style={styles.label}>Default Priority</Text>
          <View style={styles.priorityRow}>
            {priorities.map((priority) => (
              <AnimatedButton
                key={priority}
                label={priority.toUpperCase()}
                onPress={() => updatePriority(priority)}
                variant={settings.defaultPriority === priority ? "primary" : "ghost"}
                style={styles.priorityButton}
              />
            ))}
          </View>
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.title}>Theme Customization</Text>
        <Text style={styles.hint}>Choose a color mood for the whole app.</Text>
        <View style={styles.themeGrid}>
          {themeOptions.map((option) => {
            const selected = option.key === themeKey;
            return (
              <Pressable
                key={option.key}
                onPress={() => applyTheme(option.key)}
                style={[
                  styles.themeOption,
                  { borderColor: option.color },
                  selected ? styles.themeOptionSelected : null,
                ]}
              >
                <View style={[styles.themeDot, { backgroundColor: option.color }]} />
                <Text style={styles.themeLabel}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.title}>Account Security</Text>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Change Username</Text>
          <TextInput
            value={usernameInput}
            onChangeText={setUsernameInput}
            placeholder="Your username"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <AnimatedButton
            label="Save Username"
            variant="secondary"
            onPress={saveUsername}
            loading={updatingUsername}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Change Password</Text>
          <TextInput
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="8+ chars, upper/lowercase, number"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <AnimatedButton
            label="Update Password"
            variant="secondary"
            onPress={savePassword}
            loading={changingPassword}
          />
          <Text style={styles.hint}>If prompted, sign out and log back in before retrying.</Text>
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.title}>Device & Focus</Text>
        <Text style={styles.hint}>
          Pomodoro notifications: {pomodoroSettings.notificationsEnabled ? "Enabled" : "Disabled"}
        </Text>
        <AnimatedButton
          label="Enable Pomodoro Alerts"
          onPress={async () => {
            const granted = await requestNotificationPermissions();
            await updateSettings({ notificationsEnabled: granted });
            setStatus(granted ? "Notifications enabled." : "Notification permission denied.");
          }}
        />
      </GlassCard>

      <AnimatedButton
        label="Sign Out"
        variant="danger"
        loading={signingOut}
        onPress={async () => {
          setSigningOut(true);
          try {
            await signOutUser();
          } finally {
            setSigningOut(false);
          }
        }}
      />

      {status ? <Text style={styles.status}>{status}</Text> : null}
    </ScreenContainer>
  );
}

function createStyles(colors: {
  backgroundAlt: string;
  border: string;
  card: string;
  text: string;
  textMuted: string;
}) {
  return StyleSheet.create({
    title: {
      fontFamily: fonts.heading,
      color: colors.text,
      fontSize: 24,
    },
    profileRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.xs,
      gap: spacing.sm,
    },
    profileLabel: {
      fontFamily: fonts.bodyStrong,
      fontSize: 14,
      color: colors.textMuted,
    },
    profileValue: {
      flex: 1,
      textAlign: "right",
      fontFamily: fonts.bodyStrong,
      fontSize: 15,
      color: colors.text,
    },
    toggleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.sm,
    },
    toggleText: {
      flex: 1,
      gap: 4,
      marginRight: spacing.sm,
    },
    label: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 15,
    },
    hint: {
      fontFamily: fonts.body,
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    priorityGroup: {
      gap: spacing.xs,
    },
    priorityRow: {
      flexDirection: "row",
      gap: spacing.xs,
    },
    priorityButton: {
      flex: 1,
      borderRadius: radius.full,
    },
    fieldGroup: {
      gap: spacing.xs,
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
    themeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    themeOption: {
      width: "48%",
      borderWidth: 1,
      borderRadius: radius.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      backgroundColor: colors.card,
    },
    themeOptionSelected: {
      backgroundColor: colors.backgroundAlt,
    },
    themeDot: {
      width: 14,
      height: 14,
      borderRadius: radius.full,
    },
    themeLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 14,
    },
    status: {
      textAlign: "center",
      color: colors.text,
      fontFamily: fonts.bodyStrong,
      lineHeight: 20,
    },
  });
}
