export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function positiveInteger(value, name) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 2147483647
  ) {
    throw new ApiError(400, `${name}: требуется положительное целое число`);
  }
  return value;
}

export function parseId(value, name = "id") {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value))
    throw new ApiError(400, `${name}: неверный формат`);
  return positiveInteger(Number(value), name);
}

export function monthAgo(now) {
  const result = new Date(now);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - 1);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function priceWithDiscount(price, hasRecentOrder) {
  const discountPercent = hasRecentOrder ? 0 : 25;
  const finalPrice = Math.round((Number(price) * 100 * (100 - discountPercent)) / 100) / 100;
  return { discountPercent, finalPrice };
}

export function authorizeOrder(user, order) {
  if (user.role === "client" && user.id !== order.userId)
    throw new ApiError(403, "Нет доступа к этому заказу");
}
