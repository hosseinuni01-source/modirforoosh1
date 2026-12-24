import { describe, expect, it } from "vitest";
import { calculateReorderSuggestion } from "@/lib/domain/reorder";

describe("calculateReorderSuggestion", () => {
  it("calculates 30-day velocity and reorder quantity accurately", () => {
    const result = calculateReorderSuggestion({
      soldUnits: 60,
      periodDays: 30,
      currentStock: 10,
      minStock: 5,
      leadTimeDays: 7,
      safetyBufferDays: 14,
    });

    expect(result.salesVelocityPerDay).toBe(2);
    expect(result.daysOfStockLeft).toBe(5);
    expect(result.targetStock).toBe(42);
    expect(result.suggestedReorderQty).toBe(32);
    expect(result.needsReorder).toBe(true);
    expect(result.explanationFa).toContain("32");
  });

  it("falls back to minStock when sales are zero", () => {
    const result = calculateReorderSuggestion({
      soldUnits: 0,
      periodDays: 30,
      currentStock: 2,
      minStock: 6,
      leadTimeDays: 7,
      safetyBufferDays: 14,
    });

    expect(result.salesVelocityPerDay).toBe(0);
    expect(result.daysOfStockLeft).toBeNull();
    expect(result.targetStock).toBe(6);
    expect(result.suggestedReorderQty).toBe(4);
    expect(result.needsReorder).toBe(true);
  });
});
