import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { usePomodoro } from "../hooks/usePomodoro";
import { fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { formatDuration } from "../utils/date";
import { PomodoroSessionType } from "../types";

const CIRCLE_SIZE = 240;
const STROKE = 16;
const RADIUS = (CIRCLE_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const motivationMessages = [
  "Deep breaths. One focused sprint at a time.",
  "Progress is made in quiet, consistent sessions.",
  "You are building momentum right now.",
  "Small intervals, big results.",
];

function modeToLabel(mode: PomodoroSessionType) {
  if (mode === "short-break") {
    return "Short Break";
  }
  if (mode === "long-break") {
    return "Long Break";
  }
  return "Focus Session";
}

export function PomodoroScreen() {
  const { user } = useAuth();
  const { colors, gradients } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { settings, sessions, updateSettings, saveSession } = usePomodoro(user?.uid);

  const [mode, setMode] = useState<PomodoroSessionType>("work");
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(settings.workMinutes * 60);
  const [totalSeconds, setTotalSeconds] = useState(settings.workMinutes * 60);
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [workMinutesInput, setWorkMinutesInput] = useState(String(settings.workMinutes));
  const [shortBreakInput, setShortBreakInput] = useState(String(settings.shortBreakMinutes));
  const [longBreakInput, setLongBreakInput] = useState(String(settings.longBreakMinutes));
  const [status, setStatus] = useState<string | null>(null);
  const completingRef = useRef(false);

  const motivation = useMemo(() => {
    const index = cyclesCompleted % motivationMessages.length;
    return motivationMessages[index];
  }, [cyclesCompleted]);

  const getModeDurationSeconds = (target: PomodoroSessionType) => {
    if (target === "short-break") {
      return settings.shortBreakMinutes * 60;
    }
    if (target === "long-break") {
      return settings.longBreakMinutes * 60;
    }
    return settings.workMinutes * 60;
  };

  useEffect(() => {
    setWorkMinutesInput(String(settings.workMinutes));
    setShortBreakInput(String(settings.shortBreakMinutes));
    setLongBreakInput(String(settings.longBreakMinutes));
  }, [settings.longBreakMinutes, settings.shortBreakMinutes, settings.workMinutes]);

  useEffect(() => {
    if (isRunning) {
      return;
    }
    const seconds = getModeDurationSeconds(mode);
    setTotalSeconds(seconds);
    setRemainingSeconds(seconds);
  }, [mode, settings.longBreakMinutes, settings.shortBreakMinutes, settings.workMinutes, isRunning]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const timeout = setTimeout(() => {
      setRemainingSeconds((previous) => Math.max(previous - 1, 0));
    }, 1000);
    return () => clearTimeout(timeout);
  }, [isRunning, remainingSeconds]);

  const handleCompleteCycle = async () => {
    if (completingRef.current || startedAt === null) {
      return;
    }
    completingRef.current = true;
    setIsRunning(false);
    try {
      await saveSession(mode, totalSeconds, startedAt);
      setStatus(`${modeToLabel(mode)} logged in Firebase.`);

      if (mode === "work") {
        const nextCount = cyclesCompleted + 1;
        setCyclesCompleted(nextCount);
        const nextMode = nextCount % settings.longBreakInterval === 0 ? "long-break" : "short-break";
        setMode(nextMode);
      } else {
        setMode("work");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save pomodoro session.");
    } finally {
      setStartedAt(null);
      completingRef.current = false;
    }
  };

  useEffect(() => {
    if (remainingSeconds === 0 && isRunning) {
      handleCompleteCycle();
    }
    // handleCompleteCycle intentionally excluded to avoid restarting timers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, isRunning]);

  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  const startOrPause = () => {
    if (!isRunning && startedAt === null) {
      setStartedAt(Date.now());
    }
    setIsRunning((current) => !current);
  };

  const reset = () => {
    const seconds = getModeDurationSeconds(mode);
    setIsRunning(false);
    setRemainingSeconds(seconds);
    setTotalSeconds(seconds);
    setStartedAt(null);
  };

  const applyCustomDurations = async () => {
    const nextWork = Math.max(Number.parseInt(workMinutesInput, 10) || settings.workMinutes, 5);
    const nextShort = Math.max(Number.parseInt(shortBreakInput, 10) || settings.shortBreakMinutes, 1);
    const nextLong = Math.max(Number.parseInt(longBreakInput, 10) || settings.longBreakMinutes, 5);

    await updateSettings({
      workMinutes: nextWork,
      shortBreakMinutes: nextShort,
      longBreakMinutes: nextLong,
    });

    if (!isRunning) {
      const nextSeconds = mode === "work" ? nextWork * 60 : mode === "short-break" ? nextShort * 60 : nextLong * 60;
      setTotalSeconds(nextSeconds);
      setRemainingSeconds(nextSeconds);
    }
    setStatus("Pomodoro durations updated.");
  };

  return (
    <ScreenContainer>
      <LinearGradient colors={gradients.pomodoro} style={styles.hero}>
        <Text style={styles.title}>Pomodoro Focus</Text>
        <Text style={styles.subtitle}>{motivation}</Text>
      </LinearGradient>

      <GlassCard style={styles.timerCard}>
        <View style={styles.circleContainer}>
          <Svg width={CIRCLE_SIZE} height={CIRCLE_SIZE}>
            <Circle
              cx={CIRCLE_SIZE / 2}
              cy={CIRCLE_SIZE / 2}
              r={RADIUS}
              stroke={colors.border}
              strokeWidth={STROKE}
              fill="none"
            />
            <Circle
              cx={CIRCLE_SIZE / 2}
              cy={CIRCLE_SIZE / 2}
              r={RADIUS}
              stroke={colors.primary}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              transform={`rotate(-90 ${CIRCLE_SIZE / 2} ${CIRCLE_SIZE / 2})`}
            />
          </Svg>
          <View style={styles.circleOverlay}>
            <Text style={styles.modeLabel}>{modeToLabel(mode)}</Text>
            <Text style={styles.timeLabel}>{formatDuration(remainingSeconds)}</Text>
          </View>
        </View>

        <View style={styles.modeSwitch}>
          <AnimatedButton label="Focus" variant={mode === "work" ? "primary" : "ghost"} onPress={() => setMode("work")} style={styles.modeButton} />
          <AnimatedButton
            label="Short"
            variant={mode === "short-break" ? "secondary" : "ghost"}
            onPress={() => setMode("short-break")}
            style={styles.modeButton}
          />
          <AnimatedButton
            label="Long"
            variant={mode === "long-break" ? "secondary" : "ghost"}
            onPress={() => setMode("long-break")}
            style={styles.modeButton}
          />
        </View>

        <View style={styles.controls}>
          <AnimatedButton label={isRunning ? "Pause" : "Start"} onPress={startOrPause} style={styles.controlButton} />
          <AnimatedButton label="Reset" variant="ghost" onPress={reset} style={styles.controlButton} />
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.sectionTitle}>Custom Durations (minutes)</Text>
        <View style={styles.settingsRow}>
          <View style={styles.settingCol}>
            <Text style={styles.settingLabel}>Work</Text>
            <TextInput value={workMinutesInput} onChangeText={setWorkMinutesInput} keyboardType="numeric" style={styles.settingInput} />
          </View>
          <View style={styles.settingCol}>
            <Text style={styles.settingLabel}>Short</Text>
            <TextInput value={shortBreakInput} onChangeText={setShortBreakInput} keyboardType="numeric" style={styles.settingInput} />
          </View>
          <View style={styles.settingCol}>
            <Text style={styles.settingLabel}>Long</Text>
            <TextInput value={longBreakInput} onChangeText={setLongBreakInput} keyboardType="numeric" style={styles.settingInput} />
          </View>
        </View>
        <AnimatedButton label="Save Durations" onPress={applyCustomDurations} />
      </GlassCard>

      <GlassCard>
        <Text style={styles.sectionTitle}>Recent Sessions</Text>
        {sessions.slice(0, 5).map((session) => (
          <View key={session.id} style={styles.sessionRow}>
            <Text style={styles.sessionType}>{modeToLabel(session.type)}</Text>
            <Text style={styles.sessionMeta}>{formatDuration(session.durationSeconds)}</Text>
          </View>
        ))}
        {sessions.length === 0 ? <Text style={styles.empty}>No sessions tracked yet.</Text> : null}
      </GlassCard>

      {status ? <Text style={styles.status}>{status}</Text> : null}
    </ScreenContainer>
  );
}

function createStyles(colors: {
  border: string;
  cardSoft: string;
  secondary: string;
  text: string;
  textMuted: string;
}) {
  return StyleSheet.create({
    hero: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.xs,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 28,
      color: colors.text,
    },
    subtitle: {
      fontFamily: fonts.body,
      color: colors.textMuted,
    },
    timerCard: {
      alignItems: "center",
    },
    circleContainer: {
      width: CIRCLE_SIZE,
      height: CIRCLE_SIZE,
      alignItems: "center",
      justifyContent: "center",
    },
    circleOverlay: {
      position: "absolute",
      alignItems: "center",
      gap: 4,
    },
    modeLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    timeLabel: {
      fontFamily: fonts.heading,
      color: colors.text,
      fontSize: 44,
    },
    modeSwitch: {
      flexDirection: "row",
      gap: spacing.xs,
      width: "100%",
    },
    modeButton: {
      flex: 1,
    },
    controls: {
      flexDirection: "row",
      gap: spacing.sm,
      width: "100%",
    },
    controlButton: {
      flex: 1,
    },
    sectionTitle: {
      fontFamily: fonts.heading,
      fontSize: 20,
      color: colors.text,
    },
    settingsRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    settingCol: {
      flex: 1,
      gap: 4,
    },
    settingLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    settingInput: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardSoft,
      borderRadius: radius.md,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 16,
      textAlign: "center",
    },
    sessionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    sessionType: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
    },
    sessionMeta: {
      fontFamily: fonts.body,
      color: colors.textMuted,
    },
    empty: {
      fontFamily: fonts.body,
      color: colors.textMuted,
      textAlign: "center",
    },
    status: {
      color: colors.secondary,
      fontFamily: fonts.bodyStrong,
      textAlign: "center",
    },
  });
}
