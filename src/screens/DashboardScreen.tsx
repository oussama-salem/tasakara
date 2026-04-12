import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { differenceInCalendarDays, isSameMonth, parseISO, isValid } from "date-fns";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { usePeriodTracker } from "../hooks/usePeriodTracker";
import { useTasks } from "../hooks/useTasks";
import { useUserProfile } from "../hooks/useUserProfile";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskEditorModal } from "../components/TaskEditorModal";
import { fonts, radius, spacing } from "../theme";
import { Task, TaskInput } from "../types";
import { combineDateAndTime, formatDateLabel, formatTimeLabel } from "../utils/date";
import { getValidationMessage } from "../utils/validation";

interface DashboardTask {
  task: Task;
  dueAt: number | null;
  isUrgent: boolean;
  remainingLabel: string;
}

const dayMs = 24 * 60 * 60 * 1000;
const hourMs = 60 * 60 * 1000;
const minuteMs = 60 * 1000;

function buildRemainingLabel(dueAt: number | null, now: number): string {
  if (dueAt === null) {
    return "No due time";
  }

  const delta = dueAt - now;
  const abs = Math.abs(delta);
  const days = Math.floor(abs / dayMs);
  const hours = Math.floor((abs % dayMs) / hourMs);
  const minutes = Math.floor((abs % hourMs) / minuteMs);

  const parts: string[] = [];
  if (days > 0) {
    parts.push(`${days}d`);
  }
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (days === 0 && minutes > 0) {
    parts.push(`${minutes}m`);
  }

  const unitText = parts.length ? parts.slice(0, 2).join(" ") : "<1m";
  return delta >= 0 ? `Due in ${unitText}` : `Overdue by ${unitText}`;
}

function getDisplayName(username: string, email: string): string {
  const trimmed = username.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }

  if (email.includes("@")) {
    const [name] = email.split("@");
    return name || "there";
  }

  return "there";
}

function getGreeting(name: string, gender: "male" | "female"): { title: string; subtitle: string } {
  const hour = new Date().getHours();
  const timeMessage =
    hour < 12 ? "Fresh morning, fresh wins." : hour < 18 ? "Let us keep this momentum alive." : "Soft night focus, strong results.";

  if (gender === "female") {
    return {
      title: `Hey Cutie \uD83D\uDC96, ${name}`,
      subtitle: timeMessage,
    };
  }

  return {
    title: `Welcome back \uD83D\uDCAA, ${name}`,
    subtitle: timeMessage,
  };
}

function getNextPeriodMessage(nextDate: string): string {
  const parsed = parseISO(nextDate);
  if (!isValid(parsed)) {
    return "-";
  }

  const days = differenceInCalendarDays(parsed, new Date());
  if (days > 0) {
    return `In ${days} day${days === 1 ? "" : "s"}`;
  }
  if (days === 0) {
    return "Today";
  }
  return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`;
}

export function DashboardScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const { colors, gradients } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile } = useUserProfile(user?.uid, user?.email);
  const { periodData } = usePeriodTracker(user?.uid);
  const { tasks, incompleteCount, create } = useTasks(user?.uid);

  const [nowTimestamp, setNowTimestamp] = useState(Date.now());
  const [taskEditorVisible, setTaskEditorVisible] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [progressTrackWidth, setProgressTrackWidth] = useState(0);

  const cardAnimations = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const progressAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTimestamp(Date.now());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    cardAnimations.forEach((value) => value.setValue(0));
    Animated.stagger(
      90,
      cardAnimations.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [cardAnimations]);

  const displayName = useMemo(
    () => getDisplayName(profile.username, profile.email || user?.email || ""),
    [profile.email, profile.username, user?.email],
  );

  const greeting = useMemo(
    () => getGreeting(displayName, profile.gender),
    [displayName, profile.gender],
  );

  const pendingOverview = useMemo<DashboardTask[]>(
    () =>
      tasks
        .filter((task) => !task.completed)
        .map((task) => {
          const dueAt = combineDateAndTime(task.date, task.time);
          const isUrgent = task.priority === "high" || (dueAt !== null && dueAt - nowTimestamp <= dayMs);

          return {
            task,
            dueAt,
            isUrgent,
            remainingLabel: buildRemainingLabel(dueAt, nowTimestamp),
          };
        })
        .sort((a, b) => {
          const aDue = a.dueAt ?? Number.MAX_SAFE_INTEGER;
          const bDue = b.dueAt ?? Number.MAX_SAFE_INTEGER;
          return aDue - bDue;
        })
        .slice(0, 4),
    [nowTimestamp, tasks],
  );

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const tasksCreatedThisMonth = tasks.filter((task) => isSameMonth(new Date(task.createdAt), now)).length;
    const completedThisMonth = tasks.filter(
      (task) => task.completed && isSameMonth(new Date(task.updatedAt), now),
    ).length;

    const rate = tasksCreatedThisMonth > 0 ? completedThisMonth / tasksCreatedThisMonth : 0;

    return {
      completedThisMonth,
      tasksCreatedThisMonth,
      completionRate: Math.max(0, Math.min(rate, 1)),
    };
  }, [tasks]);

  useEffect(() => {
    Animated.timing(progressAnimation, {
      toValue: monthlyStats.completionRate,
      duration: 650,
      useNativeDriver: false,
    }).start();
  }, [monthlyStats.completionRate, progressAnimation]);

  const animatedProgressWidth = progressAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, progressTrackWidth || 1],
  });

  const periodSummary = useMemo(() => {
    if (profile.gender !== "female") {
      return null;
    }

    if (!periodData.prediction) {
      return {
        nextPeriodDate: "-",
        nextPeriodMessage: "Log a period start to unlock predictions.",
        ovulationWindow: "-",
      };
    }

    const { nextPeriodDate, fertilityWindowStart, fertilityWindowEnd } = periodData.prediction;
    return {
      nextPeriodDate,
      nextPeriodMessage: getNextPeriodMessage(nextPeriodDate),
      ovulationWindow: `${fertilityWindowStart} to ${fertilityWindowEnd}`,
    };
  }, [periodData.prediction, profile.gender]);

  const saveQuickTask = async (input: TaskInput) => {
    setSavingTask(true);
    setStatusMessage(null);

    try {
      await create(input);
      setTaskEditorVisible(false);
      setStatusMessage("Task added and synced.");
    } catch (error) {
      setStatusMessage(getValidationMessage(error));
    } finally {
      setSavingTask(false);
    }
  };

  const cardStyle = (index: number) => {
    const anim = cardAnimations[index] ?? cardAnimations[cardAnimations.length - 1];
    return {
      opacity: anim,
      transform: [
        {
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [22, 0],
          }),
        },
      ],
    };
  };

  return (
    <ScreenContainer>
      <Animated.View style={cardStyle(0)}>
        <LinearGradient colors={gradients.hero} style={styles.hero}>
          <View style={styles.heroRow}>
            <View style={styles.heroTitleWrap}>
              <Text style={styles.greeting}>{greeting.title}</Text>
              <Text style={styles.heroSubtitle}>{greeting.subtitle}</Text>
            </View>
            <View style={styles.heroBadge}>
              <Ionicons name="sparkles" size={20} color={colors.primaryDark} />
            </View>
          </View>
          <Text style={styles.heroCaption}>Your daily command center is live.</Text>
        </LinearGradient>
      </Animated.View>

      {periodSummary ? (
        <Animated.View style={cardStyle(1)}>
          <GlassCard>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Period Insight</Text>
              <Ionicons name="water-outline" size={18} color={colors.primaryDark} />
            </View>
            <View style={styles.metricRow}>
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>Next Period</Text>
                <Text style={styles.metricValue}>{periodSummary.nextPeriodDate}</Text>
                <Text style={styles.metricHint}>{periodSummary.nextPeriodMessage}</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>Ovulation Window</Text>
                <Text style={styles.metricValueSmall}>{periodSummary.ovulationWindow}</Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>
      ) : null}

      <Animated.View style={cardStyle(2)}>
        <GlassCard>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Tasks Overview</Text>
            <Text style={styles.cardSubtitle}>{incompleteCount} pending</Text>
          </View>

          {pendingOverview.length > 0 ? (
            <View style={styles.taskList}>
              {pendingOverview.map(({ task, isUrgent, remainingLabel }) => (
                <View key={task.id} style={[styles.taskRow, isUrgent ? styles.taskRowUrgent : null]}>
                  <View style={styles.taskMain}>
                    <Text numberOfLines={1} style={styles.taskTitle}>
                      {task.title}
                    </Text>
                    <Text style={styles.taskMeta}>
                      {formatDateLabel(task.date)} at {formatTimeLabel(task.time)}
                    </Text>
                  </View>
                  <View style={styles.taskAside}>
                    {isUrgent ? <Text style={styles.urgentTag}>Urgent</Text> : null}
                    <Text style={styles.remainingText}>{remainingLabel}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>No pending tasks. You are all caught up.</Text>
          )}
        </GlassCard>
      </Animated.View>

      <Animated.View style={cardStyle(3)}>
        <GlassCard>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Productivity</Text>
            <Text style={styles.cardSubtitle}>{Math.round(monthlyStats.completionRate * 100)}% rate</Text>
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Completed this month</Text>
              <Text style={styles.statValue}>{monthlyStats.completedThisMonth}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Created this month</Text>
              <Text style={styles.statValue}>{monthlyStats.tasksCreatedThisMonth}</Text>
            </View>
          </View>

          <View
            onLayout={(event) => {
              setProgressTrackWidth(event.nativeEvent.layout.width);
            }}
            style={styles.progressTrack}
          >
            <Animated.View style={[styles.progressFill, { width: animatedProgressWidth }]} />
          </View>
        </GlassCard>
      </Animated.View>

      <Animated.View style={cardStyle(4)}>
        <GlassCard>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Quick Actions</Text>
          </View>
          <View style={styles.quickRow}>
            <AnimatedButton
              label="Start Pomodoro"
              onPress={() => {
                navigation.navigate("Focus");
              }}
              style={styles.quickButton}
            />
            <AnimatedButton
              label="Add New Task"
              variant="secondary"
              onPress={() => setTaskEditorVisible(true)}
              style={styles.quickButton}
            />
          </View>
        </GlassCard>
      </Animated.View>

      {statusMessage ? <Text style={styles.status}>{statusMessage}</Text> : null}

      <TaskEditorModal
        visible={taskEditorVisible}
        loading={savingTask}
        onClose={() => setTaskEditorVisible(false)}
        onSubmit={saveQuickTask}
      />
    </ScreenContainer>
  );
}

function createStyles(colors: {
  accent: string;
  border: string;
  cardSoft: string;
  highPriority: string;
  primary: string;
  primaryDark: string;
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
    heroRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    heroTitleWrap: {
      flex: 1,
      gap: 4,
    },
    greeting: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 27,
      lineHeight: 34,
    },
    heroSubtitle: {
      color: colors.textMuted,
      fontFamily: fonts.body,
      fontSize: 14,
    },
    heroBadge: {
      width: 40,
      height: 40,
      borderRadius: radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.cardSoft,
      borderWidth: 1,
      borderColor: colors.border,
    },
    heroCaption: {
      color: colors.primaryDark,
      fontFamily: fonts.bodyStrong,
      fontSize: 13,
      marginTop: spacing.xs,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    cardTitle: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 21,
    },
    cardSubtitle: {
      color: colors.textMuted,
      fontFamily: fonts.bodyStrong,
      fontSize: 13,
    },
    metricRow: {
      flexDirection: "row",
      gap: spacing.md,
      alignItems: "stretch",
    },
    metricBlock: {
      flex: 1,
      gap: 3,
    },
    metricDivider: {
      width: 1,
      backgroundColor: colors.border,
    },
    metricLabel: {
      color: colors.textMuted,
      fontFamily: fonts.bodyStrong,
      fontSize: 12,
    },
    metricValue: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 24,
    },
    metricHint: {
      color: colors.primaryDark,
      fontFamily: fonts.bodyStrong,
      fontSize: 13,
    },
    metricValueSmall: {
      color: colors.text,
      fontFamily: fonts.bodyStrong,
      fontSize: 14,
      lineHeight: 20,
    },
    taskList: {
      gap: spacing.xs,
    },
    taskRow: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      backgroundColor: colors.cardSoft,
    },
    taskRowUrgent: {
      borderColor: colors.highPriority,
      backgroundColor: `${colors.highPriority}12`,
    },
    taskMain: {
      flex: 1,
      gap: 2,
    },
    taskTitle: {
      color: colors.text,
      fontFamily: fonts.bodyStrong,
      fontSize: 15,
    },
    taskMeta: {
      color: colors.textMuted,
      fontFamily: fonts.body,
      fontSize: 12,
    },
    taskAside: {
      alignItems: "flex-end",
      gap: 2,
    },
    urgentTag: {
      color: colors.highPriority,
      fontFamily: fonts.bodyStrong,
      fontSize: 11,
      textTransform: "uppercase",
    },
    remainingText: {
      color: colors.text,
      fontFamily: fonts.bodyStrong,
      fontSize: 12,
    },
    emptyText: {
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: fonts.body,
      fontSize: 14,
      lineHeight: 20,
    },
    statGrid: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    statCard: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.cardSoft,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.sm,
      gap: 2,
    },
    statLabel: {
      color: colors.textMuted,
      fontFamily: fonts.bodyStrong,
      fontSize: 12,
    },
    statValue: {
      color: colors.text,
      fontFamily: fonts.heading,
      fontSize: 24,
    },
    progressTrack: {
      height: 12,
      borderRadius: radius.full,
      backgroundColor: `${colors.primary}22`,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
    },
    progressFill: {
      height: "100%",
      borderRadius: radius.full,
      backgroundColor: colors.primary,
    },
    quickRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    quickButton: {
      flex: 1,
    },
    status: {
      textAlign: "center",
      color: colors.secondary,
      fontFamily: fonts.bodyStrong,
      lineHeight: 20,
    },
  });
}
