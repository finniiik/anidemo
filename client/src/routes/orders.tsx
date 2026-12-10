import { createFileRoute } from "@tanstack/react-router";
import { Orders } from "@/components/shop/orders";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/orders")({
  head: () =>
    pageHead(
      "заказы",
      "заказы степмаркет: товары, количество, сумма и статусы для клиента, менеджера и администратора.",
    ),
  component: Orders,
});
