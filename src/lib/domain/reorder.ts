export interface ReorderInput {
  soldUnits: number;
  periodDays: number;
  currentStock: number;
  minStock: number;
  leadTimeDays: number;
  safetyBufferDays: number;
}

export interface ReorderSuggestion {
  salesVelocityPerDay: number;
  daysOfStockLeft: number | null;
  targetStock: number;
  suggestedReorderQty: number;
  needsReorder: boolean;
  explanationFa: string;
}

export function calculateReorderSuggestion(input: ReorderInput): ReorderSuggestion {
  const periodDays = Math.max(1, input.periodDays);
  const velocity = input.soldUnits / periodDays;
  const roundedVelocity = Math.round(velocity * 100) / 100;
  const daysOfStockLeft =
    velocity > 0 ? Math.floor(input.currentStock / velocity) : null;
  const coverageDays = Math.max(0, input.leadTimeDays) + Math.max(0, input.safetyBufferDays);
  const targetStock = Math.max(input.minStock, Math.ceil(velocity * coverageDays));
  const suggestedReorderQty = Math.max(0, targetStock - input.currentStock);
  const needsReorder = suggestedReorderQty > 0 || input.currentStock <= input.minStock;

  const explanationFa =
    input.soldUnits > 0
      ? `در ${periodDays} روز گذشته ${input.soldUnits} واحد فروش داشته (سرعت ${roundedVelocity} در روز). موجودی فعلی ${input.currentStock} واحد و موجودی هدف ${targetStock} واحد است؛ پیشنهاد خرید: ${suggestedReorderQty} واحد.`
      : `در ${periodDays} روز گذشته فروشی ثبت نشده است. موجودی فعلی ${input.currentStock} و حداقل موجودی ${input.minStock} واحد است${suggestedReorderQty > 0 ? `؛ پیشنهاد خرید: ${suggestedReorderQty} واحد.` : "."}`;

  return {
    salesVelocityPerDay: roundedVelocity,
    daysOfStockLeft,
    targetStock,
    suggestedReorderQty,
    needsReorder,
    explanationFa,
  };
}
