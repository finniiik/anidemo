import { createFileRoute } from "@tanstack/react-router";
import { Catalog } from "@/components/shop/catalog";
import { pageHead } from "@/utils/page-head";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Каталог обуви",
      "Каталог СтепМаркет: кроссовки, ботинки, туфли и сандалии. Актуальные остатки, размеры и цены.",
    ),
  component: Catalog,
});
