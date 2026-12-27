const MIN_TRIGGER_OFFSET_MS = 60 * 1000;
const TASK_REMINDER_LEAD_MINUTES = [60, 30, 10] as const;

export function pickDifferentRandomIndex(
  total: number,
  previousIndex: number | null,
  random: () => number = Math.random,
): number {
  if (total <= 1) {
    return 0;
  }

  const candidate = Math.floor(random() * total);
  const hasPrevious =
    previousIndex !== null &&
    Number.isInteger(previousIndex) &&
    previousIndex >= 0 &&
    previousIndex < total;

  if (!hasPrevious || candidate !== previousIndex) {
    return candidate;
  }

  return (candidate + 1) % total;
}

export function resolveTaskReminderTimestamp(
  dueAt: number | null,
  now = Date.now(),
): number | null {
  if (dueAt === null || dueAt <= now + MIN_TRIGGER_OFFSET_MS) {
    return null;
  }

  for (const leadMinutes of TASK_REMINDER_LEAD_MINUTES) {
    const triggerAt = dueAt - leadMinutes * 60 * 1000;
    if (triggerAt > now + MIN_TRIGGER_OFFSET_MS) {
      return triggerAt;
    }
  }

  return null;
}
