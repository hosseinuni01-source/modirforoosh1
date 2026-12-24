import { describe, expect, it } from "vitest";
import { calculateFinanceSummary } from "@/lib/domain/finance";

describe("calculateFinanceSummary", () => {
  it("computes snapshot COGS, gross profit, net profit, receivables, and ignores cancelled orders", () => {
    const summary = calculateFinanceSummary(
      [
        {
          fulfillmentStatus: "DELIVERED",
          totalAmount: BigInt(2000000),
          paidAmount: BigInt(2000000),
          shippingFee: BigInt(0),
          discountAmount: BigInt(0),
          items: [{ quantity: 2, unitCostPriceSnapshot: BigInt(600000) }],
        },
        {
          fulfillmentStatus: "SHIPPED",
          totalAmount: BigInt(1000000),
          paidAmount: BigInt(400000),
          shippingFee: BigInt(0),
          discountAmount: BigInt(0),
          items: [{ quantity: 1, unitCostPriceSnapshot: BigInt(500000) }],
        },
        {
          fulfillmentStatus: "CANCELLED",
          totalAmount: BigInt(5000000),
          paidAmount: BigInt(0),
          shippingFee: BigInt(0),
          discountAmount: BigInt(0),
          items: [{ quantity: 5, unitCostPriceSnapshot: BigInt(400000) }],
        },
      ],
      [{ amount: BigInt(300000) }]
    );

    expect(summary.grossRevenue).toBe(BigInt(3000000));
    expect(summary.cogs).toBe(BigInt(1700000));
    expect(summary.grossProfit).toBe(BigInt(1300000));
    expect(summary.totalExpenses).toBe(BigInt(300000));
    expect(summary.netProfit).toBe(BigInt(1000000));
    expect(summary.totalReceivables).toBe(BigInt(600000));
    expect(summary.validOrderCount).toBe(2);
    expect(summary.cancelledOrderCount).toBe(1);
  });
});
