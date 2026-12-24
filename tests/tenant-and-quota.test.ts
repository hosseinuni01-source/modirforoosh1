import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { assertOrderQuota, hashWebhookToken } from "@/lib/domain/webhook";
import { decrementStockAtomically } from "@/lib/domain/inventory";

describe("multi-tenant isolation and plan quota enforcement", () => {
  it("blocks orders when FREE plan monthly quota is exhausted", () => {
    expect(() =>
      assertOrderQuota({
        planTier: "FREE",
        maxMonthlyOrders: 50,
        currentMonthOrders: 50,
      })
    ).toThrow("QUOTA:");
  });

  it("allows orders above 50 on PRO plan", () => {
    expect(() =>
      assertOrderQuota({
        planTier: "PRO",
        maxMonthlyOrders: 100000,
        currentMonthOrders: 150,
      })
    ).not.toThrow();
  });

  it("scopes atomic inventory updates strictly by shopId", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const create = vi.fn().mockResolvedValue({});
    const mockTx = {
      productVariant: { updateMany },
      inventoryMovement: { create },
    } as unknown as Prisma.TransactionClient;

    await decrementStockAtomically(mockTx, {
      shopId: "shop-tenant-A",
      variantId: "variant-1",
      quantity: 2,
      reason: "sale",
    });

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "variant-1",
          shopId: "shop-tenant-A",
          stock: { gte: 2 },
        }),
      })
    );
  });

  it("hashes webhook tokens deterministically", () => {
    expect(hashWebhookToken("mf_wh_test")).toBe(hashWebhookToken("mf_wh_test"));
    expect(hashWebhookToken("mf_wh_test")).not.toBe("mf_wh_test");
  });
});
