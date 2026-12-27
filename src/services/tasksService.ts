import { addMonths, addDays, format, parseISO } from "date-fns";
import { Task, TaskInput } from "../types";
import { combineDateAndTime } from "../utils/date";
import { resolveTaskReminderTimestamp } from "../utils/notification";
import { taskSchema } from "../utils/validation";

export function makeTask(
  input: TaskInput,
  id: string,
  now: number,
  existing?: Task,
  completed = existing?.completed ?? false,
): Task {
  const fields = taskSchema.parse(input);
  const due = combineDateAndTime(fields.date, fields.time)!;
  const minutes = fields.reminderMinutes ?? -2;
  const requested =
    minutes === -2
      ? resolveTaskReminderTimestamp(due, now)
      : minutes === -1
        ? null
        : due - Math.max(1, minutes) * 60000;
  return {
    ...fields,
    id,
    source: existing?.source ?? input.source ?? "manual",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    completed,
    reminderAt: !completed && requested && requested > now ? requested : null,
  };
}
export function taskPatch(id: string, t: Task | null) {
  const reminder =
    t && !t.completed && t.reminderAt
      ? {
          id,
          taskId: id,
          title: t.title,
          triggerAt: t.reminderAt,
          createdAt: t.updatedAt,
        }
      : null;
  return { ["tasks/" + id]: t, ["reminders/" + id]: reminder };
}
export function completionPatch(
  task: Task,
  done: boolean,
  tasks: Record<string, Task>,
  now: number,
) {
  const patch = taskPatch(task.id, makeTask(task, task.id, now, task, done));
  if (done && !task.completed && task.repeat && task.repeat !== "none") {
    const from = parseISO(task.date);
    const date = format(
      task.repeat === "monthly"
        ? addMonths(from, 1)
        : addDays(from, task.repeat === "daily" ? 1 : 7),
      "yyyy-MM-dd",
    );
    const id = task.id.split("~")[0] + "~" + date;
    if (!tasks[id])
      Object.assign(
        patch,
        taskPatch(
          id,
          makeTask(
            {
              ...task,
              date,
              checklist: task.checklist?.map((c) => ({ ...c, done: false })),
            },
            id,
            now,
          ),
        ),
      );
  }
  return patch;
}
export const filters = ["All", "Today", "Upcoming", "Overdue", "Done"] as const;
export const sorts = ["Due date", "Priority", "Newest"] as const;
export function selectTasks(
  tasks: Task[],
  filter: (typeof filters)[number],
  sort: (typeof sorts)[number],
  query: string,
  now: number,
) {
  const today = format(now, "yyyy-MM-dd"),
    q = query.toLowerCase().trim();
  const priorities = { high: 0, medium: 1, low: 2 };
  const when = (t: Task) => t.date + " " + t.time;
  return tasks
    .filter((t) => {
      if (
        q &&
        ![
          t.title,
          t.category,
          t.description,
          ...(t.checklist ?? []).map((c) => c.label),
        ].some((s) => s?.toLowerCase().includes(q))
      )
        return false;
      if (filter === "Done") return t.completed;
      if (filter === "All") return true;
      if (filter === "Today") return t.date === today;
      const due = combineDateAndTime(t.date, t.time);
      return (
        !t.completed &&
        due !== null &&
        (filter === "Upcoming" ? due > now : due < now)
      );
    })
    .sort(
      (a, b) =>
        (sort === "Newest"
          ? b.createdAt - a.createdAt
          : sort === "Priority"
            ? priorities[a.priority] - priorities[b.priority]
            : 0) || when(a).localeCompare(when(b)),
    );
}
