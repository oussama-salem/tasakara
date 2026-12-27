import { CycleOverview } from "../components/CycleOverview";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useAppTheme } from "../context/ThemeContext";
import { usePeriodTracker } from "../hooks/usePeriodTracker";
import { useUserSettings } from "../hooks/useUserSettings";
import { useNow } from "../hooks/useNow";
import { fonts } from "../theme";
import {
  cycleCalendar,
  cycleReminders,
  endOnSelectedDay,
} from "../services/periodService";
import { requestNotificationPermissions } from "../services/notificationService";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { Label, Field, Choices, row, Toggle } from "../components/Controls";
import { PeriodStartRecord } from "../types";
import { TIME_PATTERN } from "../utils/date";

const dateKey = (d: Date) => format(d, "yyyy-MM-dd");
const short = (s: string) => format(parseISO(s), "d MMM yyyy");
const early = ["Off", "1 day", "2 days", "3 days", "7 days"] as const;
const leads = [0, 1, 2, 3, 7];
export function PeriodTrackerScreen() {
  const { colors, dark, reduced, fr } = useAppTheme();
  const {
    periodData,
    saveStartDate,
    updatePreferences,
    deleteStartDate,
    resetAllData,
  } = usePeriodTracker();
  const { cycleLength, periodDuration, startDates, prediction } = periodData;
  const { settings, device, update, deviceUpdate } = useUserSettings();
  const scroll = useRef<ScrollView>(null);
  const now = useNow(60000);
  const today = dateKey(new Date(now));
  const [month, view] = useState(() => startOfMonth(new Date()));
  const [selected, select] = useState(today);
  const [editing, edit] = useState<PeriodStartRecord | null>(null);
  const [cycle, setCycle] = useState(String(cycleLength));
  const [duration, setDuration] = useState(
    periodDuration ? String(periodDuration) : "",
  );
  const [message, show] = useState("");
  const [busy, lock] = useState(false);
  const [time, setTime] = useState(device.reminderTime);
  const endDate = endOnSelectedDay(startDates, selected, today);
  const current = startDates.find((r) => r.date === selected);
  const { days, intervals } = useMemo(
    () => cycleCalendar(startDates),
    [startDates],
  );
  const starts = useMemo(
    () => new Set(startDates.map((r) => r.date)),
    [startDates],
  );
  const dates = useMemo(() => {
    const first = startOfWeek(month, { weekStartsOn: 1 }),
      last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    const result: Date[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) result.push(d);
    return result;
  }, [month]);
  useEffect(() => setCycle(String(cycleLength)), [cycleLength]);
  useEffect(() => {
    if (!editing)
      setDuration(String(current?.durationDays ?? periodDuration ?? ""));
  }, [editing, current?.durationDays, periodDuration, selected]);
  function pick(date: string) {
    select(date);
    view(startOfMonth(parseISO(date)));
    show("");
  }
  function top() {
    scroll.current?.scrollTo({ y: 0, animated: !reduced });
  }
  function begin(record: PeriodStartRecord) {
    pick(record.date);
    edit(record);
    setDuration(String(record.durationDays ?? ""));
    top();
  }
  async function run(fn: () => Promise<void>, feedback = "") {
    if (busy) return;
    lock(true);
    show("");
    try {
      await fn();
      show(feedback);
    } catch (e) {
      Alert.alert(
        "Cycle tracker",
        e instanceof Error ? e.message : "Unable to save. Please try again.",
      );
    } finally {
      lock(false);
    }
  }
  const input = () => ({
    cycleLength: Number(cycle),
    durationDays: duration.trim() ? Number(duration) : null,
  });
  function save() {
    void run(
      async () => {
        await saveStartDate({
          ...input(),
          date: selected,
          editId: editing?.id,
        });
        edit(null);
      },
      "Saved · " + short(selected),
    );
  }
  function confirm(record?: PeriodStartRecord) {
    const title = record
      ? "Delete " + short(record.date) + "?"
      : "Erase all cycle history?";
    const action = () =>
      void run(
        async () => {
          if (record) await deleteStartDate(record.id);
          else {
            await resetAllData();
            pick(today);
          }
          edit(null);
          top();
        },
        record ? "Entry removed." : "Cycle data cleared.",
      );
    if (Platform.OS === "web") {
      if (window.confirm(title)) action();
      return;
    }
    Alert.alert(title, "This cannot be undone.", [
      { text: "Cancel" },
      { text: "Delete", style: "destructive", onPress: action },
    ]);
  }
  const periodColor = dark ? "#783651" : "#FFD0E0";
  const fertileColor = dark ? "#164B47" : "#D6F3E9";
  const ring = dark ? "#D1A4FF" : "#7948AD";
  const enabled = settings.remindersEnabled && device.privateReminders;
  const pending = enabled ? cycleReminders(periodData, device, now) : [];
  function changeTime(value: string) {
    if (!TIME_PATTERN.test(value)) {
      Alert.alert("Use 24-hour time", "Enter a time like 09:00.");
      return;
    }
    setTime(value);
    void run(() => deviceUpdate({ reminderTime: value }));
  }
  function pickTime() {
    const value = new Date();
    const [h, m] = device.reminderTime.split(":").map(Number);
    value.setHours(h, m);
    DateTimePickerAndroid.open({
      mode: "time",
      value,
      is24Hour: true,
      onChange: (e, d) => {
        if (e.type === "set" && d) changeTime(format(d, "HH:mm"));
      },
    });
  }
  return (
    <ScreenContainer scrollRef={scroll}>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Label big>{fr ? "Mon cycle" : "My cycle"}</Label>
        <AnimatedButton
          label={fr ? "Aujourd’hui" : "Today"}
          variant="ghost"
          onPress={() => pick(today)}
        />
      </View>
      <CycleOverview
        data={periodData}
        today={today}
        jump={(date) => {
          pick(date);
          edit(null);
          top();
        }}
      />
      <GlassCard>
        <View
          style={[row, { justifyContent: "space-between", flexWrap: "nowrap" }]}
        >
          <Pressable
            accessibilityLabel="Previous month"
            hitSlop={10}
            onPress={() => view((m) => addMonths(m, -1))}
          >
            <Ionicons
              name="chevron-back-circle-outline"
              size={30}
              color={colors.primaryDark}
            />
          </Pressable>
          <Label title>{format(month, "MMMM yyyy")}</Label>
          <Pressable
            accessibilityLabel="Next month"
            hitSlop={10}
            onPress={() => view((m) => addMonths(m, 1))}
          >
            <Ionicons
              name="chevron-forward-circle-outline"
              size={30}
              color={colors.primaryDark}
            />
          </Pressable>
        </View>
        <View style={{ flexDirection: "row" }}>
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <Text
              key={d}
              style={{
                width: "14.28%",
                textAlign: "center",
                color: colors.textMuted,
                fontFamily: fonts.bodyStrong,
              }}
            >
              {d}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {dates.map((d) => {
            const date = dateKey(d),
              period = days.has(date),
              start = starts.has(date);
            const fertile =
              prediction &&
              date >= prediction.fertilityWindowStart &&
              date <= prediction.fertilityWindowEnd;
            const ovulation = date === prediction?.ovulationDate,
              active = date === selected;
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={
                  date + (start ? " start" : period ? " period" : "")
                }
                accessibilityState={{ selected: active }}
                onPress={() => pick(date)}
                style={{ width: "14.28%", padding: 2 }}
              >
                <View
                  style={{
                    minHeight: 37,
                    justifyContent: "center",
                    alignItems: "center",
                    borderRadius: 15,
                    backgroundColor: period
                      ? periodColor
                      : fertile
                        ? fertileColor
                        : colors.card,
                    borderWidth: active || ovulation ? 2 : 1,
                    borderColor: active
                      ? colors.primary
                      : ovulation
                        ? ring
                        : date === today
                          ? colors.textMuted
                          : "transparent",
                  }}
                >
                  <Text
                    maxFontSizeMultiplier={1.45}
                    style={{
                      fontFamily: fonts.bodyStrong,
                      fontSize: 15,
                      color: isSameMonth(d, month)
                        ? colors.text
                        : colors.textMuted,
                    }}
                  >
                    {format(d, "d")}
                  </Text>
                  {(start || date === prediction?.nextPeriodDate) && (
                    <View
                      style={{
                        position: "absolute",
                        bottom: 2,
                        borderRadius: 3,
                        width: start ? 6 : 14,
                        height: 4,
                        backgroundColor: colors.primary,
                      }}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={row}>
          {[
            ["Period", periodColor],
            ["Fertile window", fertileColor],
            ["Ovulation", ring],
          ].map(([label, color]) => (
            <View key={label} style={[row, { gap: 4 }]}>
              <View
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 6,
                  backgroundColor: color,
                }}
              />
              <Label muted>{label}</Label>
            </View>
          ))}
        </View>
        <Label muted>Dot · recorded start Line · estimated next start</Label>
      </GlassCard>
      <GlassCard>
        <Label title>
          {editing
            ? "Move or edit " + short(editing.date)
            : current
              ? "Recorded start"
              : "Selected day"}
        </Label>
        <Label>{short(selected)}</Label>
        {editing && (
          <Label muted>
            Tap a different start date on the calendar to move this record.
          </Label>
        )}
        <View style={row}>
          <View style={{ flex: 1 }}>
            <Field
              label="Cycle days"
              value={cycle}
              onChangeText={setCycle}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Period days"
              placeholder="Optional"
              value={duration}
              onChangeText={setDuration}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        </View>
        {!current && !editing && endDate && (
          <AnimatedButton
            variant="secondary"
            label={"Set as last day · " + endDate.durationDays + " days"}
            onPress={() =>
              Alert.alert(
                "Update period duration?",
                "Record " +
                  endDate.durationDays +
                  " days from " +
                  short(endDate.date) +
                  " through " +
                  short(selected) +
                  "?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Save duration",
                    onPress: () =>
                      void run(async () => {
                        await saveStartDate(endDate);
                        pick(endDate.date);
                      }, "Duration saved."),
                  },
                ],
              )
            }
          />
        )}
        {current && !editing ? (
          <View style={row}>
            <AnimatedButton
              label="Edit entry"
              style={{ flexGrow: 1 }}
              onPress={() => begin(current)}
            />
            <AnimatedButton
              label="Delete"
              variant="ghost"
              onPress={() => confirm(current)}
            />
          </View>
        ) : (
          <AnimatedButton
            label={editing ? "Save entry" : "Log start"}
            loading={busy}
            disabled={selected > today}
            onPress={save}
          />
        )}
        {selected > today && (
          <Label muted>Only past or current starts can be recorded.</Label>
        )}
        {editing ? (
          <AnimatedButton
            label="Cancel edit"
            variant="ghost"
            onPress={() => {
              pick(editing.date);
              edit(null);
            }}
          />
        ) : (
          <AnimatedButton
            label="Save cycle settings"
            variant="ghost"
            onPress={() =>
              void run(
                () =>
                  updatePreferences({
                    cycleLength: Number(cycle),
                    periodDuration: input().durationDays,
                  }),
                "Settings saved.",
              )
            }
          />
        )}
        {!!message && <Label muted>{message}</Label>}
      </GlassCard>
      <GlassCard>
        <Label title>Estimates</Label>
        {prediction ? (
          <>
            <Label>Next period · {short(prediction.nextPeriodDate)}</Label>
            <Label muted>Ovulation · {short(prediction.ovulationDate)}</Label>
            <Label muted>
              Fertile window · {short(prediction.fertilityWindowStart)} –{" "}
              {short(prediction.fertilityWindowEnd)}
            </Label>
            {prediction.nextPeriodDate < today && (
              <Label muted>
                This estimate has passed. Log the next actual start to update
                it.
              </Label>
            )}
          </>
        ) : (
          <Label muted>
            Select a day and log your first start to see estimates.
          </Label>
        )}
        <Label muted>
          {intervals.length
            ? "Recorded cycles range from " +
              Math.min(...intervals) +
              " to " +
              Math.max(...intervals) +
              " days. "
            : "Limited history. "}
          Estimates use your {cycleLength}-day setting and may be unreliable
          with irregular cycles. Do not use for contraception or diagnosis.
        </Label>
      </GlassCard>
      <GlassCard>
        <Label title>Cycle reminders</Label>
        <Toggle
          label="Private reminders"
          value={enabled}
          onChange={(v) =>
            void run(async () => {
              if (v && !(await requestNotificationPermissions()))
                throw Error("Allow notifications in Android settings first.");
              if (v && !settings.remindersEnabled)
                await update({ remindersEnabled: true });
              await deviceUpdate({ privateReminders: v });
            })
          }
        />
        <Label muted>
          Alerts say “You have a private reminder.” They never show cycle
          details. Turning this on also enables app notifications.
        </Label>
        {enabled && (
          <>
            <Label muted>Before your next estimated start</Label>
            <Choices
              values={early}
              value={early[leads.indexOf(device.earlyDays)]}
              onChange={(v) =>
                void run(() =>
                  deviceUpdate({ earlyDays: leads[early.indexOf(v)] }),
                )
              }
            />
            <Toggle
              label="Estimated start day"
              value={device.estimatedDay}
              onChange={(estimatedDay) =>
                void run(() => deviceUpdate({ estimatedDay }))
              }
            />
            <Toggle
              label="Estimated ovulation day"
              value={device.ovulationReminder}
              onChange={(ovulationReminder) =>
                void run(() => deviceUpdate({ ovulationReminder }))
              }
            />
            {Platform.OS === "android" ? (
              <AnimatedButton
                label={"Reminder time · " + device.reminderTime}
                variant="secondary"
                onPress={pickTime}
              />
            ) : (
              <>
                <Field label="Time" value={time} onChangeText={setTime} />
                <AnimatedButton
                  label="Update time"
                  onPress={() => changeTime(time)}
                />
              </>
            )}
            <Label muted>
              {pending.length
                ? "Next planned alert · " + format(pending[0], "d MMM, HH:mm")
                : "No upcoming alerts. Check the selected days and your last record."}
            </Label>
          </>
        )}
      </GlassCard>
      <GlassCard>
        <Label title>Cycle history</Label>
        {!!intervals.length && (
          <>
            <Label muted>Days between starts · most recent first</Label>
            {intervals.slice(0, 6).map((n, i) => (
              <View
                key={startDates[i].id}
                style={[row, { flexWrap: "nowrap" }]}
              >
                <Label muted>
                  {format(parseISO(startDates[i].date), "d MMM")}
                </Label>
                <View
                  style={{
                    flex: 1,
                    height: 10,
                    backgroundColor: colors.backgroundAlt,
                    borderRadius: 8,
                  }}
                >
                  <View
                    style={{
                      height: 10,
                      borderRadius: 8,
                      backgroundColor: colors.secondary,
                      width: ((100 * n) /
                        Math.max(45, ...intervals.slice(0, 6)) +
                        "%") as `${number}%`,
                    }}
                  />
                </View>
                <Label>{n} days</Label>
              </View>
            ))}
          </>
        )}
        {!startDates.length && <Label muted>No starts recorded yet.</Label>}
        {startDates.map((r) => (
          <View
            key={r.id}
            style={[
              row,
              {
                borderTopWidth: 1,
                borderColor: colors.border,
                paddingVertical: 8,
              },
            ]}
          >
            <View style={{ flexGrow: 1 }}>
              <Label>{short(r.date)}</Label>
              <Label muted>
                {r.durationDays
                  ? r.durationDays + " days"
                  : "Duration not recorded"}
              </Label>
            </View>
            <AnimatedButton
              variant="ghost"
              label="Edit"
              onPress={() => begin(r)}
            />
            <Pressable
              accessibilityLabel={"Remove " + r.date}
              onPress={() => confirm(r)}
              style={{ padding: 10 }}
            >
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
            </Pressable>
          </View>
        ))}
        {!!startDates.length && (
          <AnimatedButton
            label="Reset cycle history"
            variant="danger"
            onPress={() => confirm()}
          />
        )}
      </GlassCard>
    </ScreenContainer>
  );
}
