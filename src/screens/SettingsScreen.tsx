import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { usePomodoro } from "../hooks/usePomodoro";
import { requestNotificationPermissions } from "../services/notificationService";
import { colors, fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskPriority } from "../types";

const priorities: TaskPriority[] = ["low", "medium", "high"];

export function SettingsScreen() {
  const { user, signOutUser } = useAuth();
  const { settings, update } = useUserSettings(user?.uid);
  const { settings: pomodoroSettings, updateSettings } = usePomodoro(user?.uid);
  const [status, setStatus] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const updateToggle = async (field: "remindersEnabled" | "motivationalMode", value: boolean) => {
    try {
      await update({ [field]: value });
      setStatus("Settings synced.");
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

  return (
    <ScreenContainer>
      <GlassCard>
        <Text style={styles.title}>Profile</Text>
        <Text style={styles.value}>{user?.email}</Text>
      </GlassCard>

      <GlassCard>
        <Text style={styles.title}>Preferences</Text>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.label}>Reminders</Text>
            <Text style={styles.hint}>Task notifications on this device</Text>
          </View>
          <Switch
            value={settings.remindersEnabled}
            onValueChange={(value) => updateToggle("remindersEnabled", value)}
            thumbColor={colors.card}
            trackColor={{ true: colors.primary, false: "#D8C7BA" }}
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
            trackColor={{ true: colors.secondary, false: "#D8C7BA" }}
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
        <Text style={styles.title}>Device & Focus</Text>
        <Text style={styles.hint}>
          Pomodoro notifications: {pomodoroSettings.notificationsEnabled ? "Enabled" : "Disabled"}
        </Text>
        <AnimatedButton
          label="Enable Notifications"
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

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 24,
  },
  value: {
    fontFamily: fonts.bodyStrong,
    fontSize: 16,
    color: colors.textMuted,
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
  status: {
    textAlign: "center",
    color: colors.secondary,
    fontFamily: fonts.bodyStrong,
  },
});
