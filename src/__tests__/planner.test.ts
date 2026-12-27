import { combineDateAndTime } from "../utils/date";
import { taskSchema } from "../utils/validation";
import { advance, idle, left, start, pause } from "../utils/timer";
import {
  applyPatch,
  emptySnapshot,
  enqueue,
  mergeRemote,
} from "../services/planner";
import { periodPatch, periodView } from "../services/periodService";
import {
  defaultPomodoroSettings as prefs,
  focusMinutes,
} from "../services/pomodoroService";
import {
  makeTask,
  completionPatch,
  taskPatch,
  selectTasks,
} from "../services/tasksService";
import {
  parseTaskFromTextFallback,
  parseTaskCommand,
  splitCommands,
} from "../services/chatbotService";
import { chatbotConfig } from "../config/chatbot";

const input = {
  title: "Prepare lunch",
  date: "2028-02-29",
  time: "12:30",
  priority: "medium" as const,
};
const now = combineDateAndTime("2028-02-29", "08:15")!;
const t = makeTask(input, "a", now);
describe("calendar round trips", () => {
  it.each([
    "2026-02-30",
    "2026-13-01",
    "2026-04-31",
    "2026-02-29",
    "2100-02-29",
    "2024-00-00",
  ])("rejects %s", (date) => {
    expect(combineDateAndTime(date, "00:00")).toBeNull();
    expect(taskSchema.safeParse({ ...input, date }).success).toBe(false);
  });
  it("accepts leap day", () =>
    expect(combineDateAndTime(input.date, "00:00")).toBeTruthy());
  it("rejects impossible times", () =>
    expect(combineDateAndTime(input.date, "25:90")).toBeNull());
  it("keeps local date in history", () => {
    const d = applyPatch(
      {},
      periodPatch({}, { date: "2024-02-29", cycleLength: 30, durationDays: 4 }),
    );
    const view = periodView(d.period);
    expect(view.startDates[0].date).toBe("2024-02-29");
    expect(new Date(view.startDates[0].timestamp).getDate()).toBe(29);
    expect(view.prediction?.nextPeriodDate).toBe("2024-03-30");
    expect(() => periodPatch(d.period, { date: "2024-02-29" })).toThrow();
    const edited = applyPatch(
      d,
      periodPatch(d.period, { date: "2024-02-28", editId: "2024-02-29" }),
    );
    expect(periodView(edited.period).startDates).toHaveLength(1);
    expect(periodView(edited.period).prediction?.nextPeriodDate).toBe(
      "2024-03-29",
    );
    expect(
      periodView(
        applyPatch(
          edited,
          periodPatch(edited.period, { removeId: "2024-02-28" }),
        ).period,
      ).prediction,
    ).toBeNull();
    expect(
      periodView(applyPatch(d, { period: null }).period).startDates,
    ).toHaveLength(0);
  });
  it.each([0, 17, 46, 22.5])("rejects invalid cycle %i", (cycleLength) =>
    expect(() => periodPatch({}, { cycleLength })).toThrow(),
  );
});
describe("deadline timer", () => {
  const running = start(idle(prefs), now, "focus1");
  it("preserves exact remaining time across a long pause and restart", () => {
    const paused = pause(running, now + 200123);
    const restored = JSON.parse(JSON.stringify(paused));
    expect(left(restored, now + 9e6)).toBe(1299877);
    const resumed = start(restored, now + 9e6, "ignored");
    expect(resumed.id).toBe("focus1");
    expect(left(resumed, now + 9e6 + 100)).toBe(1299777);
    expect(
      advance(resumed, { ...prefs, workMinutes: 40 }, resumed.deadline, "2")
        ?.session.durationSeconds,
    ).toBe(1500);
  });
  it("no unfinished completion on mode switch or reset", () => {
    expect(
      advance(idle(prefs, "short-break"), prefs, now + 1e8, "2"),
    ).toBeNull();
    expect(advance(pause(running, now + 10), prefs, now + 1e8, "2")).toBeNull();
  });
  it("never overcounts after a backward clock adjustment", () =>
    expect(left(running, now - 1e5)).toBe(running.duration));
  it("restores an overdue timer exactly once", () => {
    const complete = advance(
      JSON.parse(JSON.stringify(running)),
      prefs,
      now + 2e6,
      "b",
    )!;
    expect(complete.session.completedAt).toBe(running.deadline);
    expect(advance(complete.timer, prefs, now + 2e6, "b")).toBeNull();
    expect(complete.timer.mode).toBe("short-break");
    expect(focusMinutes([complete.session], now)).toBe(25);
  });
  it("auto transitions on the long-break interval", () => {
    const result = advance(
      { ...running, cycles: 3 },
      { ...prefs, autoStart: true },
      running.deadline,
      "b",
    )!;
    expect(result.timer.mode).toBe("long-break");
    expect(result.timer.phase).toBe("running");
    expect(
      advance(result.timer, prefs, result.timer.deadline, "c")!.timer.mode,
    ).toBe("work");
  });
});
describe("task changes", () => {
  it("clears both paths on delete", () =>
    expect(taskPatch("a", null)).toEqual({
      "tasks/a": null,
      "reminders/a": null,
    }));
  it("does not revive an alert on edit of completed task", () => {
    const current = applyPatch({}, completionPatch(t, true, {}, now)).tasks!.a;
    expect(current.reminderAt).toBeNull();
    const edited = makeTask(
      { ...input, title: "New title" },
      "a",
      now,
      current,
    );
    expect(edited.reminderAt).toBeNull();
    expect(taskPatch("a", edited)["reminders/a"]).toBeNull();
    expect(completionPatch(edited, false, {}, now)["reminders/a"]).toBeTruthy();
  });
  it("keeps stable IDs after offline restart, conflict and replay", () => {
    const a = enqueue(emptySnapshot(), taskPatch("a", t), false);
    const b = JSON.parse(JSON.stringify(a));
    const c = mergeRemote(b, {
      tasks: { a: { ...t, title: "Server value" }, b: { ...t, id: "b" } },
    });
    expect(c.data.tasks?.a.title).toEqual(t.title);
    expect(Object.keys(applyPatch(c.data, c.pending[0]).tasks!)).toHaveLength(
      2,
    );
    expect(
      mergeRemote(enqueue(b, taskPatch("a", null), false), { tasks: { a: t } })
        .data.tasks?.a,
    ).toBeUndefined();
    expect(emptySnapshot().data.tasks).toBeUndefined();
  });
  it("never syncs local-only plans", () =>
    expect(
      enqueue(emptySnapshot(true), taskPatch("a", t), true).pending,
    ).toHaveLength(0));
  it.each(["daily", "weekly", "monthly"] as const)(
    "generates a single %s successor",
    (repeat) => {
      const item = { ...t, repeat };
      const result = applyPatch({}, completionPatch(item, true, {}, now));
      const retry = applyPatch(
        result,
        completionPatch(item, true, result.tasks!, now),
      );
      expect(Object.values(retry.tasks!)).toHaveLength(2);
      expect(
        Object.values(retry.tasks!).filter((v) => !v.completed),
      ).toHaveLength(1);
    },
  );
  it("searches, sorts and filters 5000 records", () => {
    const all = Array.from({ length: 5000 }, (_, i) => ({
      ...t,
      id: String(i),
      category: "group " + i,
      completed: i % 2 === 0,
      createdAt: now + i,
    }));
    expect(selectTasks(all, "Today", "Newest", "", now)[0].id).toBe("4999");
    expect(selectTasks(all, "Done", "Priority", "", now)).toHaveLength(2500);
    expect(
      selectTasks(all, "Upcoming", "Due date", "group 4999", now),
    ).toHaveLength(1);
    expect(
      selectTasks(all, "Overdue", "Due date", "", now + 36000000),
    ).toHaveLength(2500);
  });
});
describe("local assistant", () => {
  const ref = new Date(2026, 3, 8, 10);
  it.each([
    ["Ajoute une tâche demain à 15h pour réviser.", "réviser"],
    ["ذكرني غدا مع الثالثة باش نقرا.", "نقرا"],
    ["Fekerni gheda m3a 3 n9ra.", "n9ra"],
  ])("understands %s", (text, title) => {
    const res = parseTaskFromTextFallback(text, ref);
    expect(res.date).toBe("2026-04-09");
    expect(res.time).toBe("15:00");
    expect(res.title).toContain(title);
  });
  it("splits independent commands", () =>
    expect(splitCommands("Read tomorrow; exercise daily")).toHaveLength(2));
  it("rejects invalid dates before normalization", () =>
    expect(() => parseTaskFromTextFallback("Read on 2026-02-30")).toThrow());
  it("requires a meaningful title", async () =>
    expect(parseTaskCommand("")).rejects.toThrow());
  it("falls back without credentials", async () =>
    expect((await parseTaskCommand("Read tomorrow")).usedFallback).toBe(true));
  it("recovers from malformed suggestions, errors and invalid dates", async () => {
    const previous = global.fetch;
    chatbotConfig.proxy = "https://example.invalid";
    try {
      global.fetch = jest
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce({
          ok: true,
          json: async () => {
            throw Error();
          },
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            provider: "groq",
            draft: { ...input, date: "2026-02-30" },
          }),
        });
      for (let i = 0; i < 3; i++)
        expect(
          (await parseTaskCommand("Read tomorrow", "test")).usedFallback,
        ).toBe(true);
      await parseTaskCommand("Review period records tomorrow", "test");
      expect(global.fetch).toHaveBeenCalledTimes(3);
    } finally {
      global.fetch = previous;
      chatbotConfig.proxy = "";
    }
  });
});
