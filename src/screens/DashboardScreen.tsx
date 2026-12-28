import { WeekAgenda } from "../components/WeekAgenda";
import { Orbit } from "../components/Orbit";
import { GymPlan } from "./GymPlan";
import { useEffect, useRef, useState } from "react";
import { Animated, View, Text, Pressable, Image } from "react-native";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { format } from "date-fns";
import { fr as french } from "date-fns/locale/fr";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";
import { useAppTheme } from "../context/ThemeContext";
import { useTasks } from "../hooks/useTasks";
import { usePomodoro } from "../hooks/usePomodoro";
import { useNow } from "../hooks/useNow";
import { useUserProfile } from "../hooks/useUserProfile";
import { useUserSettings } from "../hooks/useUserSettings";
import { focusMinutes } from "../services/pomodoroService";
import {
  combineDateAndTime,
  formatDateLabel,
  formatDuration,
} from "../utils/date";
import { left } from "../utils/timer";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { Label, row } from "../components/Controls";
import { TaskEditorModal } from "../components/TaskEditorModal";
import { fonts, radius } from "../theme";

export function DashboardScreen() {
  const { user, local } = useAuth(),
    store = usePlanner(),
    { colors, gradients, fr, duration } = useAppTheme();
  const { profile } = useUserProfile(user?.uid, user?.email),
    { settings } = useUserSettings();
  const nav = useNavigation<
    NavigationProp<{
      Tasks: undefined;
      Focus: undefined;
    }>
  >();
  const { tasks, create, incompleteCount, completedCount } = useTasks(),
    { sessions } = usePomodoro();
  const [gym, showGym] = useState(false);
  const [editor, open] = useState<string | null>(null);
  const now = useNow(store.timer.phase === "running" ? 1000 : 30000);
  const today = format(now, "yyyy-MM-dd"),
    due = tasks.filter((t) => t.date === today),
    done = due.filter((t) => t.completed).length;
  const remaining = tasks.filter((t) => !t.completed);
  const overdue = remaining.filter(
    (t) => (combineDateAndTime(t.date, t.time) ?? Infinity) < now,
  );
  const lateIds = new Set(overdue.map((t) => t.id));
  const next = remaining.filter((t) => t.date > today);
  const percent = due.length ? Math.round((100 * done) / due.length) : 0;
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(progress, {
      toValue: percent,
      duration: duration * 2,
      useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [percent, progress, duration]);
  const queued = store.current.pending.length;
  const sync = local
    ? fr
      ? "Sur cet appareil"
      : "On this device"
    : store.failed
      ? "Sync failed · retry"
      : (store.connected
          ? queued
            ? "Syncing"
            : store.current.known
              ? "Synced"
              : "Connecting"
          : "Offline") + (queued ? " · " + queued + " pending" : "");
  const greeting = fr
    ? "Bonjour"
    : new Date(now).getHours() < 12
      ? "Good morning"
      : new Date(now).getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  return (
    <ScreenContainer>
      <View style={[row, { justifyContent: "space-between" }]}>
        <View style={[row, { gap: 6 }]}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 20,
              overflow: "hidden",
              alignItems: "center",
            }}
          >
            <Image
              source={require("../../assets/logo.png")}
              style={{ width: 48, height: 48, flexShrink: 0 }}
            />
          </View>
          <Label title>Taskara</Label>
        </View>
        <Pressable
          onPress={store.retry}
          disabled={!store.failed}
          style={[
            row,
            { backgroundColor: colors.card, padding: 9, borderRadius: 24 },
          ]}
        >
          <Ionicons
            name={
              local
                ? "phone-portrait-outline"
                : store.connected && !store.failed
                  ? "cloud-done-outline"
                  : "cloud-offline-outline"
            }
            size={16}
            color={colors.primaryDark}
          />
          <Label muted>{sync}</Label>
        </Pressable>
      </View>
      <View style={[row, { flexWrap: "nowrap" }]}>
        <View style={{ flex: 1 }}>
          <Label muted>
            {format(now, "EEEE, d MMMM", { locale: fr ? french : undefined })}
          </Label>
          <Label big>
            {greeting}
            {profile.username !== "Planner" ? ", " + profile.username : ""}
          </Label>
        </View>
        <Orbit size={76} />
      </View>
      <GlassCard>
        <View style={[row, { justifyContent: "space-between" }]}>
          <Label title>{fr ? "Aujourd’hui" : "Today"}</Label>
          <Text
            style={{
              color: colors.primaryDark,
              fontFamily: fonts.heading,
              fontSize: 20,
            }}
          >
            {percent}%
          </Text>
        </View>
        <View
          style={{
            height: 10,
            borderRadius: 8,
            backgroundColor: colors.backgroundAlt,
            overflow: "hidden",
          }}
        >
          <Animated.View
            style={{
              height: 10,
              borderRadius: 8,
              backgroundColor: colors.primary,
              width: progress.interpolate({
                inputRange: [0, 100],
                outputRange: ["0%", "100%"],
              }),
            }}
          />
        </View>
        <Label muted>
          {fr
            ? done + " sur " + due.length + " terminées"
            : done + " of " + due.length + " tasks done"}{" "}
          · {focusMinutes(sessions, now)} min {fr ? "de travail" : "focused"}
        </Label>
        {settings.motivationalMode && (
          <Label>
            {due.length && done === due.length
              ? fr
                ? "Bravo pour aujourd’hui !"
                : "Everything due today is done."
              : fr
                ? "Choisissez votre prochaine étape."
                : due.length
                  ? "One task at a time."
                  : "What would make today a good day?"}
          </Label>
        )}
        <View style={row}>
          <AnimatedButton
            label={fr ? "+ Tâche" : "+ Add task"}
            style={{ flexGrow: 1 }}
            onPress={() => open("")}
          />
          <AnimatedButton
            label={fr ? "Mes tâches" : "My tasks"}
            variant="ghost"
            onPress={() => nav.navigate("Tasks")}
          />
        </View>
      </GlassCard>
      <Pressable
        onPress={() => nav.navigate("Focus")}
        accessibilityRole="button"
      >
        <LinearGradient
          colors={gradients.assistant}
          style={[
            row,
            {
              borderRadius: radius.lg,
              borderColor: colors.border,
              borderWidth: 1,
              padding: 16,
            },
          ]}
        >
          <Ionicons name="timer-outline" color={colors.secondary} size={32} />
          <View style={{ flex: 1 }}>
            <Label>
              {store.timer.mode === "work" ? "Focus" : fr ? "Pause" : "Break"} ·{" "}
              {formatDuration(Math.ceil(left(store.timer, now) / 1000))}
            </Label>
            <Label muted>
              {store.timer.phase === "idle"
                ? fr
                  ? "Ouvrir le minuteur"
                  : "Open timer"
                : store.timer.phase}
            </Label>
          </View>
          <Ionicons name="chevron-forward" color={colors.text} size={20} />
        </LinearGradient>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => showGym(true)}
        style={[
          row,
          {
            flexWrap: "nowrap",
            borderRadius: radius.lg,
            borderColor: colors.border,
            borderWidth: 1,
            backgroundColor: colors.card,
            padding: 16,
          },
        ]}
      >
        <Ionicons name="barbell-outline" color={colors.primary} size={32} />
        <View style={{ flex: 1 }}>
          <Label>{fr ? "Programme de sport" : "Gym plan"}</Label>
          <Label muted>
            {fr ? "Corps entier · 3 jours" : "Full body · 3 days a week"}
          </Label>
        </View>
        <Ionicons name="chevron-forward" color={colors.text} size={20} />
      </Pressable>
      {gym && (
        <GymPlan
          close={() => showGym(false)}
          viewTasks={() => {
            showGym(false);
            nav.navigate("Tasks");
          }}
        />
      )}
      <WeekAgenda
        today={today}
        tasks={tasks}
        add={open}
        viewTasks={() => nav.navigate("Tasks")}
      />
      <GlassCard>
        <View style={[row, { justifyContent: "space-between" }]}>
          <Label title>{fr ? "Programme" : "Your agenda"}</Label>
          <Pressable hitSlop={10} onPress={() => nav.navigate("Tasks")}>
            <Label>{fr ? "Voir tout" : "All tasks"} →</Label>
          </Pressable>
        </View>
        <Label muted>
          {incompleteCount} {fr ? "en cours" : "open"} · {completedCount}{" "}
          {fr ? "terminées" : "complete"}
        </Label>
        {!store.current.known && !tasks.length ? (
          <Label muted>
            {store.connected ? "Loading tasks…" : "No cached tasks yet."}
          </Label>
        ) : !remaining.length ? (
          <Label muted>
            {fr ? "Aucune tâche en attente." : "You have no open tasks."}
          </Label>
        ) : null}
        {[
          [fr ? "En retard" : "Overdue", overdue],
          [
            fr ? "Aujourd’hui" : "Today",
            remaining.filter((t) => t.date === today && !lateIds.has(t.id)),
          ],
          [fr ? "À venir" : "Upcoming", next],
        ].map(([name, group]) =>
          typeof name === "string" &&
          Array.isArray(group) &&
          group.length > 0 ? (
            <View key={name} style={{ gap: 6 }}>
              <Label>
                {name} · {group.length}
              </Label>
              {group.slice(0, 3).map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => nav.navigate("Tasks")}
                  style={[
                    row,
                    {
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderColor: colors.border,
                      justifyContent: "space-between",
                    },
                  ]}
                >
                  <Label>{t.title}</Label>
                  <Label muted>
                    {formatDateLabel(t.date)} · {t.time}
                  </Label>
                </Pressable>
              ))}
            </View>
          ) : null,
        )}
      </GlassCard>
      <TaskEditorModal
        visible={editor !== null}
        initialDate={editor || undefined}
        onClose={() => open(null)}
        onSubmit={create}
      />
    </ScreenContainer>
  );
}
