export interface User {
  id: number;
  login: string;
  fullName: string;
  role: "client" | "manager" | "admin";
}
export interface Category {
  id: number;
  name: string;
}
export interface Product {
  id: number;
  name: string;
  description: string;
  categoryId: number;
  category?: Category;
  Category?: Category;
  manufacturer?: string;
  composition?: string;
  image: string | null;
  price: number;
  stock: number;
  discountPercent: number;
  finalPrice: number;
}
export type OrderStatus = "new" | "completed" | "cancelled";
export interface Order {
  id: number;
  userId: number;
  productId: number;
  quantity: number;
  totalPrice: number;
  status: OrderStatus;
  createdAt: string;
  user?: User;
  product?: Product;
}
export const money = (value: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 2,
  }).format(value);
export const canManage = (user: User | null) => user?.role === "manager" || user?.role === "admin";
export const canEdit = (user: User | null) => user?.role === "admin";
export const roleName = (user: User) =>
  ({ client: "клиент", manager: "менеджер", admin: "администратор" })[user.role];
export const statusName = (status: OrderStatus) =>
  ({ new: "новый", completed: "завершён", cancelled: "отменён" })[status];
export const stockLabel = (stock: number) => (stock > 5 ? "много" : "мало");
export const isLowStock = (stock: number) => stock <= 3;
export const categoryName = (product: Product) =>
  product.category?.name ?? product.Category?.name ?? "без категории";
export function validateQuantity(raw: string, available: number) {
  if (!/^\d+$/.test(raw) || Number(raw) < 1 || !Number.isSafeInteger(Number(raw)))
    return "введите целое положительное число";
  if (Number(raw) > available) return `доступно только ${available} шт.`;
  return "";
}
