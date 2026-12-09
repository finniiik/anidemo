import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataset, useShop } from "./shop-context";
import { filterProducts } from "@/utils/catalogLogic";
import { DraftOrder, Price, ProductImage } from "./shared";

export function Catalog() {
  const { state, user, search, category, sort, setSearch, setCategory, setSort } = useShop();
  const products = filterProducts(
    state.products,
    state.orders,
    user ? search : "",
    user ? category : "",
    user ? sort : "",
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">КОЛЛЕКЦИЯ / 2026</div>
          <h1>Каталог обуви</h1>
        </div>
        <span className="catalog-count">{state.products.length} моделей в каталоге</span>
      </div>
      {user && (
        <div className="catalog-toolbar">
          <div className="search-input">
            <Search size={19} />
            <input
              aria-label="Поиск по названию и описанию"
              placeholder="Поиск по названию и описанию…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Очистить поиск"
                onClick={() => setSearch("")}
              >
                <X />
              </Button>
            )}
          </div>
          <select
            aria-label="Категория"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Все категории</option>
            {dataset.categories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <div className="sort-input">
            <SlidersHorizontal size={17} />
            <select
              aria-label="Сортировка по цене"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="">По умолчанию</option>
              <option value="asc">Цена: по возрастанию</option>
              <option value="desc">Цена: по убыванию</option>
            </select>
          </div>
        </div>
      )}
      <div className="catalog-caption">
        <span>{user && (search || category) ? `Найдено: ${products.length}` : "Все товары"}</span>
        <span>Цены в рублях, за пару</span>
      </div>
      <div className="catalog-list">
        {products.map((product) => (
          <Link
            className={`product-card ${product.lowStock ? "card-low-stock" : ""}`}
            to="/product/$productId"
            params={{ productId: String(product.id) }}
            key={product.id}
          >
            <div className="product-photo">
              <ProductImage product={product} />
              {product.discount && <span className="photo-discount">−25%</span>}
            </div>
            <div className="product-content">
              <span className="manufacturer">{product.manufacturer_name}</span>
              <h2>{product.name}</h2>
              <dl>
                <div>
                  <dt>Категория</dt>
                  <dd>{product.category_name}</dd>
                </div>
                <div>
                  <dt>Количество</dt>
                  <dd className={product.lowStock ? "stock-critical" : "stock-normal"}>
                    <span className="stock-dot" />
                    {product.stockLabel}
                    <span className="stock-number"> / {product.stock} шт.</span>
                  </dd>
                </div>
                <div>
                  <dt>Состав</dt>
                  <dd>{product.composition}</dd>
                </div>
              </dl>
            </div>
            <div className="product-price">
              <Price price={product.price} base={product.base_price} discount={product.discount} />
              <span className="product-open">
                Подробнее
                <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        ))}
      </div>
      {!products.length && (
        <div className="empty-state">
          <Search size={32} />
          <h2>Товары не найдены</h2>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setCategory("");
            }}
          >
            Сбросить поиск и категорию
          </Button>
        </div>
      )}
      <DraftOrder />
    </>
  );
}
