import { createFileRoute } from "@tanstack/react-router";
import { Catalog } from "@/components/shop/catalog";
import { pageHead } from "@/utils/page-head";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "каталог обуви",
      "каталог степмаркет: кроссовки, ботинки, туфли и сандалии. актуальные остатки и цены.",
    ),
  component: Catalog,
});
