export interface FinanceOrderInput {
  fulfillmentStatus: string;
  totalAmount: bigint;
  paidAmount: bigint;
  shippingFee: bigint;
  discountAmount: bigint;
  items: Array<{
    quantity: number;
    unitCostPriceSnapshot: bigint;
  }>;
}

export interface FinanceSummary {
  grossRevenue: bigint;
  cogs: bigint;
  grossProfit: bigint;
  totalExpenses: bigint;
  netProfit: bigint;
  totalPaid: bigint;
  totalReceivables: bigint;
  validOrderCount: number;
  cancelledOrderCount: number;
}

export function calculateFinanceSummary(
  orders: FinanceOrderInput[],
  expenses: Array<{ amount: bigint }>
): FinanceSummary {
  let grossRevenue = BigInt(0);
  let cogs = BigInt(0);
  let totalPaid = BigInt(0);
  let totalReceivables = BigInt(0);
  let validOrderCount = 0;
  let cancelledOrderCount = 0;

  for (const order of orders) {
    if (order.fulfillmentStatus === "CANCELLED") {
      cancelledOrderCount += 1;
      continue;
    }
    validOrderCount += 1;
    grossRevenue += order.totalAmount;
    totalPaid += order.paidAmount;
    if (order.totalAmount > order.paidAmount) {
      totalReceivables += order.totalAmount - order.paidAmount;
    }
    for (const item of order.items) {
      cogs += BigInt(item.quantity) * item.unitCostPriceSnapshot;
    }
  }

  let totalExpenses = BigInt(0);
  for (const exp of expenses) {
    totalExpenses += exp.amount;
  }

  const grossProfit = grossRevenue - cogs;
  const netProfit = grossProfit - totalExpenses;

  return {
    grossRevenue,
    cogs,
    grossProfit,
    totalExpenses,
    netProfit,
    totalPaid,
    totalReceivables,
    validOrderCount,
    cancelledOrderCount,
  };
}
