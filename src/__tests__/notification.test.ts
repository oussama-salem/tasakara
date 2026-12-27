import {
  pickDifferentRandomIndex,
  resolveTaskReminderTimestamp,
} from "../utils/notification";

describe("notification utilities", () => {
  it("avoids repeating the previous inactivity message index", () => {
    const next = pickDifferentRandomIndex(5, 2, () => 0.4);
    expect(next).toBe(3);
  });

  it("returns the same random index when there is no previous index", () => {
    const next = pickDifferentRandomIndex(5, null, () => 0.4);
    expect(next).toBe(2);
  });

  it("returns 0 when only one message exists", () => {
    expect(pickDifferentRandomIndex(1, 0, () => 0.9)).toBe(0);
  });

  it("schedules reminders 1 hour before when possible", () => {
    const now = 1_000_000;
    const dueAt = now + 4 * 60 * 60 * 1000;
    expect(resolveTaskReminderTimestamp(dueAt, now)).toBe(
      dueAt - 60 * 60 * 1000,
    );
  });

  it("falls back to 30 minutes before when 1 hour is too late", () => {
    const now = 1_000_000;
    const dueAt = now + 45 * 60 * 1000;
    expect(resolveTaskReminderTimestamp(dueAt, now)).toBe(
      dueAt - 30 * 60 * 1000,
    );
  });

  it("falls back to 10 minutes before when needed", () => {
    const now = 1_000_000;
    const dueAt = now + 20 * 60 * 1000;
    expect(resolveTaskReminderTimestamp(dueAt, now)).toBe(
      dueAt - 10 * 60 * 1000,
    );
  });

  it("skips reminders when the task is already too close", () => {
    const now = 1_000_000;
    const dueAt = now + 8 * 60 * 1000;
    expect(resolveTaskReminderTimestamp(dueAt, now)).toBeNull();
  });
});
