import { useState } from "react";
import { Pressable, View, Text } from "react-native";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { fr as french } from "date-fns/locale/fr";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../context/ThemeContext";
import type { Task } from "../types";
import { Label, row } from "./Controls";
import { GlassCard } from "./GlassCard";
import { fonts } from "../theme";

export function WeekAgenda({
  today,
  tasks,
  add,
  viewTasks,
}: {
  today: string;
  tasks: Task[];
  add: (date: string) => void;
  viewTasks: () => void;
}) {
  const { colors, fr } = useAppTheme();
  const [picked, pick] = useState("");
  const key = picked || today;
  const selected = parseISO(key);
  const locale = fr ? french : undefined;
  const monday = startOfWeek(selected, { weekStartsOn: 1 });
  const items = tasks.filter((t) => t.date === key);
  const shift = (days: number) =>
    pick(format(addDays(selected, days), "yyyy-MM-dd"));
  return (
    <GlassCard>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Label title>{fr ? "Ma semaine" : "Weekly agenda"}</Label>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => pick("")}
        >
          <Label>{fr ? "Aujourd’hui" : "Today"}</Label>
        </Pressable>
      </View>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={fr ? "Semaine précédente" : "Previous week"}
          onPress={() => shift(-7)}
          style={{ padding: 8 }}
        >
          <Ionicons name="chevron-back" color={colors.text} size={21} />
        </Pressable>
        <Label>{format(selected, "MMMM yyyy", { locale })}</Label>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={fr ? "Semaine suivante" : "Next week"}
          onPress={() => shift(7)}
          style={{ padding: 8 }}
        >
          <Ionicons name="chevron-forward" color={colors.text} size={21} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const date = addDays(monday, i);
          const day = format(date, "yyyy-MM-dd"),
            active = day === key;
          const color = active ? colors.primaryDark : colors.text;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={format(date, "EEEE d MMMM", { locale })}
              accessibilityState={{ selected: active }}
              key={day}
              onPress={() => pick(day)}
              style={{
                flex: 1,
                alignItems: "center",
                gap: 3,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: active ? color : "transparent",
                paddingVertical: 8,
                backgroundColor: active
                  ? colors.backgroundAlt
                  : colors.cardSoft,
              }}
            >
              <Text style={{ fontFamily: fonts.body, color, fontSize: 12 }}>
                {format(date, "EEEEEE", { locale })}
              </Text>
              <Text
                style={{ fontFamily: fonts.bodyStrong, color, fontSize: 16 }}
              >
                {date.getDate()}
              </Text>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: tasks.some(
                    (t) => !t.completed && t.date === day,
                  )
                    ? colors.primary
                    : "transparent",
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Label>{format(selected, "EEEE, d MMM", { locale })}</Label>
        <Pressable
          accessibilityRole="button"
          onPress={() => add(key)}
          hitSlop={8}
        >
          <Label>{fr ? "+ Tâche" : "+ Plan task"}</Label>
        </Pressable>
      </View>
      {!items.length && (
        <Label muted>{fr ? "Aucune tâche prévue." : "No tasks planned."}</Label>
      )}
      {items.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          onPress={viewTasks}
          style={[row, { flexWrap: "nowrap", paddingVertical: 5 }]}
        >
          <Ionicons
            name={t.completed ? "checkmark-circle" : "ellipse-outline"}
            size={19}
            color={t.completed ? colors.success : colors.primaryDark}
          />
          <View style={{ flex: 1 }}>
            <Label>{t.title}</Label>
          </View>
          <Label muted>{t.time}</Label>
        </Pressable>
      ))}
    </GlassCard>
  );
}
