import { useEffect, useState, useRef, type CSSProperties } from "react";
import { format, addDays, startOfWeek, parseISO } from "date-fns";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useNotificationManager } from "../hooks/useNotificationManager";
import { usePlanner } from "../context/PlannerContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { useUserProfile } from "../hooks/useUserProfile";
import { useTasks } from "../hooks/useTasks";
import { combineDateAndTime } from "../utils/date";
import { useNow } from "../hooks/useNow";
import { usePomodoro } from "../hooks/usePomodoro";
import { focusMinutes } from "../services/pomodoroService";
import { getValidationMessage } from "../utils/validation";
import { Welcome } from "./Welcome.web";
import {
  Card,
  Icon,
  UI,
  sections,
  useUI,
  todayKey,
  type Section,
} from "../web/Shared";
import { Cycle } from "../web/Cycle";
import { Gym, Focus, Timer } from "../web/Activities";
import { Settings, Account } from "../web/Account";
import { Tasks, TaskRow, TaskEditor } from "../web/Tasks";
import type { Task } from "../types";
import "../web/site.css";
function Overview() {
  const { nav, edit, day, pickDay } = useUI(),
    { user } = useAuth(),
    { profile } = useUserProfile(user?.uid, user?.email),
    { tasks, completedCount } = useTasks();
  const { sessions } = usePomodoro(),
    now = useNow(30000),
    today = todayKey(now);
  const selected = day || today;
  const monday = startOfWeek(parseISO(selected), { weekStartsOn: 1 });
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const list = tasks.filter((t) => t.date === selected);
  const workouts = tasks.filter((t) => t.category === "Gym" && !t.completed),
    next = workouts.find(
      (t) => (combineDateAndTime(t.date, t.time) ?? 0) > now,
    );
  const pending = tasks.filter((t) => !t.completed && t.date !== selected);
  const percent = tasks.length
    ? Math.round((100 * completedCount) / tasks.length)
    : 0;
  return (
    <div className="columns">
      <div className="flow">
        <section className="lead">
          <div className="art" aria-hidden="true">
            <div className="planet" />
            <i />
            <i />
            <i />
          </div>
          <small>{format(now, "EEEE, d MMMM").toUpperCase()}</small>
          <h1>
            {new Date(now).getHours() < 12
              ? "Good morning"
              : new Date(now).getHours() < 18
                ? "Good afternoon"
                : "Good evening"}
            {profile.username !== "Planner" ? ", " + profile.username : ""}.
          </h1>
          <p>
            {list.length
              ? list.filter((t) => !t.completed).length +
                " open for " +
                (selected === today
                  ? "today"
                  : format(parseISO(selected), "d MMM"))
              : "Make a plan for your day."}
          </p>
          <button className="primary" onClick={() => edit()}>
            ＋ Add task
          </button>
        </section>
        <Card
          title={format(parseISO(selected), "MMMM yyyy")}
          extra={
            <div className="row">
              <button
                aria-label="Previous week"
                onClick={() => {
                  pickDay(todayKey(addDays(monday, -7)));
                }}
              >
                ‹
              </button>
              <button
                onClick={() => {
                  pickDay("");
                }}
              >
                Today
              </button>
              <button
                aria-label="Next week"
                onClick={() => {
                  pickDay(todayKey(addDays(monday, 7)));
                }}
              >
                ›
              </button>
            </div>
          }
        >
          <div className="week">
            {week.map((d) => (
              <button
                key={String(d)}
                aria-label={todayKey(d)}
                aria-pressed={selected === todayKey(d)}
                onClick={() => pickDay(todayKey(d))}
              >
                <small>{format(d, "EEE")}</small>
                <b>{format(d, "d")}</b>
                <span>
                  {tasks.some((t) => t.date === todayKey(d) && !t.completed)
                    ? "●"
                    : " "}
                </span>
              </button>
            ))}
          </div>
          <div className="between">
            <h2>
              {selected === today
                ? "Today’s agenda"
                : format(parseISO(selected), "EEEE, d MMM")}
            </h2>
            <button className="plain" onClick={() => nav("Tasks")}>
              All tasks ↗
            </button>
          </div>
          {list.slice(0, 5).map((t) => (
            <TaskRow key={t.id} task={t} compact />
          ))}
          {!list.length && (
            <div className="blank">
              <Icon name="Tasks" />
              <b>Nothing scheduled</b>
              <button onClick={() => edit()}>Plan a task</button>
            </div>
          )}
          {!!pending.length && (
            <>
              <small>OTHER OPEN TASKS</small>
              {pending.slice(0, 3).map((t) => (
                <TaskRow key={t.id} task={t} compact />
              ))}
            </>
          )}
        </Card>
      </div>
      <div className="flow">
        <Card
          title="At a glance"
          extra={
            tasks.length > 0 && (
              <span
                className="completion"
                aria-label={percent + "% of tasks done"}
              >
                <i
                  style={{
                    background:
                      "conic-gradient(var(--action) " +
                      percent +
                      "%, var(--edge) 0)",
                  }}
                />
                {percent}% done
              </span>
            )
          }
        >
          <div className="metrics">
            {[
              [tasks.length - completedCount, "Open"],
              [completedCount, "Done"],
              [focusMinutes(sessions, now, true), "Min / week"],
            ].map(([n, label]) => (
              <div key={label}>
                <strong>{n}</strong>
                <small>{label}</small>
              </div>
            ))}
          </div>
        </Card>
        <Timer mini />
        <button className="gymcard" onClick={() => nav("Gym")}>
          <span className="between">
            <Icon name="Gym" />↗
          </span>
          <strong>{next ? next.title : "Build your gym week"}</strong>
          <span>
            {next
              ? format(parseISO(next.date), "EEE, d MMM") + " · " + next.time
              : "3 training days · full body"}
          </span>
        </button>
      </div>
    </div>
  );
}
const routes = { Overview, Tasks, Focus, Gym, Cycle, Settings };
const french = {
  Overview: "Accueil",
  Tasks: "Tâches",
  Focus: "Focus",
  Gym: "Sport",
  Cycle: "Cycle",
  Settings: "Réglages",
};
export function AppNavigator() {
  const { user, initializing, local } = useAuth();
  const { colors, dark, fr, themeKey } = useAppTheme();
  const { settings } = useUserSettings();
  const store = usePlanner(),
    issue = useNotificationManager(user?.uid);
  const [login, show] = useState(false),
    [page, route] = useState<Section>("Overview"),
    [day, pickDay] = useState(""),
    [editing, edit] = useState<Task | true>(),
    [message, toast] = useState("");
  const main = useRef<HTMLElement>(null);
  function navigate(section: Section) {
    if (section === page) {
      main.current?.scrollTo({ top: 0 });
      return;
    }
    window.history.pushState({ section }, "");
    route(section);
  }
  useEffect(() => {
    if (!user) return;
    const restorePage = (event: PopStateEvent) => {
      const section = event.state?.section;
      edit(undefined);
      route(sections.includes(section) ? section : "Overview");
    };
    window.addEventListener("popstate", restorePage);
    return () => window.removeEventListener("popstate", restorePage);
  }, [user]);
  useEffect(() => {
    window.history.replaceState({ section: "Overview" }, "");
    show(false);
    edit(undefined);
    route("Overview");
    pickDay("");
    toast("");
  }, [user?.uid]);
  useEffect(() => {
    if (page === "Cycle" && !settings.showPeriod) route("Overview");
    main.current?.scrollTo({ top: 0 });
    document.title = "Tasakara · " + (user ? page : "Daily planner");
  }, [page, settings.showPeriod, user]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => toast(""), 3800);
    return () => clearTimeout(id);
  }, [message]);
  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      if (success) toast(success);
      return true;
    } catch (e) {
      toast(getValidationMessage(e));
      return false;
    }
  };
  const Page = routes[page];
  const sync = local
    ? "On this device"
    : store.failed
      ? "Retry sync"
      : !store.connected
        ? "Offline"
        : store.current.pending.length
          ? "Syncing"
          : store.current.known
            ? "Synced"
            : "Connecting";
  if (initializing) return <div className="boot">Tasakara</div>;
  const home = !user;
  return (
    <UI.Provider
      value={{
        day,
        pickDay,
        nav: navigate,
        edit: (t) => edit(t || true),
        run,
        toast,
      }}
    >
      {home && <Welcome login={() => show(true)} />}
      <div
        className={
          "desk " + (dark ? "night " : "") + themeKey + (home ? " guest" : "")
        }
        style={{ "--accent": colors.primaryDark } as CSSProperties}
      >
        {home ? (
          login && <Account close={() => show(false)} />
        ) : (
          <>
            <aside>
              <button className="brand" onClick={() => navigate("Overview")}>
                <b>✓</b>Tasakara
              </button>
              <small>WORKSPACE</small>
              <nav>
                {sections
                  .filter((v) => v !== "Cycle" || settings.showPeriod)
                  .map((v) => (
                    <button
                      key={v}
                      onClick={() => navigate(v)}
                      aria-current={v === page ? "page" : undefined}
                    >
                      <Icon name={v} />
                      {fr ? french[v] : v}
                    </button>
                  ))}
              </nav>
              <div className="identity">
                <b>{(user?.email?.[0] || "T").toUpperCase()}</b>
                <div>
                  {local ? "Local planner" : "My account"}
                  <small>{sync}</small>
                </div>
              </div>
            </aside>
            <main ref={main}>
              <div className="shell">
                <header className="between">
                  <h2>{fr ? french[page] : page}</h2>
                  <div className="row">
                    <button
                      className="sync"
                      data-status={sync}
                      aria-live="polite"
                      onClick={store.failed ? store.retry : undefined}
                      disabled={!store.failed}
                    >
                      <i />
                      {sync}
                    </button>
                    {page !== "Tasks" && page !== "Overview" && (
                      <button className="primary" onClick={() => edit(true)}>
                        ＋ New task
                      </button>
                    )}
                  </div>
                </header>
                {(issue || store.storageError) && (
                  <p role="alert">
                    {store.storageError
                      ? "Storage unavailable. Check browser settings."
                      : issue}
                  </p>
                )}
                <div className="enter" key={page}>
                  <Page />
                </div>
              </div>
            </main>
            {editing && (
              <TaskEditor
                initialDate={page === "Overview" ? day : ""}
                task={editing === true ? undefined : editing}
                close={() => edit(undefined)}
              />
            )}
            {message && (
              <div className="toast" role="status">
                {message}
              </div>
            )}
          </>
        )}
      </div>
    </UI.Provider>
  );
}
