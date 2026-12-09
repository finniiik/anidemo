import type { ShopState } from "@/utils/catalogLogic";

export const STORAGE_KEY = "pr_de_state_variantA";
export const USER_KEY = "pr_de_user_variantA";
export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function saveToStorage<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}
export function loadShopState(fallback: ShopState): ShopState {
  const state = loadFromStorage<ShopState>(STORAGE_KEY, fallback);
  if (
    !state ||
    !Array.isArray(state.products) ||
    !Array.isArray(state.orders) ||
    !state.products.every(
      (product) =>
        Array.isArray(product.variants) &&
        product.variants.every(
          (variant) => Number.isSafeInteger(variant.quantity) && variant.quantity >= 0,
        ),
    ) ||
    !state.orders.every((order) => Array.isArray(order.items))
  ) {
    return fallback;
  }
  return state;
}
