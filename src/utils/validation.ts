import { z } from "zod";
import { DATE_PATTERN, TIME_PATTERN } from "./date";

export const authSchema = z.object({
  email: z.email("Please use a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(64, "Password is too long."),
});

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title is too short.")
    .max(120, "Task title is too long."),
  date: z.string().regex(DATE_PATTERN, "Date must be YYYY-MM-DD."),
  time: z.string().regex(TIME_PATTERN, "Time must be HH:mm."),
  priority: z.enum(["low", "medium", "high"]),
});

export function getValidationMessage(error: unknown): string {
  if (error instanceof z.ZodError && error.issues.length > 0) {
    return error.issues[0].message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Please check your input and try again.";
}
