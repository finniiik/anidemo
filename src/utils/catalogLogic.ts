export interface Variant {
  id: number;
  size: string;
  quantity: number;
}
export interface Product {
  id: number;
  name: string;
  category_id: number;
  category_name: string;
  manufacturer_name: string;
  composition: string;
  description: string;
  base_price: number;
  image: string;
  variants: Variant[];
}
export interface User {
  id: number;
  login: string;
  full_name: string;
  role_code: string;
  role_name: string;
}
export interface OrderItem {
  id: number;
  variant_id: number;
  product_id: number;
  product_name: string;
  manufacturer_name: string;
  size: string;
  quantity: number;
  unit_price: number;
}
export interface Order {
  id: number;
  user_id: number;
  client_full_name: string;
  order_date: string;
  items: OrderItem[];
}
export interface ShopState {
  products: Product[];
  orders: Order[];
}

export const money = (value: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(value);
export const canManage = (user: User | null) =>
  user?.role_code === "manager" || user?.role_code === "admin";
export const canEdit = (user: User | null) => user?.role_code === "admin";
export const totalPrice = (items: OrderItem[]) =>
  items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
export function dateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function enrichProduct(product: Product, orders: Order[], today = new Date()) {
  const previous = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const month = dateString(previous).slice(0, 7);
  const discount = !orders.some(
    (order) =>
      order.order_date.slice(0, 7) === month &&
      order.items.some((item) => item.product_id === product.id),
  );
  const stock = product.variants.reduce((sum, variant) => sum + variant.quantity, 0);
  return {
    ...product,
    discount,
    price: product.base_price * (discount ? 0.75 : 1),
    stock,
    stockLabel: stock > 5 ? "много" : "мало",
    lowStock: stock <= 3,
  };
}
export function filterProducts(
  products: Product[],
  orders: Order[],
  search: string,
  category: string,
  sort: string,
  today = new Date(),
) {
  const query = search.trim().toLocaleLowerCase("ru");
  const result = products
    .map((product) => enrichProduct(product, orders, today))
    .filter(
      (product) =>
        (!category || String(product.category_id) === category) &&
        `${product.name} ${product.description}`.toLocaleLowerCase("ru").includes(query),
    );
  if (sort) {
    result.sort((a, b) => (sort === "asc" ? a.price - b.price : b.price - a.price));
  }
  return result;
}
export function validateQuantity(raw: string, available: number) {
  if (!/^\d+$/.test(raw) || Number(raw) < 1 || !Number.isSafeInteger(Number(raw))) {
    return "Введите целое положительное число.";
  }
  if (Number(raw) > available) {
    return `Доступно только ${available} шт.`;
  }
  return "";
}
function changeStock(products: Product[], items: OrderItem[], direction: number) {
  return products.map((product) => ({
    ...product,
    variants: product.variants.map((variant) => ({
      ...variant,
      quantity:
        variant.quantity +
        direction *
          items
            .filter((item) => item.product_id === product.id && item.variant_id === variant.id)
            .reduce((sum, item) => sum + item.quantity, 0),
    })),
  }));
}
export function placeOrder(
  state: ShopState,
  user: User | null,
  client: User | null,
  items: OrderItem[],
  today = new Date(),
): ShopState {
  if (!user || !client || (!canManage(user) && user.id !== client.id) || items.length === 0) {
    throw new Error("Войдите и добавьте товары в заказ.");
  }
  for (const item of items) {
    const product = state.products.find((product) => product.id === item.product_id);
    const variant = product?.variants.find((variant) => variant.id === item.variant_id);
    const requested = items
      .filter(
        (other) => other.product_id === item.product_id && other.variant_id === item.variant_id,
      )
      .reduce((sum, other) => sum + other.quantity, 0);
    if (
      !variant ||
      validateQuantity(String(item.quantity), variant.quantity) ||
      requested > variant.quantity
    ) {
      throw new Error("Остаток товара изменился. Проверьте количество.");
    }
  }
  const pricedItems = items.map((item) => {
    const product = state.products.find((product) => product.id === item.product_id);
    return {
      ...item,
      unit_price: product ? enrichProduct(product, state.orders, today).price : item.unit_price,
    };
  });
  const order: Order = {
    id: Math.max(0, ...state.orders.map((order) => order.id)) + 1,
    user_id: client.id,
    client_full_name: client.full_name,
    order_date: dateString(today),
    items: pricedItems,
  };
  return {
    products: changeStock(state.products, pricedItems, -1),
    orders: [order, ...state.orders],
  };
}
export function deleteOrder(state: ShopState, user: User | null, id: number): ShopState {
  if (!canManage(user)) {
    throw new Error("Удаление заказов доступно Менеджеру и Администратору.");
  }
  const order = state.orders.find((order) => order.id === id);
  if (!order) {
    throw new Error("Заказ не найден.");
  }
  return {
    products: changeStock(state.products, order.items, 1),
    orders: state.orders.filter((order) => order.id !== id),
  };
}
export function deleteOrderItem(
  state: ShopState,
  user: User | null,
  orderId: number,
  itemId: number,
): ShopState {
  if (!canEdit(user)) {
    throw new Error("Удаление позиций доступно только Администратору.");
  }
  const order = state.orders.find((order) => order.id === orderId);
  const item = order?.items.find((item) => item.id === itemId);
  if (!item) {
    throw new Error("Позиция не найдена.");
  }
  return {
    products: changeStock(state.products, [item], 1),
    orders: state.orders.map((order) =>
      order.id === orderId
        ? { ...order, items: order.items.filter((item) => item.id !== itemId) }
        : order,
    ),
  };
}
export function editOrderDate(
  state: ShopState,
  user: User | null,
  id: number,
  date: string,
): ShopState {
  if (!canEdit(user)) {
    throw new Error("Изменение даты доступно только Администратору.");
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(new Date(`${date}T12:00:00`).getTime()) ||
    dateString(new Date(`${date}T12:00:00`)) !== date
  ) {
    throw new Error("Укажите корректную дату заказа.");
  }
  return {
    ...state,
    orders: state.orders.map((order) => (order.id === id ? { ...order, order_date: date } : order)),
  };
}
