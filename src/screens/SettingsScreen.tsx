import { useEffect, useState } from "react";
import { Alert, Pressable, View, Linking, Platform } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { usePomodoro } from "../hooks/usePomodoro";
import { useUserProfile } from "../hooks/useUserProfile";
import { usePlanner } from "../context/PlannerContext";
import { requestNotificationPermissions } from "../services/notificationService";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { Label, Field, Choices, row, Toggle } from "../components/Controls";
import {
  getValidationMessage,
  updatePasswordSchema,
} from "../utils/validation";

import config from "../../app.json";

export function SettingsScreen() {
  const {
    user,
    local,
    signOutUser,
    verify,
    deleteAccount,
    changePassword,
    authLoading,
  } = useAuth();
  const { settings, update, device, deviceUpdate } = useUserSettings();
  const { settings: pom, updateSettings } = usePomodoro();
  const { profile, updateUsername } = useUserProfile(user?.uid, user?.email);
  const { colors, themeKey, themeOptions, setTheme, fr } = useAppTheme();
  const [name, setName] = useState(profile.username);
  const [current, old] = useState(""),
    [password, next] = useState("");
  const [about, show] = useState(false);
  const store = usePlanner();
  useEffect(() => setName(profile.username), [profile.username]);
  function run(promise: Promise<unknown>, message?: string) {
    void promise
      .then(() => {
        if (message) Alert.alert("Tasakara", message);
      })
      .catch((e) => Alert.alert("Tasakara", getValidationMessage(e)));
  }
  function confirm(
    title: string,
    message: string,
    action: () => Promise<void>,
  ) {
    if (Platform.OS === "web") {
      if (window.confirm(title + " " + message)) run(action());
      return;
    }
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", style: "destructive", onPress: () => run(action()) },
    ]);
  }
  async function alerts(enabled: boolean) {
    if (enabled && !(await requestNotificationPermissions())) {
      await update({ remindersEnabled: false });
      Alert.alert(
        "Alerts blocked",
        "Allow notifications in device settings.",
        Platform.OS === "web"
          ? undefined
          : [
              { text: "Cancel" },
              {
                text: "Open settings",
                onPress: () => run(Linking.openSettings()),
              },
            ],
      );
      return;
    }
    await update({ remindersEnabled: enabled });
  }
  async function saveName() {
    if (name.trim().length < 2 || name.trim().length > 40)
      throw Error("Use 2–40 characters.");
    await updateUsername(name.trim());
  }
  async function change() {
    updatePasswordSchema.parse({ password });
    await changePassword(password, current);
    old("");
    next("");
  }
  return (
    <ScreenContainer>
      <Label big>{fr ? "Réglages" : "Settings"}</Label>
      <GlassCard>
        <Label title>{fr ? "Profil" : "Profile"}</Label>
        <Label muted>
          {local
            ? fr
              ? "Sur cet appareil uniquement"
              : "Device only · no cloud sync"
            : user?.email}
        </Label>
        <Field
          label={fr ? "Nom" : "Username"}
          value={name}
          onChangeText={setName}
        />
        <AnimatedButton
          label={fr ? "Enregistrer" : "Save name"}
          variant="ghost"
          onPress={() => run(saveName(), "Name saved.")}
        />
      </GlassCard>
      <GlassCard>
        <Label title>{fr ? "Apparence" : "Appearance"}</Label>
        <Choices
          values={["system", "light", "dark"] as const}
          value={device.appearance}
          onChange={(appearance) => run(deviceUpdate({ appearance }))}
        />
        <View style={row}>
          {themeOptions.map((o) => (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.key === themeKey }}
              onPress={() => run(setTheme(o.key))}
              style={[
                row,
                {
                  flexGrow: 1,
                  borderRadius: 18,
                  padding: 13,
                  borderWidth: 1,
                  backgroundColor:
                    themeKey === o.key ? colors.backgroundAlt : colors.card,
                  borderColor:
                    themeKey === o.key ? colors.primary : colors.border,
                },
              ]}
            >
              <View
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: 10,
                  backgroundColor: o.color,
                }}
              />
              <Label muted>{o.label}</Label>
            </Pressable>
          ))}
        </View>
        <Label muted>
          {fr
            ? "Langue de navigation et accueil"
            : "Navigation & home language"}
        </Label>
        <Choices
          values={["English", "Français"] as const}
          value={device.language}
          onChange={(language) => run(deviceUpdate({ language }))}
        />
      </GlassCard>
      <GlassCard>
        <Label title>{fr ? "Préférences" : "Preferences"}</Label>
        <Label muted>Default priority</Label>
        <Choices
          values={["low", "medium", "high"] as const}
          value={settings.defaultPriority}
          onChange={(defaultPriority) => run(update({ defaultPriority }))}
        />
        <Toggle
          label="Notifications"
          value={settings.remindersEnabled}
          onChange={(v) => run(alerts(v))}
        />
        {settings.remindersEnabled && (
          <>
            <Toggle
              label="Show task titles in alerts"
              value={device.showTitles}
              onChange={(showTitles) => run(deviceUpdate({ showTitles }))}
            />
            <Toggle
              label="Focus timer alerts"
              value={pom.notificationsEnabled}
              onChange={(notificationsEnabled) =>
                run(updateSettings({ notificationsEnabled }))
              }
            />
            <Toggle
              label="Alert sound"
              value={device.sound}
              onChange={(sound) => run(deviceUpdate({ sound }))}
            />
            {Platform.OS !== "web" && (
              <AnimatedButton
                label="Device notification settings"
                variant="ghost"
                onPress={() => run(Linking.openSettings())}
              />
            )}
          </>
        )}
        <Toggle
          label="Haptics & vibration"
          value={device.haptics}
          onChange={(haptics) => run(deviceUpdate({ haptics }))}
        />
        <Toggle
          label="Motivation & check-ins"
          value={settings.motivationalMode}
          onChange={(motivationalMode) => run(update({ motivationalMode }))}
        />
      </GlassCard>
      <GlassCard>
        <Label title>{fr ? "Confidentialité" : "Privacy"}</Label>
        <Toggle
          label="Show period & cycle tracker"
          value={!!settings.showPeriod}
          onChange={(showPeriod) => run(update({ showPeriod }))}
        />
        <Label muted>
          Hiding the tracker keeps your history. Use Reset in Cycle to erase it.
        </Label>
        {settings.showPeriod && (
          <Label muted>
            Choose reminder days and time in Cycle. Alerts hide cycle details.
          </Label>
        )}
        <Label muted>
          {local
            ? "Signing out erases this device-only planner."
            : store.current.pending.length + " changes waiting to sync"}
        </Label>
        {!local && (
          <AnimatedButton
            label="Clear cache & sign out"
            variant="ghost"
            onPress={() =>
              confirm(
                "Clear device cache?",
                "Synced data will remain online. This clears device settings and active timers.",
                async () => {
                  await store.clear();
                  await signOutUser();
                },
              )
            }
          />
        )}
      </GlassCard>
      {!local && (
        <GlassCard>
          <Label title>Account security</Label>
          <AnimatedButton
            label="Send verification email"
            loading={authLoading}
            variant="ghost"
            onPress={() => run(verify(), "Check your inbox.")}
          />
          <Field
            label="Current password"
            secureTextEntry
            autoCapitalize="none"
            value={current}
            onChangeText={old}
          />
          <Field
            label="New password"
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={next}
          />
          <AnimatedButton
            label="Update password"
            loading={authLoading}
            disabled={!current || !password}
            onPress={() => run(change(), "Password updated.")}
          />
          <Label muted>
            To delete your account, enter your current password above. Sync all
            changes first.
          </Label>
          <AnimatedButton
            label="Delete account"
            variant="danger"
            disabled={
              !current ||
              !store.connected ||
              !!store.current.pending.length ||
              authLoading
            }
            onPress={() =>
              confirm(
                "Permanently delete your account?",
                "This removes your sign-in and all Tasakara data. This cannot be undone.",
                () => deleteAccount(current),
              )
            }
          />
        </GlassCard>
      )}
      <AnimatedButton
        label={"About Tasakara · " + config.expo.version}
        variant="ghost"
        onPress={() => show(!about)}
      />
      {about && (
        <GlassCard>
          <Label title>Tasakara</Label>
          <Label muted>
            A planner for tasks, focus and optional cycle tracking. Your device
            settings stay here. Tasks and timers work offline.
          </Label>
        </GlassCard>
      )}
      <AnimatedButton
        label={local ? "Erase local planner & sign out" : "Sign out"}
        variant="danger"
        loading={authLoading}
        onPress={() =>
          local
            ? confirm(
                "Erase device-only data?",
                "All tasks, timers, settings and cycle records on this local plan will be permanently removed.",
                signOutUser,
              )
            : run(signOutUser())
        }
      />
    </ScreenContainer>
  );
}
