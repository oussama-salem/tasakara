import { useState } from "react";
import { format, addHours, parseISO } from "date-fns";
import { useTasks } from "../hooks/useTasks";
import { useNow } from "../hooks/useNow";
import { useUserSettings } from "../hooks/useUserSettings";
import { selectTasks, filters, sorts } from "../services/tasksService";
import { getValidationMessage } from "../utils/validation";
import type { Task, TaskInput } from "../types";
import { Icon, Modal, useUI, Select, todayKey, Card } from "./Shared";

export function TaskEditor({
  task,
  initialDate,
  close,
}: {
  initialDate?: string;
  task?: Task;
  close: () => void;
}) {
  const { settings } = useUserSettings(),
    { create, update } = useTasks();
  const d = addHours(new Date(), 1);
  const [error, set] = useState(""),
    [busy, lock] = useState(false);
  const [lead, remind] = useState(String(task?.reminderMinutes ?? -2));
  const [custom, choose] = useState(
    !["-2", "-1", "1", "10", "30", "60", "1440"].includes(lead),
  );
  const { toast } = useUI();
  return (
    <Modal close={close} title={task ? "Edit task" : "New task"}>
      <form
        className="flow"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = new FormData(e.currentTarget);
          const get = (k: string) => String(form.get(k) ?? "").trim();
          const checklist = get("checklist")
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean)
            .map((label, i) => ({
              label,
              done:
                task?.checklist?.[i]?.label === label &&
                !!task.checklist[i].done,
            }));
          const values: TaskInput = {
            title: get("title"),
            date: get("date"),
            time: get("time"),
            priority: get("priority") as TaskInput["priority"],
            repeat: get("repeat") as TaskInput["repeat"],
            description: get("notes"),
            category: get("category"),
            checklist,
            reminderMinutes: Number(lead),
          };
          lock(true);
          try {
            if (task) await update(task.id, values);
            else await create(values);
            close();
            toast(task ? "Task updated" : "Task added");
          } catch (err) {
            set(getValidationMessage(err));
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          Title
          <input
            name="title"
            required
            autoFocus
            placeholder="What needs doing?"
            minLength={2}
            maxLength={120}
            defaultValue={task?.title}
          />
        </label>
        <div className="twocol">
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              defaultValue={task?.date ?? (initialDate || todayKey(d))}
            />
          </label>
          <label>
            Time
            <input
              name="time"
              type="time"
              required
              defaultValue={task?.time ?? format(d, "HH:mm")}
            />
          </label>
          <label>
            Priority
            <select
              name="priority"
              defaultValue={task?.priority ?? settings.defaultPriority}
            >
              {["low", "medium", "high"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Repeat
            <select name="repeat" defaultValue={task?.repeat ?? "none"}>
              {["none", "daily", "weekly", "monthly"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <input
              name="category"
              maxLength={32}
              defaultValue={task?.category}
            />
          </label>
          <label>
            Remind me
            <select
              value={custom ? "custom" : lead}
              onChange={(e) => {
                const val = e.target.value;
                choose(val === "custom");
                remind(val === "custom" ? "15" : val);
              }}
            >
              {[
                "Smart",
                "Off",
                "1 min before",
                "10 min before",
                "30 min before",
                "1 hour before",
                "1 day before",
                "Custom",
              ].map((x, i) => (
                <option
                  key={x}
                  value={[-2, -1, 1, 10, 30, 60, 1440, "custom"][i]}
                >
                  {x}
                </option>
              ))}
            </select>
          </label>
        </div>
        {custom && (
          <label>
            Minutes before
            <input
              required
              min={1}
              max={10080}
              type="number"
              value={lead}
              onChange={(e) => remind(e.target.value)}
            />
          </label>
        )}
        <label>
          Notes
          <textarea
            name="notes"
            maxLength={1000}
            rows={2}
            defaultValue={task?.description}
          />
        </label>
        <label>
          Checklist · one item per line
          <textarea
            name="checklist"
            rows={3}
            defaultValue={task?.checklist?.map((c) => c.label).join("\n")}
          />
        </label>
        {!settings.remindersEnabled && (
          <small>Notifications are off in Settings.</small>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {task ? "Save changes" : "Add task"}
        </button>
      </form>
    </Modal>
  );
}

export function TaskRow({
  task: t,
  compact = false,
  remove,
}: {
  task: Task;
  compact?: boolean;
  remove?: (t: Task) => void;
}) {
  const { edit, run } = useUI(),
    { update, create, toggleCompleted } = useTasks();
  return (
    <div className={"taskline" + (t.completed ? " done" : "")}>
      <div className="row">
        <input
          type="checkbox"
          aria-label={(t.completed ? "Reopen " : "Complete ") + t.title}
          checked={t.completed}
          onChange={() => void run(() => toggleCompleted(t.id, !t.completed))}
        />
        <button className="title" onClick={() => edit(t)}>
          {t.title}
          <small>
            {format(parseISO(t.date), "EEE d MMM")} · {t.time}{" "}
            {t.category && " · " + t.category}
            {t.repeat && t.repeat !== "none" ? " · " + t.repeat : ""}
          </small>
        </button>
        <span className={"tag " + t.priority}>{t.priority}</span>
        {!compact && (
          <div className="actions">
            <button title="Edit" onClick={() => edit(t)}>
              <Icon name="Edit" />
            </button>
            <button
              title="Duplicate"
              onClick={() =>
                void run(
                  () =>
                    create({
                      ...t,
                      source: "manual",
                      checklist: t.checklist?.map((c) => ({
                        ...c,
                        done: false,
                      })),
                    }),
                  "Task duplicated",
                )
              }
            >
              <Icon name="Copy" />
            </button>
            <button title="Delete" onClick={() => remove?.(t)}>
              <Icon name="Delete" />
            </button>
          </div>
        )}
      </div>
      {!compact && t.description && <p>{t.description}</p>}
      {!compact &&
        t.checklist?.map((item, i) => (
          <label className="row check" key={i}>
            <input
              type="checkbox"
              checked={item.done}
              onChange={() =>
                void run(() =>
                  update(t.id, {
                    ...t,
                    checklist: t.checklist?.map((c, n) =>
                      n === i ? { ...c, done: !c.done } : c,
                    ),
                  }),
                )
              }
            />
            {item.label}
          </label>
        ))}
    </div>
  );
}
export function Tasks() {
  const { tasks, remove, restore } = useTasks(),
    { run, edit } = useUI();
  const [filter, pick] = useState<(typeof filters)[number]>("All"),
    [sort, by] = useState<(typeof sorts)[number]>("Due date"),
    [query, find] = useState(""),
    [removed, undo] = useState<Task>();
  const list = selectTasks(tasks, filter, sort, query, useNow(20000));
  return (
    <Card
      title="Task list"
      extra={
        <button className="primary" onClick={() => edit()}>
          + New task
        </button>
      }
    >
      <div className="toolbar">
        <input
          aria-label="Search"
          placeholder="Search tasks and checklists"
          value={query}
          onChange={(e) => find(e.target.value)}
        />
        <Select label="Sort" value={sort} choices={sorts} change={by} />
      </div>
      <div className="row">
        {filters.map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => pick(f)}>
            {f}
          </button>
        ))}
      </div>
      {removed && (
        <div className="between notice">
          Task removed
          <button
            onClick={async () => {
              if (await run(() => restore(removed))) undo(undefined);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {list.map((t) => (
        <TaskRow
          key={t.id}
          task={t}
          remove={async (item) => {
            if (await run(() => remove(item.id))) undo(item);
          }}
        />
      ))}
      {!list.length && (
        <p>
          {tasks.length
            ? "No matching tasks."
            : "Add your first task to begin."}
        </p>
      )}
    </Card>
  );
}
