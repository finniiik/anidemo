import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { loadUser, saveUser } from "@/services/storage";
import type { User } from "@/utils/catalogLogic";

type Notice = { title: string; message: string; type: "error" | "success" };
interface ShopContextValue {
  user: User | null;
  ready: boolean;
  notice: Notice | null;
  dismissNotice: () => void;
  notify: (title: string, message: string, type?: "error" | "success") => void;
  login: (login: string) => Promise<void>;
  logout: () => void;
  search: string;
  category: string;
  sort: string;
  setSearch: (value: string) => void;
  setCategory: (value: string) => void;
  setSort: (value: string) => void;
}
const ShopContext = createContext<ShopContextValue | null>(null);
export function ShopProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("");
  useEffect(() => {
    setUser(loadUser());
    setReady(true);
  }, []);
  function notify(title: string, message: string, type: "error" | "success" = "success") {
    setNotice({ title, message, type });
  }
  function persist(user: User | null) {
    try {
      saveUser(user);
    } catch {
      notify(
        "не удалось сохранить вход",
        "после обновления страницы потребуется войти повторно",
        "error",
      );
    }
  }
  async function login(login: string) {
    const found = await api.login(login);
    setNotice(null);
    persist(found);
    setUser(found);
    queryClient.removeQueries({ queryKey: ["orders"] });
  }
  function logout() {
    persist(null);
    setUser(null);
    setSearch("");
    setCategory("");
    setSort("");
    setNotice(null);
    queryClient.removeQueries({ queryKey: ["orders"] });
  }
  return (
    <ShopContext.Provider
      value={{
        user,
        ready,
        notice,
        notify,
        dismissNotice: () => setNotice(null),
        login,
        logout,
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
  if (!context) throw new Error("shop provider is required");
  return context;
}
