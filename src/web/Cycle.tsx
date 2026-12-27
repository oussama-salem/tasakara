import { useState, useEffect } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { usePeriodTracker } from "../hooks/usePeriodTracker";
import { useUserSettings } from "../hooks/useUserSettings";
import { useNow } from "../hooks/useNow";
import {
  cycleCalendar,
  cycleSummary,
  cycleReminders,
  endOnSelectedDay,
} from "../services/periodService";
import { requestNotificationPermissions } from "../services/notificationService";
import { Card, Toggle, useUI, todayKey } from "./Shared";
import type { PeriodStartRecord } from "../types";
const short = (d: string) => format(parseISO(d), "d MMM yyyy");
export function Cycle() {
  const {
    periodData: data,
    saveStartDate,
    updatePreferences,
    deleteStartDate,
    resetAllData,
  } = usePeriodTracker();
  const { settings, device, update, deviceUpdate } = useUserSettings();
  const { run } = useUI();
  const now = useNow(30000),
    today = todayKey(now);
  const [selected, pick] = useState(today),
    [month, show] = useState(startOfMonth(now)),
    [edit, change] = useState<PeriodStartRecord>();
  const { startDates, cycleLength, prediction: p, periodDuration } = data;
  const { days, intervals } = cycleCalendar(startDates);
  const recent = intervals.slice(0, 6);
  const longest = Math.max(1, ...recent);
  const summary = cycleSummary(data, today);
  const current = startDates.find((r) => r.date === selected);
  const end = endOnSelectedDay(startDates, selected, today);
  const [cycle, setCycle] = useState(String(cycleLength)),
    [duration, setDuration] = useState("");
  useEffect(() => setCycle(String(cycleLength)), [cycleLength]);
  useEffect(() => {
    if (!edit)
      setDuration(String(current?.durationDays ?? periodDuration ?? ""));
  }, [current?.durationDays, periodDuration, edit, selected]);
  function jump(d: string) {
    pick(d);
    show(startOfMonth(parseISO(d)));
  }
  function begin(r: PeriodStartRecord) {
    change(r);
    jump(r.date);
    setDuration(String(r.durationDays ?? ""));
    document.querySelector(".desk main")?.scrollTo({ top: 0 });
  }
  const input = {
    cycleLength: Number(cycle),
    durationDays: duration ? Number(duration) : null,
  };
  const dates: Date[] = [];
  for (
    let d = startOfWeek(month, { weekStartsOn: 1 }),
      last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    d <= last;
    d = addDays(d, 1)
  )
    dates.push(d);
  const enabled = settings.remindersEnabled && device.privateReminders;
  const alerts = enabled ? cycleReminders(data, device, now) : [];
  return (
    <div className="columns cycleGrid">
      <div className="flow">
        <Card
          style="calendarCard"
          title={format(month, "MMMM yyyy")}
          extra={
            <div className="row">
              <button
                aria-label="Previous month"
                onClick={() => show(addMonths(month, -1))}
              >
                ‹
              </button>
              <button onClick={() => jump(today)}>Today</button>
              <button
                aria-label="Next month"
                onClick={() => show(addMonths(month, 1))}
              >
                ›
              </button>
            </div>
          }
        >
          <div className="calendar">
            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {dates.map((d) => {
              const key = todayKey(d),
                fertile =
                  p &&
                  key >= p.fertilityWindowStart &&
                  key <= p.fertilityWindowEnd;
              return (
                <button
                  key={key}
                  aria-label={key}
                  aria-current={key === today ? "date" : undefined}
                  aria-pressed={key === selected}
                  className={[
                    days.has(key) ? "bleeding" : fertile ? "fertile" : "",
                    key === selected ? "selected" : "",
                    key === p?.ovulationDate ? "ovulation" : "",
                    key === today ? "today" : "",
                    d.getMonth() !== month.getMonth() ? "muted" : "",
                  ].join(" ")}
                  onClick={() => jump(key)}
                >
                  {d.getDate()}
                  <span>
                    {startDates.some((r) => r.date === key)
                      ? "•"
                      : p?.nextPeriodDate === key
                        ? "━"
                        : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="row legend">
            <span className="bleeding">Period</span>
            <span className="fertile">Fertile window</span>
            <span className="ovulation">Ovulation</span>
          </div>
          <small>• Recorded start &nbsp; ━ Estimated next start</small>
        </Card>
        <Card style="cycleHistory" title="Cycle history">
          {recent.length > 0 && (
            <div className="intervals">
              <small>Days between starts</small>
              {recent
                .map((days, i) => (
                  <div key={startDates[i].id}>
                    <small>
                      {format(parseISO(startDates[i].date), "d MMM yy")}
                    </small>
                    <span>
                      <i style={{ width: (100 * days) / longest + "%" }} />
                    </span>
                    <b>{days}</b>
                  </div>
                ))
                .reverse()}
            </div>
          )}
          {!startDates.length && <p>No starts recorded yet.</p>}
          {startDates.map((r, i) => (
            <div className="between history" key={r.id}>
              <div>
                <b>{short(r.date)}</b>
                <small>
                  {r.durationDays ? r.durationDays + " days" : "No duration"}
                  {intervals[i]
                    ? " · " + intervals[i] + " days since prior start"
                    : ""}
                </small>
              </div>
              <div className="row">
                <button onClick={() => begin(r)}>Edit</button>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Remove " + short(r.date) + "?"))
                      void run(async () => {
                        await deleteStartDate(r.id);
                        change(undefined);
                      }, "Entry removed");
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!!startDates.length && (
            <button
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    "Permanently erase all cycle history across this planner?",
                  )
                )
                  void run(async () => {
                    await resetAllData();
                    change(undefined);
                    jump(today);
                  }, "History cleared");
              }}
            >
              Reset cycle history
            </button>
          )}
        </Card>
      </div>
      <div className="flow">
        <Card style="cycleHero">
          <small>
            {summary ? "CYCLE DAY " + summary.day : "CYCLE OVERVIEW"}
          </small>
          <h2>
            {!summary
              ? "No dates yet"
              : summary.until < 0
                ? "Estimate passed"
                : summary.until === 0
                  ? "Estimated today"
                  : summary.until === 1
                    ? "1 day to go"
                    : summary.until + " days to go"}
          </h2>
          {summary && (
            <div className="cycleProgress" aria-hidden="true">
              <i style={{ width: summary.progress * 100 + "%" }} />
            </div>
          )}
          {p && (
            <>
              <button onClick={() => jump(p.nextPeriodDate)}>
                Next estimate · {short(p.nextPeriodDate)} ↗
              </button>
              <p>
                Ovulation · {short(p.ovulationDate)}
                <br />
                Fertile window · {short(p.fertilityWindowStart)} –{" "}
                {short(p.fertilityWindowEnd)}
              </p>
            </>
          )}
          <small>
            Estimates use the selected cycle length. Irregular cycles can make
            them unreliable. Do not use for diagnosis or contraception.
          </small>
        </Card>
        <Card style="cycleDate" title={edit ? "Edit entry" : short(selected)}>
          {edit && (
            <small>
              Moving {short(edit.date)} to {short(selected)}
            </small>
          )}
          <div className="twocol">
            <label>
              Cycle days
              <input
                type="number"
                value={cycle}
                min={18}
                max={45}
                onChange={(e) => setCycle(e.target.value)}
              />
            </label>
            <label>
              Period days
              <input
                type="number"
                min={1}
                max={10}
                placeholder="Optional"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </label>
          </div>
          {end && !edit && !current && (
            <button
              onClick={() => {
                if (
                  confirm("Update duration to " + end.durationDays + " days?")
                )
                  void run(async () => {
                    await saveStartDate(end);
                    jump(end.date);
                  }, "Duration saved");
              }}
            >
              Set as last day · {end.durationDays} days
            </button>
          )}
          {current && !edit ? (
            <button onClick={() => begin(current)}>Edit entry</button>
          ) : (
            <button
              className="primary"
              disabled={selected > today}
              onClick={() =>
                void run(async () => {
                  await saveStartDate({
                    ...input,
                    date: selected,
                    editId: edit?.id,
                  });
                  change(undefined);
                }, "Start saved")
              }
            >
              {edit ? "Save entry" : "Log start"}
            </button>
          )}
          {edit ? (
            <button
              onClick={() => {
                jump(edit.date);
                change(undefined);
              }}
            >
              Cancel edit
            </button>
          ) : (
            <button
              onClick={() =>
                void run(
                  () =>
                    updatePreferences({
                      cycleLength: Number(cycle),
                      periodDuration: input.durationDays,
                    }),
                  "Cycle settings saved",
                )
              }
            >
              Save cycle settings
            </button>
          )}
        </Card>
        <Card style="cycleAlerts" title="Private alerts">
          <Toggle
            label="Private reminders"
            value={enabled}
            change={(v) =>
              void run(async () => {
                if (v && !(await requestNotificationPermissions()))
                  throw Error("Allow browser notifications first.");
                if (v && !settings.remindersEnabled)
                  await update({ remindersEnabled: true });
                await deviceUpdate({ privateReminders: v });
              })
            }
          />
          {enabled && (
            <>
              <label>
                Before estimated start
                <select
                  value={device.earlyDays}
                  onChange={(e) =>
                    void run(() =>
                      deviceUpdate({ earlyDays: Number(e.target.value) }),
                    )
                  }
                >
                  {[0, 1, 2, 3, 7].map((n) => (
                    <option key={n} value={n}>
                      {n ? n + " day" + (n === 1 ? "" : "s") : "Off"}
                    </option>
                  ))}
                </select>
              </label>
              <Toggle
                label="Estimated start day"
                value={device.estimatedDay}
                change={(v) =>
                  void run(() => deviceUpdate({ estimatedDay: v }))
                }
              />
              <Toggle
                label="Estimated ovulation day"
                value={device.ovulationReminder}
                change={(v) =>
                  void run(() => deviceUpdate({ ovulationReminder: v }))
                }
              />
              <label>
                Reminder time
                <input
                  type="time"
                  value={device.reminderTime}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) void run(() => deviceUpdate({ reminderTime: v }));
                  }}
                />
              </label>
              <small>
                {alerts.length
                  ? "Next alert · " + format(alerts[0], "d MMM, HH:mm")
                  : "No upcoming alerts"}{" "}
                · Keep the page open.
              </small>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
