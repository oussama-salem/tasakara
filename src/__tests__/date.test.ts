import { combineDateAndTime, formatDuration } from "../utils/date";

describe("date utilities", () => {
  it("combines date and time to timestamp", () => {
    const timestamp = combineDateAndTime("2026-04-08", "14:45");
    expect(timestamp).not.toBeNull();
    expect(new Date(timestamp ?? 0).getHours()).toBe(14);
  });

  it("formats durations as mm:ss", () => {
    expect(formatDuration(5)).toBe("00:05");
    expect(formatDuration(125)).toBe("02:05");
  });
});
