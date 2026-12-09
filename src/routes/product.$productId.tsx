import { createFileRoute } from "@tanstack/react-router";
import { ProductDetail } from "@/components/shop/product-detail";
import { dataset } from "@/components/shop/shop-context";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/product/$productId")({
  head: ({ params }) => {
    const product = dataset.products.find((product) => product.id === Number(params.productId));
    return pageHead(
      product?.name ?? "Товар не найден",
      product?.description ?? "Карточка товара СтепМаркет.",
    );
  },
  component: ProductPage,
});
function ProductPage() {
  const { productId } = Route.useParams();
  return <ProductDetail id={Number(productId)} />;
}
