import { gymWeek, gymPatch, levels, schedules } from "../services/gym";
import { combineDateAndTime } from "../utils/date";
import { reminderList } from "../services/notificationService";
import { deviceDefaults } from "../services/settingsService";
jest.mock("expo-notifications", () => ({ setNotificationHandler: jest.fn() }));
const now = combineDateAndTime("2026-12-26", "15:00")!;
const options = {
  schedule: schedules[0],
  level: levels[0],
  time: "18:00",
  alerts: true,
};
const week = gymWeek(options, now);
it("schedules three spaced gym sessions across the year boundary", () => {
  expect(week.map((t) => t.date)).toEqual([
    "2026-12-28",
    "2026-12-30",
    "2027-01-01",
  ]);
  expect(
    week.every(
      (t) => t.checklist?.length === 7 && t.checklist.every((c) => !c.done),
    ),
  ).toBe(true);
  expect(Object.keys(gymPatch(week, {}, now))).toHaveLength(6);
});
it("supports alternate days with two sets and no alerts", () => {
  const alternate = gymWeek(
    { ...options, schedule: schedules[1], level: levels[1], alerts: false },
    now,
  );
  expect(alternate.map((t) => t.date)).toEqual([
    "2026-12-29",
    "2026-12-31",
    "2027-01-02",
  ]);
  expect(alternate[0].checklist?.[1].label).toContain("2 sets");
  expect(alternate.every((t) => t.reminderAt === null)).toBe(true);
});
it("protects prior workouts and leaves a full recovery day", () => {
  const saved = { [week[0].id]: week[0] };
  expect(() => gymPatch(week, saved, now)).toThrow(/rest day/);
  expect(() =>
    gymPatch(gymWeek({ ...options, schedule: schedules[1] }, now), saved, now),
  ).toThrow(/rest day/);
});
it("rolls past sessions to a future week and rejects stale previews", () => {
  const later = combineDateAndTime("2026-12-28", "18:00")!;
  expect(gymWeek(options, later)[0].date).toBe("2027-01-04");
  expect(() => gymPatch(week, {}, later)).toThrow(/passed/);
});
it("uses the normal reminder deadline and removes completed gym alerts", () => {
  const list = reminderList(week, deviceDefaults, 0, [], false, now);
  expect(list).toHaveLength(3);
  expect(list[0].at).toBe(combineDateAndTime(week[0].date, "17:30"));
  expect(list[0].expiresAt).toBe(combineDateAndTime(week[0].date, "18:00"));
  expect(
    reminderList(
      [{ ...week[0], completed: true }],
      deviceDefaults,
      0,
      [],
      true,
      now,
    ),
  ).toEqual([]);
});
