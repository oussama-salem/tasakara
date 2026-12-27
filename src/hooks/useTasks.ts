import { useMemo } from "react";
import { usePlanner, newId } from "../context/PlannerContext";
import { Task, TaskInput } from "../types";
import {
  makeTask,
  taskPatch,
  completionPatch,
  selectTasks,
} from "../services/tasksService";
export function useTasks(_uid?: string) {
  const store = usePlanner();
  const raw = store.current.data.tasks;
  const tasks = useMemo(
    () =>
      selectTasks(
        Object.entries(raw ?? {}).map(([id, t]) => ({ ...t, id })),
        "All",
        "Due date",
        "",
        Date.now(),
      ),
    [raw],
  );
  const completedCount = tasks.filter((t) => t.completed).length;
  function existing(all: typeof raw, id: string) {
    const task = all?.[id];
    if (!task) throw Error("Task no longer available.");
    return task;
  }
  return {
    tasks,
    completedCount,
    incompleteCount: tasks.length - completedCount,
    loading: !store.ready,
    create: async (input: TaskInput) => {
      const task = makeTask(input, newId(), Date.now());
      await store.patch(taskPatch(task.id, task));
      return task;
    },
    update: (id: string, input: TaskInput) =>
      store.patch((data) =>
        taskPatch(
          id,
          makeTask(input, id, Date.now(), existing(data.tasks, id)),
        ),
      ),
    toggleCompleted: (id: string, done: boolean) =>
      store.patch((data) =>
        completionPatch(
          existing(data.tasks, id),
          done,
          data.tasks ?? {},
          Date.now(),
        ),
      ),
    remove: (id: string) => store.patch(taskPatch(id, null)),
    restore: (t: Task) =>
      store.patch((data) => {
        if (data.tasks?.[t.id]) throw Error("This task already exists.");
        return taskPatch(t.id, makeTask(t, t.id, Date.now(), t));
      }),
  };
}
