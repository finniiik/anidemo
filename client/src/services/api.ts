import type { Category, Order, OrderStatus, Product, User } from "@/utils/catalogLogic";

const baseUrl = (import.meta.env["VITE_API_URL"] || "http://localhost:5000/api").replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
const statusMessages: Record<number, string> = {
  400: "проверьте введённые данные",
  401: "войдите повторно",
  403: "недостаточно прав для этого действия",
  404: "запись не найдена",
  500: "ошибка сервера, попробуйте позднее",
};
async function request<T>(path: string, options: RequestInit = {}, user?: User): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (user) headers.set("x-user-id", String(user.id));
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(0, "сервер недоступен, проверьте подключение и повторите запрос");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error.toLocaleLowerCase("ru")
        : (statusMessages[response.status] ?? `ошибка запроса (${response.status})`);
    throw new ApiError(response.status, message);
  }
  if (body === null) throw new ApiError(response.status, "сервер вернул некорректный ответ");
  return body as T;
}
export interface ProductFilters {
  search: string;
  categoryId: string;
  sort: string;
}
export function productQuery(filters: ProductFilters) {
  const query = new URLSearchParams();
  if (filters.search.trim()) query.set("search", filters.search.trim());
  if (filters.categoryId) query.set("categoryId", filters.categoryId);
  if (filters.sort) query.set("sort", filters.sort);
  return query.size ? `?${query}` : "";
}
export const api = {
  login: (login: string) =>
    request<User>("/auth/login", { method: "POST", body: JSON.stringify({ login: login.trim() }) }),
  categories: (signal: AbortSignal) => request<Category[]>("/categories", { signal }),
  products: (filters: ProductFilters, signal: AbortSignal) =>
    request<Product[]>(`/products${productQuery(filters)}`, { signal }),
  product: (id: number, signal: AbortSignal) => request<Product>(`/products/${id}`, { signal }),
  orders: (user: User, signal: AbortSignal) => request<Order[]>("/orders", { signal }, user),
  createOrder: (user: User, productId: number, quantity: number) =>
    request<Order>(
      "/orders",
      { method: "POST", body: JSON.stringify({ productId, quantity }) },
      user,
    ),
  changeStatus: (user: User, id: number, status: OrderStatus) =>
    request<Order>(`/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }, user),
  deleteOrder: (user: User, id: number) =>
    request<{ id: number; deleted: boolean }>(`/orders/${id}`, { method: "DELETE" }, user),
};
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "не удалось выполнить запрос";
