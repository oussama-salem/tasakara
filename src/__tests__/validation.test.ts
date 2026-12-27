import {
  authSchema,
  forgotPasswordSchema,
  signupSchema,
  taskSchema,
  updatePasswordSchema,
} from "../utils/validation";

describe("validation schemas", () => {
  it("accepts valid auth payload", () => {
    const result = authSchema.safeParse({
      email: "demo@example.com",
      password: "SecurePass123",
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = authSchema.safeParse({
      email: "invalid-email",
      password: "SecurePass123",
    });

    expect(result.success).toBe(false);
  });

  it("requires strong passwords", () => {
    const result = updatePasswordSchema.safeParse({
      password: "weakpass",
    });

    expect(result.success).toBe(false);
  });

  it("validates signup payload and matching password", () => {
    const valid = signupSchema.safeParse({
      username: "Nora",
      email: "nora@example.com",
      password: "StrongPass123",
      confirmPassword: "StrongPass123",
      gender: "female",
    });

    const invalid = signupSchema.safeParse({
      username: "Nora",
      email: "nora@example.com",
      password: "StrongPass123",
      confirmPassword: "StrongPass124",
      gender: "female",
    });

    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);
  });

  it("validates forgot password email", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "hello@example.com" }).success,
    ).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "bad-email" }).success).toBe(
      false,
    );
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
