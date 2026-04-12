import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { usePeriodTracker } from "../hooks/usePeriodTracker";
import { fonts, radius, spacing } from "../theme";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

function isInFertilityWindow(date: string, start: string | null, end: string | null) {
  if (!start || !end) {
    return false;
  }
  return date >= start && date <= end;
}

export function PeriodTrackerScreen() {
  const { user } = useAuth();
  const { colors, gradients } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { periodData, saveStartDate, updatePreferences, deleteStartDate, resetAllData } = usePeriodTracker(
    user?.uid,
  );

  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [cycleLengthInput, setCycleLengthInput] = useState(String(periodData.cycleLength));
  const [periodDurationInput, setPeriodDurationInput] = useState(
    periodData.periodDuration ? String(periodData.periodDuration) : "",
  );
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  useEffect(() => {
    setCycleLengthInput(String(periodData.cycleLength));
    setPeriodDurationInput(periodData.periodDuration ? String(periodData.periodDuration) : "");
  }, [periodData.cycleLength, periodData.periodDuration]);

  useEffect(() => {
    if (periodData.startDates.length === 0) {
      setSelectedEntryId(null);
      return;
    }

    if (selectedEntryId && periodData.startDates.some((record) => record.id === selectedEntryId)) {
      return;
    }

    const selectedByDate = periodData.startDates.find((record) => record.date === selectedDate);
    setSelectedEntryId(selectedByDate?.id ?? periodData.startDates[0]?.id ?? null);
  }, [periodData.startDates, selectedDate, selectedEntryId]);

  const startDateSet = useMemo(
    () => new Set(periodData.startDates.map((record) => record.date)),
    [periodData.startDates],
  );

  const selectedEntry = useMemo(
    () => periodData.startDates.find((record) => record.id === selectedEntryId) ?? null,
    [periodData.startDates, selectedEntryId],
  );

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(visibleMonth);
    const monthEnd = endOfMonth(visibleMonth);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days: Date[] = [];
    let current = gridStart;

    while (current <= gridEnd) {
      days.push(current);
      current = addDays(current, 1);
    }

    return days;
  }, [visibleMonth]);

  const parseCycleLength = () => {
    const parsed = Number.parseInt(cycleLengthInput, 10);
    if (!Number.isFinite(parsed)) {
      return periodData.cycleLength;
    }
    return Math.max(18, Math.min(parsed, 45));
  };

  const parseDuration = () => {
    const trimmed = periodDurationInput.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) {
      return periodData.periodDuration;
    }
    return Math.max(1, Math.min(parsed, 10));
  };

  const savePeriodDate = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const cycleLength = parseCycleLength();
      const durationDays = parseDuration();
      await saveStartDate({
        date: selectedDate,
        durationDays,
        cycleLength,
      });
      setCycleLengthInput(String(cycleLength));
      setPeriodDurationInput(durationDays ? String(durationDays) : "");
      setStatus("Period start saved and predictions updated.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save period date.");
    } finally {
      setSaving(false);
    }
  };

  const savePreferences = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const cycleLength = parseCycleLength();
      const periodDuration = parseDuration();
      await updatePreferences({ cycleLength, periodDuration });
      setCycleLengthInput(String(cycleLength));
      setPeriodDurationInput(periodDuration ? String(periodDuration) : "");
      setStatus("Cycle preferences updated.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update preferences.");
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async () => {
    if (!selectedEntry) {
      setStatus("Select a period entry from history before deleting.");
      return;
    }

    setSaving(true);
    setStatus(null);

    try {
      await deleteStartDate(selectedEntry.id);
      setStatus("Period entry deleted.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete period entry.");
    } finally {
      setSaving(false);
    }
  };

  const resetTracker = async () => {
    setSaving(true);
    setStatus(null);
    try {
      await resetAllData();
      setSelectedDate(format(new Date(), "yyyy-MM-dd"));
      setSelectedEntryId(null);
      setStatus("All period data reset.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not reset period data.");
    } finally {
      setSaving(false);
    }
  };

  const confirmReset = () => {
    if (typeof Alert?.alert === "function") {
      Alert.alert(
        "Reset all period data?",
        "This deletes all logged period starts and prediction history. This cannot be undone.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Reset all data",
            style: "destructive",
            onPress: () => {
              resetTracker();
            },
          },
        ],
      );
      return;
    }

    resetTracker();
  };

  return (
    <ScreenContainer>
      <LinearGradient colors={gradients.period} style={styles.hero}>
        <Text style={styles.title}>Period Tracker</Text>
        <Text style={styles.subtitle}>Track your cycle, ovulation, and fertility window with soft reminders.</Text>
      </LinearGradient>

      <Animated.View style={{ opacity: fadeAnim }}>
        <GlassCard style={styles.calendarCard}>
          <View style={styles.calendarHeader}>
            <AnimatedButton
              label="Prev"
              variant="ghost"
              onPress={() => setVisibleMonth((current) => addMonths(current, -1))}
              style={styles.monthSwitchButton}
            />
            <Text style={styles.monthLabel}>{format(visibleMonth, "MMMM yyyy")}</Text>
            <AnimatedButton
              label="Next"
              variant="ghost"
              onPress={() => setVisibleMonth((current) => addMonths(current, 1))}
              style={styles.monthSwitchButton}
            />
          </View>

          <View style={styles.weekHeaderRow}>
            {weekDays.map((day) => (
              <Text key={day} style={styles.weekHeaderLabel}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarDays.map((day) => {
              const key = dateKey(day);
              const isSelected = key === selectedDate;
              const isCurrentMonth = isSameMonth(day, visibleMonth);
              const isPeriodStart = startDateSet.has(key);
              const isOvulation = periodData.prediction?.ovulationDate === key;
              const inFertilityRange = isInFertilityWindow(
                key,
                periodData.prediction?.fertilityWindowStart ?? null,
                periodData.prediction?.fertilityWindowEnd ?? null,
              );

              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    setSelectedDate(key);
                    setStatus(null);
                    const selectedRecord = periodData.startDates.find((record) => record.date === key);
                    setSelectedEntryId(selectedRecord?.id ?? null);
                  }}
                  style={[
                    styles.dayCell,
                    !isCurrentMonth ? styles.dayCellMuted : null,
                    inFertilityRange ? styles.dayCellFertility : null,
                    isPeriodStart ? styles.dayCellPeriod : null,
                    isOvulation ? styles.dayCellOvulation : null,
                    isSelected ? styles.dayCellSelected : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayLabel,
                      !isCurrentMonth ? styles.dayLabelMuted : null,
                      isSelected ? styles.dayLabelSelected : null,
                    ]}
                  >
                    {format(day, "d")}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.calendarHint}>
            Tap a date to log a period start. Highlight colors show recorded starts, ovulation, and fertility window.
          </Text>
        </GlassCard>
      </Animated.View>

      <GlassCard>
        <Text style={styles.sectionTitle}>Cycle Preferences</Text>
        <View style={styles.inputRow}>
          <View style={styles.field}>
            <Text style={styles.inputLabel}>Cycle Length (days)</Text>
            <TextInput
              value={cycleLengthInput}
              onChangeText={setCycleLengthInput}
              keyboardType="numeric"
              placeholder="28"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.inputLabel}>Period Duration (optional)</Text>
            <TextInput
              value={periodDurationInput}
              onChangeText={setPeriodDurationInput}
              keyboardType="numeric"
              placeholder="5"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.actionRow}>
          <AnimatedButton
            label="Save Preferences"
            variant="secondary"
            onPress={savePreferences}
            loading={saving}
            style={styles.actionButton}
          />
          <AnimatedButton
            label="Log Selected Start Date"
            onPress={savePeriodDate}
            loading={saving}
            style={styles.actionButton}
          />
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.sectionTitle}>Predictions</Text>
        <View style={styles.predictionRow}>
          <Text style={styles.predictionLabel}>Next Period</Text>
          <Text style={styles.predictionValue}>{periodData.prediction?.nextPeriodDate ?? "-"}</Text>
        </View>
        <View style={styles.predictionRow}>
          <Text style={styles.predictionLabel}>Ovulation</Text>
          <Text style={styles.predictionValue}>{periodData.prediction?.ovulationDate ?? "-"}</Text>
        </View>
        <View style={styles.predictionRow}>
          <Text style={styles.predictionLabel}>Fertility Window</Text>
          <Text style={styles.predictionValue}>
            {periodData.prediction
              ? `${periodData.prediction.fertilityWindowStart} to ${periodData.prediction.fertilityWindowEnd}`
              : "-"}
          </Text>
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={styles.sectionTitle}>Recent Period Starts</Text>
        {periodData.startDates.slice(0, 6).map((record) => (
          <Pressable
            key={record.id}
            onPress={() => {
              setSelectedEntryId(record.id);
              setSelectedDate(record.date);
              setVisibleMonth(startOfMonth(new Date(record.timestamp)));
              setStatus(null);
            }}
            style={[styles.historyRow, selectedEntryId === record.id ? styles.historyRowSelected : null]}
          >
            <View style={styles.historyDateBlock}>
              <Text style={styles.historyDate}>{record.date}</Text>
              <Text style={styles.historyMeta}>
                {record.durationDays ? `${record.durationDays} days` : "Duration not set"}
              </Text>
            </View>
            {selectedEntryId === record.id ? <Text style={styles.historySelected}>Selected</Text> : null}
          </Pressable>
        ))}
        {periodData.startDates.length === 0 ? (
          <Text style={styles.emptyHistory}>No logged period starts yet.</Text>
        ) : null}
      </GlassCard>

      <GlassCard>
        <Text style={styles.sectionTitle}>Data Controls</Text>
        <Text style={styles.controlHint}>
          {selectedEntry ? `Selected entry: ${selectedEntry.date}` : "Select an entry from history to delete it."}
        </Text>
        <View style={styles.actionRow}>
          <AnimatedButton
            label="Delete entry"
            variant="danger"
            onPress={deleteEntry}
            loading={saving}
            disabled={!selectedEntry}
            style={styles.actionButton}
          />
          <AnimatedButton
            label="Reset all data"
            variant="ghost"
            onPress={confirmReset}
            loading={saving}
            style={[styles.actionButton, styles.resetButton]}
          />
        </View>
      </GlassCard>

      {status ? <Text style={styles.status}>{status}</Text> : null}
    </ScreenContainer>
  );
}

function createStyles(colors: {
  backgroundAlt: string;
  border: string;
  cardSoft: string;
  primary: string;
  primaryDark: string;
  secondary: string;
  text: string;
  textMuted: string;
  danger: string;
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
      lineHeight: 20,
    },
    calendarCard: {
      gap: spacing.sm,
    },
    calendarHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    monthSwitchButton: {
      minWidth: 92,
    },
    monthLabel: {
      fontFamily: fonts.heading,
      color: colors.text,
      fontSize: 20,
      textAlign: "center",
      flex: 1,
    },
    weekHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: spacing.xs,
    },
    weekHeaderLabel: {
      width: "14.2%",
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: fonts.bodyStrong,
      fontSize: 12,
    },
    calendarGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      marginTop: spacing.xs,
      gap: 6,
    },
    dayCell: {
      width: "13.6%",
      aspectRatio: 1,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FFFFFF",
    },
    dayCellMuted: {
      opacity: 0.45,
    },
    dayCellSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dayCellPeriod: {
      backgroundColor: colors.backgroundAlt,
      borderColor: colors.primaryDark,
    },
    dayCellOvulation: {
      borderColor: colors.secondary,
      borderWidth: 2,
    },
    dayCellFertility: {
      backgroundColor: colors.cardSoft,
    },
    dayLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 13,
    },
    dayLabelMuted: {
      color: colors.textMuted,
    },
    dayLabelSelected: {
      color: "#FFFFFF",
    },
    calendarHint: {
      color: colors.textMuted,
      fontFamily: fonts.body,
      fontSize: 12,
      lineHeight: 18,
      marginTop: spacing.xs,
    },
    sectionTitle: {
      fontFamily: fonts.heading,
      fontSize: 22,
      color: colors.text,
    },
    inputRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    field: {
      flex: 1,
      gap: spacing.xs,
    },
    inputLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      backgroundColor: colors.cardSoft,
      fontSize: 15,
    },
    actionRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
    },
    predictionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.xs,
      gap: spacing.sm,
    },
    predictionLabel: {
      fontFamily: fonts.bodyStrong,
      color: colors.textMuted,
      fontSize: 13,
    },
    predictionValue: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
      fontSize: 14,
      flexShrink: 1,
      textAlign: "right",
    },
    historyRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.xs,
    },
    historyRowSelected: {
      backgroundColor: colors.cardSoft,
      borderRadius: radius.md,
      paddingHorizontal: spacing.sm,
    },
    historyDateBlock: {
      gap: 2,
      flex: 1,
    },
    historyDate: {
      fontFamily: fonts.bodyStrong,
      color: colors.text,
    },
    historyMeta: {
      fontFamily: fonts.body,
      color: colors.textMuted,
    },
    historySelected: {
      fontFamily: fonts.bodyStrong,
      color: colors.primaryDark,
      fontSize: 12,
    },
    emptyHistory: {
      fontFamily: fonts.body,
      color: colors.textMuted,
      textAlign: "center",
    },
    controlHint: {
      color: colors.textMuted,
      fontFamily: fonts.body,
      lineHeight: 18,
    },
    resetButton: {
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: radius.full,
    },
    status: {
      textAlign: "center",
      color: colors.secondary,
      fontFamily: fonts.bodyStrong,
      lineHeight: 20,
    },
  });
}
