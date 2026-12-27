import {
  calculatePeriodPrediction,
  calculatePredictionFromHistory,
} from "../utils/period";

describe("period prediction", () => {
  it("predicts next period and ovulation windows", () => {
    const prediction = calculatePeriodPrediction("2026-04-01", 28);

    expect(prediction?.nextPeriodDate).toBe("2026-04-29");
    expect(prediction?.ovulationDate).toBe("2026-04-15");
    expect(prediction?.fertilityWindowStart).toBe("2026-04-10");
    expect(prediction?.fertilityWindowEnd).toBe("2026-04-16");
  });

  it("uses the latest period start from history", () => {
    const prediction = calculatePredictionFromHistory(
      [
        {
          id: "1",
          date: "2026-03-01",
          timestamp: 1709251200000,
          durationDays: 5,
        },
        {
          id: "2",
          date: "2026-04-03",
          timestamp: 1712102400000,
          durationDays: 4,
        },
      ],
      30,
    );

    expect(prediction?.nextPeriodDate).toBe("2026-05-03");
  });
});
