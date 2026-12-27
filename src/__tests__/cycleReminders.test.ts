import {
  cycleCalendar,
  cycleSummary,
  endOnSelectedDay,
  cycleReminders,
  periodPatch,
  periodView,
} from "../services/periodService";
import { applyPatch } from "../services/planner";
import { combineDateAndTime } from "../utils/date";
import { deviceDefaults } from "../services/settingsService";
const snapshot = applyPatch(
  {},
  periodPatch({}, { date: "2024-02-27", cycleLength: 28, durationDays: 5 }),
);
const data = periodView(snapshot.period);
const prefs = {
  ...deviceDefaults,
  privateReminders: true,
  ovulationReminder: true,
  reminderTime: "13:45",
};
const now = combineDateAndTime("2024-02-27", "12:00")!;
test("period duration spans the leap day and month boundary", () => {
  expect([...cycleCalendar(data.startDates).days]).toEqual([
    "2024-02-27",
    "2024-02-28",
    "2024-02-29",
    "2024-03-01",
    "2024-03-02",
  ]);
});
test("cycle reminders require explicit opt-in and history", () => {
  expect(cycleReminders(data, deviceDefaults, now)).toEqual([]);
  expect(cycleReminders(periodView(), prefs, now)).toEqual([]);
});
test("day before, predicted start and ovulation are independent local alerts", () => {
  expect(cycleReminders(data, prefs, now)).toEqual(
    ["2024-03-12", "2024-03-24", "2024-03-26"].map((d) =>
      combineDateAndTime(d, "13:45"),
    ),
  );
  expect(
    cycleReminders(data, { ...prefs, earlyDays: 0, estimatedDay: false }, now),
  ).toEqual([combineDateAndTime("2024-03-12", "13:45")]);
});
test("old alerts disappear after a correction, deletion or expiry", () => {
  const corrected = applyPatch(
    snapshot,
    periodPatch(snapshot.period, {
      editId: "2024-02-27",
      date: "2024-02-28",
      durationDays: 4,
    }),
  );
  const after = periodView(corrected.period);
  expect(cycleReminders(after, prefs, now)).toEqual(
    ["2024-03-13", "2024-03-25", "2024-03-27"].map((d) =>
      combineDateAndTime(d, "13:45"),
    ),
  );
  expect(
    cycleReminders(after, prefs, combineDateAndTime("2024-03-27", "13:45")!),
  ).toEqual([]);
  const removed = applyPatch(
    corrected,
    periodPatch(corrected.period, { removeId: "2024-02-28" }),
  );
  expect(cycleReminders(periodView(removed.period), prefs, now)).toEqual([]);
});
test("editing a start cannot overwrite another record", () => {
  const next = applyPatch(
    snapshot,
    periodPatch(snapshot.period, { date: "2024-03-28" }),
  );
  expect(() =>
    periodPatch(next.period, { editId: "2024-02-27", date: "2024-03-28" }),
  ).toThrow();
  expect(cycleCalendar(periodView(next.period).startDates).intervals).toEqual([
    30,
  ]);
});

test("overview counts first day inclusively across leap day", () => {
  expect(cycleSummary(data, "2024-02-27")).toMatchObject({ day: 1, until: 28 });
  expect(cycleSummary(data, "2024-03-01")).toMatchObject({ day: 4, until: 25 });
  expect(cycleSummary(periodView(), "2024-03-01")).toBeNull();
});
test("passed estimates stop at a full ring instead of inventing a new start", () => {
  expect(cycleSummary(data, "2024-03-27")).toMatchObject({
    until: -1,
    progress: 1,
  });
});
test("marking the last day updates the existing date and preserves the prediction", () => {
  const end = endOnSelectedDay(data.startDates, "2024-03-01", "2024-03-02")!;
  expect(end.durationDays).toBe(4);
  const updated = periodView(
    applyPatch(snapshot, periodPatch(snapshot.period, end)).period,
  );
  expect(updated.startDates).toHaveLength(1);
  expect(updated.startDates[0].durationDays).toBe(4);
  expect(updated.prediction?.nextPeriodDate).toBe(
    data.prediction?.nextPeriodDate,
  );
});
test("end-day shortcut excludes future, unchanged, invalid and very distant dates", () => {
  for (const d of [
    "2024-02-20",
    "2024-02-27",
    "2024-02-31",
    "2024-03-02",
    "2024-03-20",
    "2024-04-01",
  ])
    expect(endOnSelectedDay(data.startDates, d, "2024-03-23")).toBeNull();
});
