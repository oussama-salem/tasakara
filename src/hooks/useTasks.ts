import { useCallback, useEffect, useMemo, useState } from "react";
import { Task, TaskInput } from "../types";
import {
  createTask,
  deleteTask,
  subscribeToTasks,
  toggleTaskCompletion,
  updateTask,
} from "../services/tasksService";

export function useTasks(uid: string | undefined) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToTasks(uid, (nextTasks) => {
      setTasks(nextTasks);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [uid]);

  const incompleteCount = useMemo(
    () => tasks.filter((task) => !task.completed).length,
    [tasks],
  );

  const completedCount = useMemo(
    () => tasks.filter((task) => task.completed).length,
    [tasks],
  );

  const create = useCallback(
    async (input: TaskInput) => {
      if (!uid) {
        throw new Error("You must be logged in to create tasks.");
      }
      return createTask(uid, input);
    },
    [uid],
  );

  const update = useCallback(
    async (taskId: string, input: TaskInput) => {
      if (!uid) {
        throw new Error("You must be logged in to update tasks.");
      }
      return updateTask(uid, taskId, input);
    },
    [uid],
  );

  const remove = useCallback(
    async (taskId: string) => {
      if (!uid) {
        throw new Error("You must be logged in to delete tasks.");
      }
      return deleteTask(uid, taskId);
    },
    [uid],
  );

  const toggleCompleted = useCallback(
    async (taskId: string, completed: boolean) => {
      if (!uid) {
        throw new Error("You must be logged in to update tasks.");
      }
      return toggleTaskCompletion(uid, taskId, completed);
    },
    [uid],
  );

  return {
    tasks,
    loading,
    incompleteCount,
    completedCount,
    create,
    update,
    remove,
    toggleCompleted,
  };
}
