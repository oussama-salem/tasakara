import { Pressable, Text, View } from "react-native";
import { format, parseISO } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../context/ThemeContext";
import { cycleSummary } from "../services/periodService";
import type { PeriodData } from "../types";
import { GlassCard } from "./GlassCard";
import { Label, row } from "./Controls";
import { Orbit } from "./Orbit";
import { fonts } from "../theme";
export function CycleOverview({
  data,
  today,
  jump,
}: {
  data: PeriodData;
  today: string;
  jump: (date: string) => void;
}) {
  const { colors } = useAppTheme();

  const summary = cycleSummary(data, today);
  const next = data.prediction?.nextPeriodDate;
  return (
    <GlassCard>
      <View style={[row, { flexWrap: "nowrap" }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              fontFamily: fonts.bodyStrong,
              fontSize: 12,
              letterSpacing: 1.4,
              color: colors.primaryDark,
            }}
          >
            {summary ? "DAY " + summary.day + "  /  CYCLE" : "START HERE"}
          </Text>
          <Label title>
            {!summary
              ? "Log your first day"
              : summary.until < 0
                ? "Update your dates"
                : summary.until === 0
                  ? "Estimated today"
                  : summary.until +
                    " day" +
                    (summary.until === 1 ? "" : "s") +
                    " to go"}
          </Label>
          <Label muted>
            {!summary || !next
              ? "No starts recorded yet."
              : summary.until < 0
                ? "The last estimate has passed. Record a new start when it happens."
                : "Next estimate · " + format(parseISO(next), "d MMM yyyy")}
          </Label>
        </View>
        <Orbit flower size={84} />
      </View>
      {summary && (
        <View
          style={{
            height: 6,
            overflow: "hidden",
            backgroundColor: colors.backgroundAlt,
            borderRadius: 6,
          }}
        >
          <View
            style={{
              width: (100 * summary.progress + "%") as `${number}%`,
              height: 6,
              borderRadius: 6,
              backgroundColor: colors.primary,
            }}
          />
        </View>
      )}
      <View style={[row, { justifyContent: "space-between" }]}>
        <Label muted>{data.cycleLength} day cycle</Label>
        {next && (
          <Pressable
            accessibilityRole="button"
            onPress={() => jump(next)}
            style={[row, { paddingVertical: 8 }]}
          >
            <Label>View estimate</Label>
            <Ionicons
              name="arrow-forward"
              size={18}
              color={colors.primaryDark}
            />
          </Pressable>
        )}
      </View>
    </GlassCard>
  );
}
