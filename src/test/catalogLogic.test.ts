import { describe, expect, it } from "vitest";
import mockData from "@/data/mockData.json";
import {
  canEdit,
  canManage,
  deleteOrder,
  deleteOrderItem,
  editOrderDate,
  enrichProduct,
  filterProducts,
  placeOrder,
  totalPrice,
  validateQuantity,
  type OrderItem,
  type ShopState,
} from "@/utils/catalogLogic";
import { loadShopState, saveToStorage, STORAGE_KEY } from "@/services/storage";

const data = mockData.variantA;
const today = new Date(2026, 11, 2);
const state: ShopState = { products: data.products, orders: data.orders };
const client = data.users.find((user) => user.login === "client1") ?? null;
const manager = data.users.find((user) => user.login === "manager1") ?? null;
const admin = data.users.find((user) => user.login === "admin1") ?? null;
const item: OrderItem = {
  id: 9000,
  variant_id: 101,
  product_id: 1,
  product_name: "Кроссовки беговые AirRun",
  manufacturer_name: "StepPro",
  size: "40",
  quantity: 2,
  unit_price: 4200,
};
function product(id: number) {
  const found = data.products.find((product) => product.id === id);
  if (!found) {
    throw new Error("Missing fixture");
  }
  return found;
}
describe("Catalog rules", () => {
  it("applies exactly 25% without orders in the previous calendar month", () => {
    expect(enrichProduct(product(1), state.orders, today).price).toBe(4200);
    expect(enrichProduct(product(4), state.orders, today).price).toBe(12800);
  });
  it("uses December of the previous year when today is in January", () => {
    const orders = state.orders.map((order) => ({ ...order, order_date: "2026-12-31" }));
    expect(enrichProduct(product(1), orders, new Date(2027, 0, 1)).price).toBe(5600);
    expect(enrichProduct(product(1), state.orders, new Date(2027, 0, 1)).price).toBe(4200);
  });
  it("marks >5 as many and <=5 as few", () => {
    expect(enrichProduct(product(1), state.orders, today).stockLabel).toBe("много");
    expect(enrichProduct(product(3), state.orders, today).stock).toBe(5);
    expect(enrichProduct(product(3), state.orders, today).stockLabel).toBe("мало");
  });
  it("highlights total stock <=3, not 5", () => {
    expect(enrichProduct(product(2), state.orders, today).stock).toBe(3);
    expect(enrichProduct(product(2), state.orders, today).lowStock).toBe(true);
    expect(enrichProduct(product(3), state.orders, today).lowStock).toBe(false);
  });
  it("combines description search, category and final-price sorting", () => {
    const results = filterProducts(state.products, state.orders, "кроссовки", "1", "desc", today);
    expect(results.map((product) => product.id)).toEqual([4, 1]);
    expect(
      filterProducts(state.products, state.orders, "амортизирующей", "1", "desc", today).map(
        (product) => product.id,
      ),
    ).toEqual([1]);
    expect(
      filterProducts(state.products, state.orders, "", "", "asc", today).map(
        (product) => product.id,
      ),
    ).toEqual([1, 5, 3, 2, 4]);
  });
  it.each(["0", "-1", "1.5", "a", "", "4"])("rejects invalid or excessive quantity %s", (raw) => {
    expect(validateQuantity(raw, 3)).not.toBe("");
  });
  it("accepts positive integer quantity up to stock", () => {
    expect(validateQuantity("3", 3)).toBe("");
  });
});
describe("Order rules and roles", () => {
  it("confirms with current date and deducts the selected variant immutably", () => {
    const next = placeOrder(state, client, client, [item], today);
    expect(next.products[0]?.variants[0]?.quantity).toBe(1);
    expect(state.products[0]?.variants[0]?.quantity).toBe(3);
    expect(next.orders[0]?.order_date).toBe("2026-12-02");
    expect(totalPrice(next.orders[0]?.items ?? [])).toBe(8400);
  });
  it("rejects duplicate draft entries exceeding combined stock", () => {
    expect(() => placeOrder(state, client, client, [item, { ...item, id: 9001 }], today)).toThrow();
  });
  it("guests cannot order and clients cannot order for another user", () => {
    expect(() => placeOrder(state, null, client, [item], today)).toThrow();
    expect(() => placeOrder(state, client, manager, [item], today)).toThrow();
  });
  it("manager can create an order for a selected client", () => {
    expect(placeOrder(state, manager, client, [item], today).orders[0]?.user_id).toBe(1);
  });
  it("only manager and admin manage orders", () => {
    expect(canManage(client)).toBe(false);
    expect(canManage(manager)).toBe(true);
    expect(canManage(admin)).toBe(true);
    expect(() => deleteOrder(state, client, 1)).toThrow();
  });
  it("whole-order removal restores all quantities", () => {
    const placed = placeOrder(state, client, client, [item], today);
    const next = deleteOrder(placed, manager, 3);
    expect(next.products[0]?.variants[0]?.quantity).toBe(3);
    expect(next.orders.map((order) => order.id)).toEqual([1, 2]);
  });
  it("only admin may edit dates", () => {
    expect(canEdit(manager)).toBe(false);
    expect(canEdit(admin)).toBe(true);
    expect(() => editOrderDate(state, manager, 1, "2026-12-01")).toThrow();
    expect(editOrderDate(state, admin, 1, "2026-12-01").orders[0]?.order_date).toBe("2026-12-01");
    expect(() => editOrderDate(state, admin, 1, "2026-02-30")).toThrow();
  });
  it("only admin removes a single item and restores its stock", () => {
    expect(() => deleteOrderItem(state, manager, 1, 1001)).toThrow();
    const next = deleteOrderItem(state, admin, 1, 1001);
    expect(
      next.products
        .find((product) => product.id === 4)
        ?.variants.find((variant) => variant.id === 402)?.quantity,
    ).toBe(5);
    expect(totalPrice(next.orders[0]?.items ?? [])).toBe(4600);
  });
  it("persists new writes and falls back on corrupted storage", () => {
    localStorage.clear();
    const next = placeOrder(state, client, client, [item], today);
    saveToStorage(STORAGE_KEY, next);
    expect(loadShopState(state).products[0]?.variants[0]?.quantity).toBe(1);
    localStorage.setItem(STORAGE_KEY, "{bad");
    expect(loadShopState(state).orders.length).toBe(2);
    localStorage.clear();
  });
});
