import { createFileRoute } from "@tanstack/react-router";
import { ProductDetail } from "@/components/shop/product-detail";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/product/$productId")({
  head: ({ params }) =>
    pageHead(
      `товар ${params.productId}`,
      "обувь степмаркет: цена, категория, остаток и оформление заказа",
    ),
  component: ProductPage,
});
function ProductPage() {
  const { productId } = Route.useParams();
  return <ProductDetail id={Number(productId)} />;
}
