import { useEffect, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { usePlanner, newId } from "../context/PlannerContext";
import { useTasks } from "../hooks/useTasks";
import { useUserSettings } from "../hooks/useUserSettings";
import { useNow } from "../hooks/useNow";
import { usePomodoro } from "../hooks/usePomodoro";
import { focusMinutes } from "../services/pomodoroService";
import { gymWeek, gymPatch, schedules, levels } from "../services/gym";
import { start, idle, left, pause } from "../utils/timer";
import { formatDuration } from "../utils/date";
import type { PomodoroSessionType } from "../types";
import { Card, Icon, Toggle, Select, useUI } from "./Shared";
import { TaskRow } from "./Tasks";

const modes = {
  work: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};
export function Timer({ mini = false }: { mini?: boolean }) {
  const store = usePlanner(),
    { run, nav } = useUI(),
    t = store.timer,
    now = useNow(t.phase === "running" ? 500 : 0);
  const remaining = left(t, now);
  const panel = useRef<HTMLElement>(null);
  const fallback = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [view, setView] = useState<"inline" | "fullscreen" | "dialog">(
    "inline",
  );
  const expanded = view !== "inline";
  const compact = mini && !expanded;
  const screenLabel = expanded ? "Exit full screen" : "Full screen";

  useEffect(() => {
    // The browser can leave fullscreen via Escape or its own window controls.
    const sync = () => {
      setView(
        document.fullscreenElement === panel.current ? "fullscreen" : "inline",
      );
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    const dialog = fallback.current;
    dialog?.showModal();
    // The overview and modal render a different button when switching views.
    if (expanded || restoreFocus.current)
      expandButton.current?.focus({ preventScroll: true });
    restoreFocus.current = expanded;
    return () => dialog?.close();
  }, [expanded]);

  async function toggleScreen() {
    const element = panel.current;
    if (!element) return;
    if (view === "dialog") {
      setView("inline");
    } else if (document.fullscreenElement === element) {
      await document.exitFullscreen();
    } else {
      try {
        await element.requestFullscreen();
      } catch {
        // A modal fills the tab on mobile browsers and restricted embeds.
        setView("dialog");
      }
    }
  }
  function change(mode: PomodoroSessionType) {
    if (t.phase !== "idle" && !confirm("Discard this unfinished timer?"))
      return;
    void run(() => store.setTimer((x) => idle(store.settings, mode, x.cycles)));
  }
  const screenButton = (
    <button
      ref={expandButton}
      className="screenToggle"
      aria-label={screenLabel}
      title={screenLabel}
      onClick={() => void run(toggleScreen)}
    >
      <Icon name={expanded ? "Collapse" : "Expand"} />
      {!compact && !expanded && <span>{screenLabel}</span>}
    </button>
  );
  const timer = (
    <section
      ref={panel}
      className={
        "timer" + (expanded ? " immersive" : compact ? " compact" : "")
      }
      aria-label="Pomodoro"
      onKeyDown={(e) => {
        if (e.key === "Escape" && view === "fullscreen") void run(toggleScreen);
      }}
    >
      {compact ? (
        <div className="between">
          <strong>{modes[t.mode]}</strong>
          <div className="row">
            {screenButton}
            <button aria-label="Open timer" onClick={() => nav("Focus")}>
              ↗
            </button>
          </div>
        </div>
      ) : (
        <div className="timerHeader">
          <div className="row" role="group" aria-label="Timer mode">
            {(Object.keys(modes) as PomodoroSessionType[]).map((key) => (
              <button
                key={key}
                aria-pressed={key === t.mode}
                onClick={() => {
                  if (key !== t.mode) change(key);
                }}
              >
                {modes[key]}
              </button>
            ))}
          </div>
          {screenButton}
        </div>
      )}
      <div
        className="dial"
        style={{
          background:
            "conic-gradient(#fcb376 " +
            (remaining / t.duration) * 360 +
            "deg,#ffffff22 0deg)",
        }}
      >
        <div>
          <strong role="timer">
            {formatDuration(Math.ceil(remaining / 1000))}
          </strong>
          <small>{t.phase === "paused" ? "Paused" : modes[t.mode]}</small>
        </div>
      </div>
      <div className="row timerActions">
        <button
          className="primary"
          onClick={() =>
            void run(() =>
              store.setTimer((x) =>
                x.phase === "running"
                  ? pause(x, Date.now())
                  : start(x, Date.now(), newId()),
              ),
            )
          }
        >
          {t.phase === "running"
            ? "Pause"
            : t.phase === "paused"
              ? "Resume"
              : "Start"}
        </button>
        <button onClick={() => change(t.mode)}>Reset</button>
        {!compact && (
          <button
            onClick={() => change(t.mode === "work" ? "short-break" : "work")}
          >
            Skip
          </button>
        )}
      </div>
    </section>
  );
  return view === "dialog" ? (
    <dialog
      className="timerDialog"
      ref={fallback}
      aria-label="Pomodoro"
      onCancel={() => setView("inline")}
    >
      {timer}
    </dialog>
  ) : (
    timer
  );
}
export function Focus() {
  const { settings: s, sessions, updateSettings } = usePomodoro(),
    { run } = useUI(),
    now = useNow(30000);
  return (
    <div className="columns">
      <div className="flow">
        <Timer />
        <Card
          title="Focus history"
          extra={<b>{focusMinutes(sessions, now, true)} min this week</b>}
        >
          {!sessions.length && <p>Finished sessions will appear here.</p>}
          {sessions.slice(0, 50).map((x) => (
            <div className="between history" key={x.id}>
              <span>
                {modes[x.type]} · {format(x.completedAt, "d MMM, HH:mm")}
              </span>
              <b>{Math.round(x.durationSeconds / 60)} min</b>
            </div>
          ))}
        </Card>
      </div>
      <Card title="Your rhythm">
        <form
          className="flow"
          key={[
            s.workMinutes,
            s.shortBreakMinutes,
            s.longBreakMinutes,
            s.longBreakInterval,
          ].join("-")}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(
              () =>
                updateSettings({
                  workMinutes: Number(f.get("work")),
                  shortBreakMinutes: Number(f.get("short")),
                  longBreakMinutes: Number(f.get("long")),
                  longBreakInterval: Number(f.get("interval")),
                }),
              "Saved for the next timer",
            );
          }}
        >
          <label>
            Focus minutes
            <input
              name="work"
              required
              type="number"
              min={5}
              max={120}
              defaultValue={s.workMinutes}
            />
          </label>
          <label>
            Short break minutes
            <input
              name="short"
              required
              type="number"
              min={1}
              max={30}
              defaultValue={s.shortBreakMinutes}
            />
          </label>
          <label>
            Long break minutes
            <input
              name="long"
              required
              type="number"
              min={5}
              max={60}
              defaultValue={s.longBreakMinutes}
            />
          </label>
          <label>
            Long break every
            <input
              name="interval"
              required
              type="number"
              min={2}
              max={8}
              defaultValue={s.longBreakInterval}
            />
          </label>
          <Toggle
            label="Auto-start next timer"
            value={!!s.autoStart}
            change={(v) => void run(() => updateSettings({ autoStart: v }))}
          />
          <Toggle
            label="Timer alerts"
            value={s.notificationsEnabled}
            change={(v) =>
              void run(() => updateSettings({ notificationsEnabled: v }))
            }
          />
          <button className="primary">Save timer settings</button>
        </form>
      </Card>
    </div>
  );
}
export function Gym() {
  const now = useNow(30000),
    store = usePlanner(),
    { settings } = useUserSettings(),
    { tasks, remove } = useTasks(),
    { run, nav } = useUI();
  const [schedule, days] = useState<(typeof schedules)[number]>(schedules[0]),
    [level, sets] = useState<(typeof levels)[number]>(levels[0]),
    [time, setTime] = useState("18:00"),
    [alerts, toggle] = useState(true);
  const week = gymWeek(
      {
        schedule,
        level,
        time: time || "18:00",
        alerts: alerts && settings.remindersEnabled,
      },
      now,
    ),
    workouts = tasks.filter((x) => x.category === "Gym");
  const planned = week.every((a) => tasks.some((b) => a.id === b.id));
  return (
    <div className="flow">
      <Card style="gymLead" title="Full body · three days">
        <div className="three">
          <Select
            label="Training days"
            choices={schedules}
            value={schedule}
            change={days}
          />
          <Select
            label="Per exercise"
            choices={levels}
            value={level}
            change={sets}
          />
          <label>
            Start time
            <input
              required
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        <div className="between">
          {settings.remindersEnabled ? (
            <Toggle
              label="Remind me 30 min before"
              value={alerts}
              change={toggle}
            />
          ) : (
            <button onClick={() => nav("Settings")}>
              Notification settings ↗
            </button>
          )}
          <button
            className="primary"
            disabled={!time || !store.current.known || planned}
            onClick={() =>
              void run(
                () => store.patch((s) => gymPatch(week, s.tasks)),
                "3 workouts added to Tasks",
              )
            }
          >
            {planned ? "Added to Tasks" : "Add 3 workouts to Tasks"}
          </button>
        </div>
      </Card>
      <div className="three">
        {week.map((t, i) => (
          <Card key={t.id} style={"workout day" + i}>
            <small>
              {format(parseISO(t.date), "EEE, d MMM")} · {time}
            </small>
            <h2>{t.title.replace("Gym · ", "")}</h2>
            {t.checklist?.map((c) => (
              <div key={c.label}>{c.label}</div>
            ))}
          </Card>
        ))}
      </div>
      <small>
        Use light resistance. Take rest days and stop if you feel pain. Under
        18? Train with a qualified adult.
      </small>
      <Card
        title="Workout log"
        extra={
          <b>
            {workouts.filter((t) => t.completed).length} / {workouts.length}{" "}
            done
          </b>
        }
      >
        {workouts.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            remove={(v) => {
              if (confirm("Remove workout?")) void run(() => remove(v.id));
            }}
          />
        ))}
        {!workouts.length && (
          <p>Choose a week to begin tracking exercises here.</p>
        )}
      </Card>
    </div>
  );
}
