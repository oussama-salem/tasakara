import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { format } from "date-fns";
import { Task, TaskInput, TaskPriority } from "../types";
import { useAppTheme } from "../context/ThemeContext";
import { fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "./AnimatedButton";
import { GlassCard } from "./GlassCard";

interface TaskEditorModalProps {
  visible: boolean;
  task?: Task | null;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (input: TaskInput) => Promise<void>;
}

const priorities: TaskPriority[] = ["low", "medium", "high"];

function getDefaultValues() {
  const now = new Date(Date.now() + 60 * 60 * 1000);
  return {
    title: "",
    date: format(now, "yyyy-MM-dd"),
    time: format(now, "HH:mm"),
    priority: "medium" as TaskPriority,
  };
}

export function TaskEditorModal({ visible, task, loading, onClose, onSubmit }: TaskEditorModalProps) {
  const { colors } = useAppTheme();
  const styles = useMemo(
    () =>
      createStyles({
        backgroundAlt: colors.backgroundAlt,
        border: colors.border,
        cardSoft: colors.cardSoft,
        primary: colors.primary,
        primaryDark: colors.primaryDark,
        text: colors.text,
        textMuted: colors.textMuted,
      }),
    [
      colors.backgroundAlt,
      colors.border,
      colors.cardSoft,
      colors.primary,
      colors.primaryDark,
      colors.text,
      colors.textMuted,
    ],
  );

  const defaults = useMemo(() => getDefaultValues(), []);
  const [title, setTitle] = useState(defaults.title);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [priority, setPriority] = useState<TaskPriority>(defaults.priority);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDate(task.date);
      setTime(task.time);
      setPriority(task.priority);
      return;
    }
    setTitle(defaults.title);
    setDate(defaults.date);
    setTime(defaults.time);
    setPriority(defaults.priority);
  }, [defaults.date, defaults.priority, defaults.time, defaults.title, task, visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
        style={styles.overlay}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <GlassCard style={styles.card}>
            <Text style={styles.title}>{task ? "Edit Task" : "New Task"}</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Study calculus chapter 4"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                autoFocus
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, styles.half]}>
                <Text style={styles.label}>Date</Text>
                <TextInput
                  value={date}
                  onChangeText={setDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={[styles.fieldGroup, styles.half]}>
                <Text style={styles.label}>Time</Text>
                <TextInput
                  value={time}
                  onChangeText={setTime}
                  placeholder="HH:mm"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Priority</Text>
              <View style={styles.priorityRow}>
                {priorities.map((value) => {
                  const selected = priority === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setPriority(value)}
                      style={[styles.priorityPill, selected ? styles.prioritySelected : null]}
                    >
                      <Text style={[styles.priorityLabel, selected ? styles.priorityLabelSelected : null]}>
                        {value.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.actions}>
              <AnimatedButton label="Cancel" variant="ghost" onPress={onClose} style={styles.actionItem} />
              <AnimatedButton
                label={task ? "Save" : "Add Task"}
                onPress={() => onSubmit({ title, date, time, priority })}
                loading={loading}
                style={styles.actionItem}
              />
            </View>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function createStyles(colors: {
  backgroundAlt: string;
  border: string;
  cardSoft: string;
  primary: string;
  primaryDark: string;
  text: string;
  textMuted: string;
}) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      padding: spacing.md,
      backgroundColor: "rgba(50, 33, 22, 0.28)",
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "flex-end",
      paddingTop: spacing.xl,
    },
    card: {
      gap: spacing.md,
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 22,
      color: colors.text,
    },
    fieldGroup: {
      gap: spacing.xs,
    },
    label: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontFamily: fonts.body,
      color: colors.text,
      backgroundColor: colors.cardSoft,
      fontSize: 16,
    },
    row: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    half: {
      flex: 1,
    },
    priorityRow: {
      flexDirection: "row",
      gap: spacing.xs,
    },
    priorityPill: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.full,
      paddingVertical: spacing.xs,
      alignItems: "center",
      backgroundColor: colors.cardSoft,
    },
    prioritySelected: {
      borderColor: colors.primary,
      backgroundColor: colors.backgroundAlt,
    },
    priorityLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 12,
    },
    priorityLabelSelected: {
      color: colors.primaryDark,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    actionItem: {
      flex: 1,
    },
  });
}
