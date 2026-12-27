import { parseTaskFromTextFallback } from "../services/chatbotService";

describe("chatbot local fallback parser", () => {
  it("extracts date and time from natural language", () => {
    const now = new Date("2026-04-08T10:00:00Z");
    const draft = parseTaskFromTextFallback(
      "Add task tomorrow at 3PM to finish algebra worksheet",
      now,
    );

    expect(draft.date).toBe("2026-04-09");
    expect(draft.time).toBe("15:00");
    expect(draft.title.toLowerCase()).toContain("finish algebra worksheet");
    expect(draft.priority).toBe("medium");
  });

  it("detects urgency and sets high priority", () => {
    const now = new Date("2026-04-08T10:00:00Z");
    const draft = parseTaskFromTextFallback(
      "urgent: submit project report today",
      now,
    );

    expect(draft.priority).toBe("high");
    expect(draft.confidence).toBeGreaterThan(0.5);
  });
});
