import { useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { parseTaskCommand } from "../services/chatbotService";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useTasks } from "../hooks/useTasks";
import { fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { ParsedTaskDraft } from "../types";

export function AssistantScreen() {
  const { user } = useAuth();
  const { colors, gradients } = useAppTheme();
  const styles = useMemo(
    () =>
      createStyles({
        border: colors.border,
        cardSoft: colors.cardSoft,
        secondary: colors.secondary,
        text: colors.text,
        textMuted: colors.textMuted,
      }),
    [colors.border, colors.cardSoft, colors.secondary, colors.text, colors.textMuted],
  );

  const { create } = useTasks(user?.uid);
  const [command, setCommand] = useState("");
  const [draft, setDraft] = useState<ParsedTaskDraft | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const parseCommand = async () => {
    setLoading(true);
    setInfo(null);
    try {
      const result = await parseTaskCommand(command);
      setDraft(result.draft);

      if (result.usedFallback) {
        setInfo(
          "Cloud AI APIs were unavailable, so Taskara used a free local parser for this command.",
        );
      } else {
        setInfo(`Parsed by ${result.provider.toUpperCase()} with confidence ${Math.round(result.draft.confidence * 100)}%.`);
      }
    } catch (error) {
      setInfo(error instanceof Error ? error.message : "Could not parse command.");
    } finally {
      setLoading(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    setInfo(null);
    try {
      await create({
        title: draft.title,
        date: draft.date,
        time: draft.time,
        priority: draft.priority,
        source: "chatbot",
      });
      setInfo("Task saved to Firebase and synced to all devices.");
      setCommand("");
      setDraft(null);
    } catch (error) {
      setInfo(error instanceof Error ? error.message : "Failed to save parsed task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <LinearGradient colors={gradients.assistant} style={styles.hero}>
        <Text style={styles.title}>AI Task Assistant</Text>
        <Text style={styles.subtitle}>
          Try: "Add task tomorrow at 3PM to revise chapter 5 with high priority"
        </Text>
      </LinearGradient>

      <GlassCard>
        <Text style={styles.label}>Command</Text>
        <TextInput
          multiline
          numberOfLines={4}
          value={command}
          onChangeText={setCommand}
          placeholder="Add task tomorrow at 3PM..."
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          textAlignVertical="top"
        />
        <AnimatedButton label="Parse Command" onPress={parseCommand} loading={loading} />
      </GlassCard>

      {loading ? <ActivityIndicator color={colors.primary} /> : null}

      {draft ? (
        <GlassCard>
          <Text style={styles.resultTitle}>Structured Task</Text>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Title</Text>
            <Text style={styles.resultValue}>{draft.title}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Date</Text>
            <Text style={styles.resultValue}>{draft.date}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Time</Text>
            <Text style={styles.resultValue}>{draft.time}</Text>
          </View>
          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Priority</Text>
            <Text style={styles.resultValue}>{draft.priority}</Text>
          </View>

          <AnimatedButton label="Save Parsed Task" variant="secondary" onPress={saveDraft} loading={saving} />
        </GlassCard>
      ) : null}

      {info ? <Text style={styles.info}>{info}</Text> : null}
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
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.xs,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 27,
      color: colors.text,
    },
    subtitle: {
      fontFamily: fonts.body,
      color: colors.textMuted,
      lineHeight: 20,
    },
    label: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    input: {
      minHeight: 108,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      fontFamily: fonts.body,
      color: colors.text,
      backgroundColor: colors.cardSoft,
      fontSize: 15,
    },
    resultTitle: {
      fontFamily: fonts.heading,
      fontSize: 22,
      color: colors.text,
      marginBottom: spacing.xs,
    },
    resultRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.xs,
    },
    resultLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    resultValue: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 14,
    },
    info: {
      textAlign: "center",
      color: colors.secondary,
      fontFamily: fonts.bodyStrong,
      lineHeight: 20,
    },
  });
}
