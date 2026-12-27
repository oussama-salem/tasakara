import { Orbit } from "../components/Orbit";
import { useState, useEffect } from "react";
import { View, Text, Alert } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { format } from "date-fns";
import { usePlanner, newId } from "../context/PlannerContext";
import { useAppTheme } from "../context/ThemeContext";
import { usePomodoro } from "../hooks/usePomodoro";
import { useNow } from "../hooks/useNow";
import { useUserSettings } from "../hooks/useUserSettings";
import { focusMinutes } from "../services/pomodoroService";
import { idle, left, pause, start } from "../utils/timer";
import { formatDuration } from "../utils/date";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { Label, Field, Choices, row, Toggle } from "../components/Controls";
import { fonts } from "../theme";
const modes = {
  work: "Focus",
  "short-break": "Short",
  "long-break": "Long",
} as const;
export function PomodoroScreen() {
  const { colors, fr } = useAppTheme(),
    store = usePlanner(),
    { sessions, settings, updateSettings } = usePomodoro(),
    { settings: prefs } = useUserSettings();
  const t = store.timer,
    running = t.phase === "running";
  const now = useNow(running ? 500 : 0);
  const remaining = left(t, now);
  const [values, set] = useState<string[]>([]);
  const [feedback, show] = useState("");
  const {
    workMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    longBreakInterval,
  } = settings;
  useEffect(
    () =>
      set(
        [
          workMinutes,
          shortBreakMinutes,
          longBreakMinutes,
          longBreakInterval,
        ].map(String),
      ),
    [workMinutes, shortBreakMinutes, longBreakMinutes, longBreakInterval],
  );
  const fail = (e: Error) => Alert.alert("Timer", e.message);
  function switchMode(mode: keyof typeof modes) {
    void store
      .setTimer((current) => idle(store.settings, mode, current.cycles))
      .catch(fail);
  }
  function toggle() {
    if (running && Date.now() >= t.deadline) {
      void store.finish();
      return;
    }
    void store
      .setTimer((current) =>
        current.phase === "running"
          ? pause(current, Date.now())
          : start(current, Date.now(), newId()),
      )
      .catch(fail);
  }
  function save() {
    const [
      workMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      longBreakInterval,
    ] = values.map(Number);
    if (
      !values.every((v) => Number.isInteger(Number(v))) ||
      workMinutes < 5 ||
      workMinutes > 120 ||
      shortBreakMinutes < 1 ||
      shortBreakMinutes > 30 ||
      longBreakMinutes < 5 ||
      longBreakMinutes > 60 ||
      longBreakInterval < 2 ||
      longBreakInterval > 8
    ) {
      show(
        "Focus 5–120, short 1–30, long 5–60 minutes. Long break every 2–8 sessions.",
      );
      return;
    }
    void updateSettings({
      workMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      longBreakInterval,
    })
      .then(() => show("Saved for your next timer."))
      .catch(fail);
  }
  return (
    <ScreenContainer>
      <View
        style={[row, { justifyContent: "space-between", flexWrap: "nowrap" }]}
      >
        <Label big>{fr ? "Minuteur" : "Focus timer"}</Label>
        <Orbit size={58} />
      </View>
      <GlassCard>
        <View style={{ alignItems: "center", gap: 12 }}>
          <Choices
            values={["Focus", "Short", "Long"] as const}
            value={modes[t.mode]}
            onChange={(v) => {
              if (v !== modes[t.mode])
                switchMode(
                  v === "Focus"
                    ? "work"
                    : v === "Short"
                      ? "short-break"
                      : "long-break",
                );
            }}
          />
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              maxWidth: 232,
              aspectRatio: 1,
            }}
          >
            <Svg width="100%" height="100%" viewBox="0 0 230 230">
              <Circle
                cx={115}
                cy={115}
                r={104}
                fill="none"
                stroke={colors.backgroundAlt}
                strokeWidth={12}
              />
              <Circle
                cx={115}
                cy={115}
                r={104}
                fill="none"
                stroke={colors.primary}
                strokeWidth={12}
                strokeDasharray={[Math.PI * 208, Math.PI * 208]}
                strokeDashoffset={Math.PI * 208 * (1 - remaining / t.duration)}
                strokeLinecap="round"
                transform="rotate(-90 115 115)"
              />
            </Svg>
            <View
              style={{
                position: "absolute",
                alignItems: "center",
                width: "84%",
              }}
            >
              <Label muted>
                {t.phase === "paused"
                  ? "Paused"
                  : t.mode === "work"
                    ? "Focus"
                    : modes[t.mode] + " break"}
              </Label>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: fonts.heading,
                  color: colors.text,
                  fontSize: 44,
                }}
              >
                {formatDuration(Math.ceil(remaining / 1000))}
              </Text>
            </View>
          </View>
        </View>
        <View style={row}>
          <AnimatedButton
            label={
              running ? "Pause" : t.phase === "paused" ? "Resume" : "Start"
            }
            style={{ flexGrow: 1 }}
            onPress={toggle}
          />
          <AnimatedButton
            label="Reset"
            variant="ghost"
            onPress={() => switchMode(t.mode)}
          />
          <AnimatedButton
            label="Skip"
            variant="ghost"
            onPress={() =>
              switchMode(t.mode === "work" ? "short-break" : "work")
            }
          />
        </View>
        {prefs.motivationalMode && (
          <Label muted>
            {t.mode === "work"
              ? "Choose one thing to work on."
              : "Stretch, rest your eyes and breathe."}
          </Label>
        )}
      </GlassCard>
      <GlassCard>
        <Label title>{fr ? "Activité" : "Focus history"}</Label>
        <Label>
          {focusMinutes(sessions, now)} min today ·{" "}
          {focusMinutes(sessions, now, true)} min this week
        </Label>
        {sessions.length === 0 ? (
          <Label muted>Completed timers will appear here.</Label>
        ) : (
          sessions.slice(0, 8).map((s) => (
            <Label key={s.id} muted>
              {format(s.completedAt, "MMM d, HH:mm")} · {modes[s.type]} ·{" "}
              {formatDuration(s.durationSeconds)}
            </Label>
          ))
        )}
      </GlassCard>
      <GlassCard>
        <Label title>Timer settings</Label>
        <Label muted>
          Minutes per session and sessions before a long break
        </Label>
        <View style={row}>
          {["Focus", "Short", "Long", "Every"].map((label, i) => (
            <View key={label} style={{ flex: 1, minWidth: 60 }}>
              <Field
                label={label}
                style={{ paddingHorizontal: 6, textAlign: "center" }}
                value={values[i] ?? ""}
                onChangeText={(v) =>
                  set((old) => old.map((s, j) => (i === j ? v : s)))
                }
                keyboardType="numeric"
              />
            </View>
          ))}
        </View>
        <Toggle
          label="Start next timer automatically"
          value={!!settings.autoStart}
          onChange={(autoStart) =>
            void updateSettings({ autoStart }).catch(fail)
          }
        />
        <AnimatedButton label="Save durations" onPress={save} />
        {!!feedback && <Label muted>{feedback}</Label>}
      </GlassCard>
    </ScreenContainer>
  );
}
