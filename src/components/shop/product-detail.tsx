import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CircleAlert, Plus, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import { enrichProduct, validateQuantity, type Product } from "@/utils/catalogLogic";
import { BackButton, DraftOrder, Price, ProductImage } from "./shared";

export function ProductDetail({ id }: { id: number }) {
  const { state } = useShop();
  const product = state.products.find((product) => product.id === id);
  if (!product) {
    return (
      <>
        <BackButton />
        <div className="empty-state">
          <h1>Товар не найден</h1>
          <Button asChild>
            <Link to="/">В каталог</Link>
          </Button>
        </div>
      </>
    );
  }
  return <ProductForm key={product.id} product={product} />;
}
function ProductForm({ product }: { product: Product }) {
  const { state, user, draft, addDraft } = useShop();
  const [variantId, setVariantId] = useState(
    product.variants.find((variant) => variant.quantity > 0)?.id ?? 0,
  );
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const enriched = enrichProduct(product, state.orders);
  const selected = product.variants.find((variant) => variant.id === variantId);
  const reserved = draft
    .filter((item) => item.variant_id === variantId)
    .reduce((sum, item) => sum + item.quantity, 0);
  const available = Math.max(0, (selected?.quantity ?? 0) - reserved);
  function add() {
    const issue = validateQuantity(quantity, available);
    if (!user || !selected || issue) {
      setError(issue || "Выберите доступный размер.");
      return;
    }
    addDraft({
      id: Date.now(),
      product_id: product.id,
      variant_id: selected.id,
      product_name: product.name,
      manufacturer_name: product.manufacturer_name,
      size: selected.size,
      quantity: Number(quantity),
      unit_price: enriched.price,
    });
    setAdded(true);
    setQuantity("1");
    setError("");
  }
  return (
    <>
      <BackButton />
      <div className="detail-grid">
        <div className="detail-photo">
          <ProductImage product={product} />
          {enriched.discount && <span className="photo-discount">−25%</span>}
        </div>
        <div className="detail-content">
          <div className="eyebrow">
            {product.category_name} / {product.manufacturer_name}
          </div>
          <h1>{product.name}</h1>
          <p className="product-description">{product.description}</p>
          <div className="detail-price">
            <Price price={enriched.price} base={product.base_price} discount={enriched.discount} />
            <span className={enriched.lowStock ? "stock-critical" : "stock-normal"}>
              <span className="stock-dot" />
              {enriched.stockLabel} · {enriched.stock} шт.
            </span>
          </div>
          <dl className="detail-meta">
            <dt>Производитель</dt>
            <dd>{product.manufacturer_name}</dd>
            <dt>Состав</dt>
            <dd>{product.composition}</dd>
            <dt>Категория</dt>
            <dd>{product.category_name}</dd>
          </dl>
          {user ? (
            <div className="purchase-form">
              <label>Размер, EU</label>
              <div className="size-buttons">
                {product.variants.map((variant) => (
                  <Button
                    key={variant.id}
                    variant={variant.id === variantId ? "default" : "outline"}
                    className="size-button"
                    disabled={variant.quantity === 0}
                    aria-pressed={variant.id === variantId}
                    onClick={() => {
                      setVariantId(variant.id);
                      setQuantity("1");
                      setError("");
                      setAdded(false);
                    }}
                  >
                    {variant.size}
                  </Button>
                ))}
              </div>
              <div className="quantity-row">
                <label htmlFor="quantity">
                  Количество
                  <input
                    id="quantity"
                    type="text"
                    inputMode="numeric"
                    value={quantity}
                    aria-invalid={Boolean(error)}
                    aria-describedby="quantity-error"
                    onChange={(event) => {
                      const raw = event.target.value;
                      setAdded(false);
                      const issue = validateQuantity(raw, available);
                      if (raw !== "" && (!/^\d+$/.test(raw) || Number(raw) > available)) {
                        setError(issue);
                        return;
                      }
                      setQuantity(raw);
                      setError(issue);
                    }}
                  />
                </label>
                <span>
                  Доступно: {available} пар{reserved > 0 && <small>В черновике: {reserved}</small>}
                </span>
              </div>
              {error && (
                <p className="field-error" id="quantity-error" role="alert">
                  <CircleAlert size={15} />
                  {error}
                </p>
              )}
              <Button size="lg" disabled={available === 0} onClick={add}>
                <Plus />
                {added ? "Добавить ещё" : "Добавить в заказ"}
              </Button>
              {added && <p className="added-message">Товар добавлен в черновик</p>}
            </div>
          ) : (
            <div className="guest-purchase">
              <ShoppingBag size={20} />
              <Button asChild>
                <Link to="/login">Войти для оформления</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
      <DraftOrder />
    </>
  );
}
