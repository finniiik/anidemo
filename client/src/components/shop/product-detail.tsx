import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import {
  categoryName,
  isLowStock,
  stockLabel,
  validateQuantity,
  type Product,
} from "@/utils/catalogLogic";
import { api, errorMessage } from "@/services/api";
import { productOptions, refreshShop } from "@/services/queries";
import { BackButton, Price, ProductImage, RequestError } from "./shared";

export function ProductDetail({ id }: { id: number }) {
  const product = useQuery(productOptions(id));
  return (
    <>
      <BackButton />
      {product.isPending && (
        <div className="loading-state" role="status">
          загрузка...
        </div>
      )}
      {product.isError && (
        <RequestError error={product.error} retry={() => void product.refetch()} />
      )}
      {product.data && <ProductForm key={product.data.id} product={product.data} />}
    </>
  );
}
function ProductForm({ product }: { product: Product }) {
  const { user, notify } = useShop();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const sending = useRef(false);
  const order = useMutation({
    mutationFn: (amount: number) => {
      if (!user) throw new Error("войдите для оформления заказа");
      return api.createOrder(user, product.id, amount);
    },
    onSuccess: async (created) => {
      setError("");
      setQuantity("1");
      await refreshShop(queryClient);
      notify("заказ оформлен", `заказ №${created.id} сохранён`);
    },
    onError: (error) => setError(errorMessage(error)),
    onSettled: () => {
      sending.current = false;
    },
  });
  return (
    <div className="detail-grid">
      <div className="detail-photo">
        <ProductImage product={product} />
        {product.discountPercent > 0 && (
          <span className="photo-discount">−{product.discountPercent}%</span>
        )}
      </div>
      <div className="detail-content">
        <div className="eyebrow">{categoryName(product).toLocaleLowerCase("ru")}</div>
        <h1>{product.name.toLocaleLowerCase("ru")}</h1>
        <p className="product-description">{product.description.toLocaleLowerCase("ru")}</p>
        <div className="detail-price">
          <Price
            price={product.finalPrice}
            base={product.price}
            discount={product.discountPercent}
          />
          <span className={isLowStock(product.stock) ? "stock-critical" : "stock-normal"}>
            <span className="stock-dot" />
            {stockLabel(product.stock)} · {product.stock} шт.
          </span>
        </div>
        <dl className="detail-meta">
          {product.manufacturer && (
            <>
              <dt>производитель</dt>
              <dd>{product.manufacturer.toLocaleLowerCase("ru")}</dd>
            </>
          )}
          {product.composition && (
            <>
              <dt>состав</dt>
              <dd>{product.composition.toLocaleLowerCase("ru")}</dd>
            </>
          )}
          <dt>категория</dt>
          <dd>{categoryName(product).toLocaleLowerCase("ru")}</dd>
        </dl>
        {user && (
          <form
            className="purchase-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (sending.current) return;
              const issue = validateQuantity(quantity, product.stock);
              setError(issue);
              if (issue) return;
              sending.current = true;
              order.mutate(Number(quantity));
            }}
          >
            <div className="quantity-row">
              <label htmlFor="quantity">
                количество
                <input
                  id="quantity"
                  type="text"
                  inputMode="numeric"
                  value={quantity}
                  disabled={order.isPending}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "quantity-error" : undefined}
                  onChange={(event) => {
                    setQuantity(event.target.value);
                    setError("");
                  }}
                />
              </label>
              <span>доступно: {product.stock} пар</span>
            </div>
            {error && (
              <p className="field-error" id="quantity-error" role="alert">
                <CircleAlert size={15} />
                {error}
              </p>
            )}
            <Button size="lg" type="submit" disabled={order.isPending || product.stock === 0}>
              <ShoppingBag />
              {order.isPending ? "загрузка..." : "оформить заказ"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
