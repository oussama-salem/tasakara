import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useTasks } from "../hooks/useTasks";
import { fonts, radius, spacing } from "../theme";
import { formatDateLabel, formatTimeLabel } from "../utils/date";
import { getValidationMessage } from "../utils/validation";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { LogoMark } from "../components/LogoMark";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskEditorModal } from "../components/TaskEditorModal";
import { Task, TaskInput } from "../types";

function priorityColor(
  priority: Task["priority"],
  colors: { highPriority: string; lowPriority: string; mediumPriority: string },
) {
  if (priority === "high") {
    return colors.highPriority;
  }
  if (priority === "low") {
    return colors.lowPriority;
  }
  return colors.mediumPriority;
}

export function TasksScreen() {
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const styles = useMemo(
    () =>
      createStyles({
        border: colors.border,
        primary: colors.primary,
        secondary: colors.secondary,
        text: colors.text,
        textMuted: colors.textMuted,
      }),
    [colors.border, colors.primary, colors.secondary, colors.text, colors.textMuted],
  );

  const { width } = useWindowDimensions();
  const [taskEditorVisible, setTaskEditorVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const { tasks, loading, incompleteCount, completedCount, create, update, remove, toggleCompleted } = useTasks(
    user?.uid,
  );

  const isWide = width >= 920;
  const listColumns = width >= 1240 ? 2 : 1;

  const openNew = () => {
    setSelectedTask(null);
    setTaskEditorVisible(true);
  };

  const openEdit = (task: Task) => {
    setSelectedTask(task);
    setTaskEditorVisible(true);
  };

  const closeEditor = () => {
    setTaskEditorVisible(false);
  };

  const upNextTask = useMemo(
    () => tasks.find((task) => !task.completed) ?? null,
    [tasks],
  );

  const submitTask = async (input: TaskInput) => {
    setSaving(true);
    setStatusMessage(null);
    try {
      if (selectedTask) {
        await update(selectedTask.id, input);
        setStatusMessage("Task updated and synced.");
      } else {
        await create(input);
        setStatusMessage("Task created with reminder.");
      }
      setTaskEditorVisible(false);
    } catch (error) {
      setStatusMessage(getValidationMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <LogoMark size={54} subtitle="Tasks & reminders" />
      </View>

      <View style={[styles.summaryRow, isWide ? styles.summaryRowWide : null]}>
        <GlassCard style={[styles.summaryCard, isWide ? styles.summaryCardWide : null]}>
          <Text style={styles.summaryLabel}>Pending</Text>
          <Text style={styles.summaryValue}>{incompleteCount}</Text>
        </GlassCard>
        <GlassCard style={[styles.summaryCard, isWide ? styles.summaryCardWide : null]}>
          <Text style={styles.summaryLabel}>Completed</Text>
          <Text style={styles.summaryValue}>{completedCount}</Text>
        </GlassCard>
        <GlassCard style={[styles.summaryCard, isWide ? styles.summaryCardWide : null]}>
          <Text style={styles.summaryLabel}>Up Next</Text>
          <Text numberOfLines={2} style={styles.summaryTask}>
            {upNextTask ? upNextTask.title : "No upcoming task"}
          </Text>
        </GlassCard>
      </View>

      <AnimatedButton label="Add New Task" onPress={openNew} />

      {statusMessage ? <Text style={styles.statusMessage}>{statusMessage}</Text> : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.md }} />
      ) : (
        <FlatList
          data={tasks}
          key={listColumns}
          numColumns={listColumns}
          columnWrapperStyle={listColumns > 1 ? { gap: spacing.sm } : undefined}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <GlassCard style={[styles.taskCard, listColumns > 1 ? { flex: 1 } : null]}>
              <View style={styles.taskTitleRow}>
                <Pressable
                  onPress={() => toggleCompleted(item.id, !item.completed)}
                  style={[
                    styles.checkbox,
                    item.completed ? styles.checkboxDone : null,
                  ]}
                >
                  {item.completed ? <Ionicons name="checkmark" color="#FFF" size={16} /> : null}
                </Pressable>
                <View style={styles.taskTitleBlock}>
                  <Text style={[styles.taskTitle, item.completed ? styles.taskDone : null]}>{item.title}</Text>
                  <Text style={styles.taskMeta}>
                    {formatDateLabel(item.date)} at {formatTimeLabel(item.time)}
                  </Text>
                </View>
                <View style={[styles.priorityBadge, { backgroundColor: priorityColor(item.priority, colors) }]}>
                  <Text style={styles.priorityText}>{item.priority.toUpperCase()}</Text>
                </View>
              </View>

              <View style={styles.taskActions}>
                <AnimatedButton label="Edit" variant="secondary" onPress={() => openEdit(item)} style={styles.actionButton} />
                <AnimatedButton
                  label="Delete"
                  variant="danger"
                  onPress={() => {
                    if (typeof Alert?.alert === "function") {
                      Alert.alert("Delete task", "This cannot be undone.", [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete", style: "destructive", onPress: () => remove(item.id) },
                      ]);
                    } else {
                      remove(item.id);
                    }
                  }}
                  style={styles.actionButton}
                />
              </View>
            </GlassCard>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No tasks yet. Start by adding one.</Text>}
          scrollEnabled={false}
        />
      )}

      <TaskEditorModal
        visible={taskEditorVisible}
        task={selectedTask}
        loading={saving}
        onClose={closeEditor}
        onSubmit={submitTask}
      />
    </ScreenContainer>
  );
}

function createStyles(colors: {
  border: string;
  primary: string;
  secondary: string;
  text: string;
  textMuted: string;
}) {
  return StyleSheet.create({
    header: {
      alignItems: "center",
    },
    summaryRow: {
      gap: spacing.sm,
    },
    summaryRowWide: {
      flexDirection: "row",
    },
    summaryCard: {
      flex: 1,
    },
    summaryCardWide: {
      minHeight: 98,
    },
    summaryLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    summaryValue: {
      fontFamily: fonts.heading,
      color: colors.text,
      fontSize: 30,
    },
    summaryTask: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 16,
    },
    listContent: {
      paddingTop: spacing.sm,
    },
    taskCard: {
      gap: spacing.md,
    },
    taskTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    checkbox: {
      width: 28,
      height: 28,
      borderRadius: radius.full,
      borderWidth: 2,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxDone: {
      backgroundColor: colors.primary,
    },
    taskTitleBlock: {
      flex: 1,
      gap: 2,
    },
    taskTitle: {
      fontFamily: fonts.bodyStrong,
      fontSize: 17,
      color: colors.text,
    },
    taskDone: {
      textDecorationLine: "line-through",
      color: colors.textMuted,
    },
    taskMeta: {
      fontFamily: fonts.body,
      color: colors.textMuted,
      fontSize: 13,
    },
    priorityBadge: {
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    priorityText: {
      color: "#2A1F15",
      fontFamily: fonts.bodyStrong,
      fontSize: 11,
    },
    taskActions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
    },
    empty: {
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: fonts.body,
      marginTop: spacing.md,
    },
    statusMessage: {
      color: colors.secondary,
      fontFamily: fonts.bodyStrong,
      textAlign: "center",
      fontSize: 13,
    },
  });
}
