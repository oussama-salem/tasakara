import { useState } from "react";
import { Alert, Modal, Platform, View } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import { usePlanner } from "../context/PlannerContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { useTasks } from "../hooks/useTasks";
import { useNow } from "../hooks/useNow";
import { gymWeek, gymPatch, schedules, levels } from "../services/gym";
import { AnimatedButton } from "../components/AnimatedButton";
import { ScreenContainer } from "../components/ScreenContainer";
import { GlassCard } from "../components/GlassCard";
import { Label, Choices, Toggle, row } from "../components/Controls";

export function GymPlan({
  close,
  viewTasks,
}: {
  close: () => void;
  viewTasks: () => void;
}) {
  const store = usePlanner();
  const { settings } = useUserSettings();
  const [schedule, choose] = useState<(typeof schedules)[number]>(schedules[0]);
  const [level, change] = useState<(typeof levels)[number]>(levels[0]);
  const [time, setTime] = useState("18:00");
  const [alerts, toggle] = useState(settings.remindersEnabled);
  const [busy, lock] = useState(false);
  const [selected, select] = useState(0);
  const now = useNow(30000);
  const { tasks } = useTasks();
  const workouts = tasks.filter((t) => t.category === "Gym");
  const week = gymWeek(
    { level, schedule, time, alerts: alerts && settings.remindersEnabled },
    now,
  );
  const preview = week[selected];
  const existing = week.filter((t) => tasks.some((old) => old.id === t.id));
  function pickTime() {
    const date = new Date();
    const [h, m] = time.split(":").map(Number);
    date.setHours(h, m, 0, 0);
    DateTimePickerAndroid.open({
      value: date,
      mode: "time",
      is24Hour: true,
      onChange: (e, value) => {
        if (e.type === "set" && value) setTime(format(value, "HH:mm"));
      },
    });
  }
  async function add() {
    if (busy) return;
    lock(true);
    try {
      const fresh = gymWeek(
        { level, schedule, time, alerts: alerts && settings.remindersEnabled },
        Date.now(),
      );
      if (fresh[0].date !== week[0].date)
        throw Error("Review the new dates before saving.");
      await store.patch((data) => gymPatch(fresh, data.tasks));
      Alert.alert(
        "3 workouts added",
        "Tick each exercise in Tasks. You can edit or delete each session there.",
        [{ text: "Stay here" }, { text: "View tasks", onPress: viewTasks }],
      );
    } catch (e) {
      Alert.alert(
        "Gym plan",
        e instanceof Error ? e.message : "Could not save workouts.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <ScreenContainer>
        <View style={[row, { justifyContent: "space-between" }]}>
          <Label big>Gym plan</Label>
          <AnimatedButton variant="ghost" label="Close" onPress={close} />
        </View>
        <GlassCard>
          <Label title>Full body · 3 days</Label>
          <Label muted>
            Start light. Rest a full day between sessions. If you’re under 18,
            train with a qualified adult.
          </Label>
          <Choices values={schedules} value={schedule} onChange={choose} />
          <Label muted>Per exercise · 8–12 controlled reps</Label>
          <Choices values={levels} value={level} onChange={change} />
          {Platform.OS === "android" ? (
            <AnimatedButton
              variant="secondary"
              label={"Start time · " + time}
              onPress={pickTime}
            />
          ) : (
            <Choices
              values={["07:00", "12:00", "18:00", "20:00"]}
              value={time}
              onChange={setTime}
            />
          )}
          {settings.remindersEnabled ? (
            <Toggle
              label="Remind me 30 min before"
              value={alerts}
              onChange={toggle}
            />
          ) : (
            <Label muted>Notifications are off in Settings.</Label>
          )}
        </GlassCard>
        <GlassCard>
          <Label title>Your training week</Label>
          <Choices
            values={week.map((t) => format(parseISO(t.date), "EEE d MMM"))}
            value={format(parseISO(preview.date), "EEE d MMM")}
            onChange={(v) =>
              select(
                week.findIndex(
                  (t) => format(parseISO(t.date), "EEE d MMM") === v,
                ),
              )
            }
          />
          <Label>{preview.title}</Label>
          {preview.checklist?.map((c) => (
            <Label key={c.label} muted>
              {c.label}
            </Label>
          ))}
          <Label muted>
            Rest between sets and stop if you feel pain. Increase the effort
            gradually once each rep feels controlled.
          </Label>
          {alerts &&
            settings.remindersEnabled &&
            week.some((t) => !t.reminderAt) && (
              <Label muted>
                Alerts with less than 30 minutes’ notice will be skipped.
              </Label>
            )}
          {existing.length === 3 ? (
            <Label>Already in Tasks</Label>
          ) : (
            <AnimatedButton
              label="Add 3 workouts to Tasks"
              loading={busy}
              disabled={!store.current.known || busy}
              onPress={add}
            />
          )}
        </GlassCard>
        {workouts.length > 0 && (
          <GlassCard>
            <Label title>Workout log</Label>
            <Label>
              {workouts.filter((t) => t.completed).length} of {workouts.length}{" "}
              sessions complete
            </Label>
            {workouts
              .filter((t) => !t.completed)
              .slice(0, 3)
              .map((t) => (
                <Label muted key={t.id}>
                  {format(parseISO(t.date), "d MMM")} · {t.time} · {t.title} ·{" "}
                  {t.checklist?.filter((c) => c.done).length ?? 0}/
                  {t.checklist?.length ?? 0}
                </Label>
              ))}
            <AnimatedButton
              label="View tasks"
              variant="secondary"
              onPress={viewTasks}
            />
          </GlassCard>
        )}
      </ScreenContainer>
    </Modal>
  );
}
