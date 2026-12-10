import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api, type ProductFilters } from "./api";
import type { User } from "@/utils/catalogLogic";

export const categoriesOptions = () =>
  queryOptions({
    queryKey: ["categories"],
    queryFn: ({ signal }) => api.categories(signal),
    retry: false,
    staleTime: 60000,
  });
export const productsOptions = (filters: ProductFilters) =>
  queryOptions({
    queryKey: ["products", filters],
    queryFn: ({ signal }) => api.products(filters, signal),
    retry: false,
  });
export const productOptions = (id: number) =>
  queryOptions({
    queryKey: ["product", id],
    queryFn: ({ signal }) => api.product(id, signal),
    retry: false,
  });
export const ordersOptions = (user: User | null) =>
  queryOptions({
    queryKey: ["orders", user?.id],
    queryFn: ({ signal }) => {
      if (!user) throw new Error("войдите для просмотра заказов");
      return api.orders(user, signal);
    },
    enabled: Boolean(user),
    retry: false,
  });
export async function refreshShop(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["products"] }),
    queryClient.invalidateQueries({ queryKey: ["product"] }),
    queryClient.invalidateQueries({ queryKey: ["orders"] }),
  ]);
}
