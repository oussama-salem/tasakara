import { authSchema, taskSchema } from "../utils/validation";

describe("validation schemas", () => {
  it("accepts valid auth payload", () => {
    const result = authSchema.safeParse({
      email: "demo@example.com",
      password: "securepass123",
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = authSchema.safeParse({
      email: "invalid-email",
      password: "securepass123",
    });

    expect(result.success).toBe(false);
  });

  it("validates task payload shape", () => {
    const result = taskSchema.safeParse({
      title: "Prepare architecture notes",
      date: "2026-04-10",
      time: "09:30",
      priority: "high",
    });

    expect(result.success).toBe(true);
  });
});
