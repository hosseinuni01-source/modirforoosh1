import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import {
  calculateWeightedAverageCost,
  decrementStockAtomically,
} from "@/lib/domain/inventory";

describe("inventory domain rules", () => {
  it("calculates integer weighted average cost with BigInt", () => {
    const avg = calculateWeightedAverageCost({
      currentStock: 10,
      currentBuyPrice: BigInt(100000),
      incomingQty: 10,
      incomingUnitCost: BigInt(200000),
    });
    expect(avg).toBe(BigInt(150000));
  });

  it("prevents negative stock when conditional decrement matches zero rows", async () => {
    const mockTx = {
      productVariant: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      inventoryMovement: {
        create: vi.fn(),
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      decrementStockAtomically(mockTx, {
        shopId: "shop-a",
        variantId: "var-1",
        quantity: 5,
        reason: "test order",
      })
    ).rejects.toThrow("DOMAIN:");
  });
});
