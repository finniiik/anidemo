import { createFileRoute } from "@tanstack/react-router";
import { Orders } from "@/components/shop/orders";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/orders")({
  head: () =>
    pageHead(
      "Заказы",
      "Список и состав заказов СтепМаркет. Управление заказами для менеджера и администратора.",
    ),
  component: Orders,
});
