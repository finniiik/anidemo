import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, productQuery } from "@/services/api";
import { loadUser, saveUser, USER_KEY } from "@/services/storage";
import {
  canEdit,
  canManage,
  isLowStock,
  stockLabel,
  validateQuantity,
  type User,
} from "@/utils/catalogLogic";

const user = (role: User["role"]): User => ({ id: 3, login: "client1", fullName: "клиент", role });
const reply = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));
const signal = () => new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
describe("остатки", () => {
  it("много при остатке больше 5", () => {
    expect(stockLabel(6)).toBe("много");
    expect(stockLabel(5)).toBe("мало");
  });
  it("подсветка при остатке не больше 3", () => {
    expect(isLowStock(3)).toBe(true);
    expect(isLowStock(4)).toBe(false);
  });
});
describe("количество", () => {
  it("принимает только целое положительное число", () => {
    expect(validateQuantity("2", 5)).toBe("");
    for (const raw of ["", "0", "-1", "1.5", "abc"]) expect(validateQuantity(raw, 5)).not.toBe("");
  });
  it("не больше остатка", () => {
    expect(validateQuantity("6", 5)).toBe("доступно только 5 шт.");
  });
});
describe("роли", () => {
  it("заказами управляют менеджер и администратор", () => {
    expect(canManage(user("client"))).toBe(false);
    expect(canManage(user("manager"))).toBe(true);
    expect(canManage(user("admin"))).toBe(true);
    expect(canManage(null)).toBe(false);
  });
  it("удаляет только администратор", () => {
    expect(canEdit(user("manager"))).toBe(false);
    expect(canEdit(user("admin"))).toBe(true);
  });
});
describe("запросы", () => {
  it("поиск, категория и сортировка уходят параметрами", () => {
    expect(productQuery({ search: " бег ", categoryId: "2", sort: "price_asc" })).toBe(
      "?search=%D0%B1%D0%B5%D0%B3&categoryId=2&sort=price_asc",
    );
    expect(productQuery({ search: "", categoryId: "", sort: "" })).toBe("");
  });
  it("заказ отправляется с x-user-id", async () => {
    const fetchMock = reply(201, { id: 1 });
    vi.stubGlobal("fetch", fetchMock);
    await api.createOrder(user("client"), 7, 2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/orders$/);
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("x-user-id")).toBe("3");
    expect(init.body).toBe(JSON.stringify({ productId: 7, quantity: 2 }));
  });
  it("каталог запрашивается без x-user-id", async () => {
    const fetchMock = reply(200, []);
    vi.stubGlobal("fetch", fetchMock);
    await api.products({ search: "", categoryId: "", sort: "" }, signal());
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).has("x-user-id")).toBe(false);
  });
  it("ошибка сервера показывается текстом из ответа", async () => {
    vi.stubGlobal("fetch", reply(400, { error: "Недостаточно товара на складе" }));
    await expect(api.createOrder(user("client"), 7, 99)).rejects.toMatchObject({
      status: 400,
      message: "недостаточно товара на складе",
    });
  });
  it("403 и 404 без текста получают понятное сообщение", async () => {
    vi.stubGlobal("fetch", reply(403, {}));
    await expect(api.deleteOrder(user("manager"), 1)).rejects.toMatchObject({
      status: 403,
      message: "недостаточно прав для этого действия",
    });
    vi.stubGlobal("fetch", reply(404, {}));
    await expect(api.product(999, signal())).rejects.toMatchObject({
      status: 404,
      message: "запись не найдена",
    });
  });
  it("недоступный сервер даёт ошибку сети", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("failed");
      }),
    );
    const error = await api.categories(signal()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
  });
});
describe("хранение пользователя", () => {
  it("сохраняется только текущий пользователь", () => {
    saveUser(user("admin"));
    expect(Object.keys(localStorage)).toEqual([USER_KEY]);
    expect(loadUser()).toEqual(user("admin"));
    saveUser(null);
    expect(loadUser()).toBeNull();
  });
  it("повреждённая запись отбрасывается", () => {
    localStorage.setItem(USER_KEY, JSON.stringify({ id: "x", role: "root" }));
    expect(loadUser()).toBeNull();
  });
});
