import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import mockData from "@/data/mockData.json";
import {
  loadFromStorage,
  loadShopState,
  saveToStorage,
  STORAGE_KEY,
  USER_KEY,
} from "@/services/storage";
import {
  deleteOrder,
  deleteOrderItem,
  editOrderDate,
  placeOrder,
  type OrderItem,
  type ShopState,
  type User,
} from "@/utils/catalogLogic";

export const dataset = mockData.variantA;
const initial: ShopState = { products: dataset.products, orders: dataset.orders };
type Notice = { title: string; message: string; type: "error" | "success" };
interface ShopContextValue {
  state: ShopState;
  user: User | null;
  ready: boolean;
  draft: OrderItem[];
  targetClient: number | null;
  setTargetClient: (id: number) => void;
  notice: Notice | null;
  dismissNotice: () => void;
  notify: (title: string, message: string, type?: "error" | "success") => void;
  login: (login: string) => boolean;
  logout: () => void;
  addDraft: (item: OrderItem) => void;
  removeDraft: (id: number) => void;
  cancelDraft: () => void;
  confirmOrder: () => boolean;
  removeOrder: (id: number) => void;
  removeItem: (orderId: number, itemId: number) => void;
  changeDate: (id: number, date: string) => void;
  search: string;
  category: string;
  sort: string;
  setSearch: (value: string) => void;
  setCategory: (value: string) => void;
  setSort: (value: string) => void;
}
const ShopContext = createContext<ShopContextValue | null>(null);
export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initial);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<OrderItem[]>([]);
  const [targetClient, setTargetClient] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("");
  useEffect(() => {
    setState(loadShopState(initial));
    const id = loadFromStorage<number | null>(USER_KEY, null);
    const savedUser = dataset.users.find((user) => user.id === id) ?? null;
    setUser(savedUser);
    setTargetClient(savedUser?.id ?? null);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) {
      return;
    }
    try {
      saveToStorage(STORAGE_KEY, state);
      saveToStorage(USER_KEY, user?.id ?? null);
    } catch {
      setNotice({
        title: "Не удалось сохранить",
        message: "Хранилище браузера недоступно. Изменения сохранятся только до закрытия страницы.",
        type: "error",
      });
    }
  }, [state, user, ready]);
  function notify(title: string, message: string, type: "error" | "success" = "success") {
    setNotice({ title, message, type });
  }
  function login(login: string) {
    const found = dataset.users.find((user) => user.login === login.trim());
    if (!found) {
      notify(
        "Ошибка входа",
        login.trim() ? "Пользователь с таким логином не найден." : "Введите логин пользователя.",
        "error",
      );
      return false;
    }
    setUser(found);
    setTargetClient(found.id);
    setNotice(null);
    return true;
  }
  function logout() {
    setUser(null);
    setTargetClient(null);
    setDraft([]);
    setSearch("");
    setCategory("");
    setSort("");
    setNotice(null);
  }
  function addDraft(item: OrderItem) {
    setDraft((current) => {
      const existing = current.find(
        (other) => other.variant_id === item.variant_id && other.product_id === item.product_id,
      );
      return existing
        ? current.map((other) =>
            other.id === existing.id
              ? { ...other, quantity: other.quantity + item.quantity }
              : other,
          )
        : [...current, item];
    });
  }
  function confirmOrder() {
    try {
      const client = dataset.users.find((client) => client.id === targetClient) ?? user;
      const next = placeOrder(state, user, client, draft);
      setState(next);
      setDraft([]);
      setTargetClient(user?.id ?? null);
      notify("Заказ оформлен", `Заказ №${next.orders[0]?.id} сохранён. Остатки обновлены.`);
      return true;
    } catch (error) {
      notify(
        "Заказ не оформлен",
        error instanceof Error ? error.message : "Проверьте заказ.",
        "error",
      );
      return false;
    }
  }
  function mutate(action: (state: ShopState) => ShopState, message: string) {
    try {
      setState(action(state));
      notify("Изменения сохранены", message);
    } catch (error) {
      notify(
        "Операция недоступна",
        error instanceof Error ? error.message : "Попробуйте ещё раз.",
        "error",
      );
    }
  }
  return (
    <ShopContext.Provider
      value={{
        state,
        user,
        ready,
        draft,
        targetClient,
        setTargetClient,
        notice,
        notify,
        dismissNotice: () => setNotice(null),
        login,
        logout,
        addDraft,
        removeDraft: (id) => setDraft((items) => items.filter((item) => item.id !== id)),
        cancelDraft: () => {
          setDraft([]);
          setTargetClient(user?.id ?? null);
        },
        confirmOrder,
        removeOrder: (id) =>
          mutate(
            (state) => deleteOrder(state, user, id),
            "Заказ удалён, товары возвращены в остаток.",
          ),
        removeItem: (orderId, itemId) =>
          mutate(
            (state) => deleteOrderItem(state, user, orderId, itemId),
            "Позиция удалена, количество возвращено в остаток.",
          ),
        changeDate: (id, date) =>
          mutate((state) => editOrderDate(state, user, id, date), "Дата заказа обновлена."),
        search,
        category,
        sort,
        setSearch,
        setCategory,
        setSort,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}
export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error("ShopProvider is required");
  }
  return context;
}
