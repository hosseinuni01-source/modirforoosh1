export function formatToman(value: bigint | number | string): string {
  const num = typeof value === "bigint" ? Number(value) : Number(value || 0);
  if (!Number.isFinite(num)) return "۰ تومان";
  return `${new Intl.NumberFormat("fa-IR").format(Math.trunc(num))} تومان`;
}

export function formatNumber(value: number | bigint): string {
  const num = typeof value === "bigint" ? Number(value) : value;
  return new Intl.NumberFormat("fa-IR").format(num);
}

export function serializeBigInt<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, value) =>
      typeof value === "bigint" ? value.toString() : value
    )
  ) as T;
}
