import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import { categoryName, isLowStock, stockLabel } from "@/utils/catalogLogic";
import { categoriesOptions, productsOptions } from "@/services/queries";
import { Price, ProductImage, RequestError } from "./shared";

export function Catalog() {
  const { user, search, category, sort, setSearch, setCategory, setSort } = useShop();
  const categories = useQuery(categoriesOptions());
  const products = useQuery(
    productsOptions({
      search: user ? search : "",
      categoryId: user ? category : "",
      sort: user ? sort : "",
    }),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">коллекция / 2026</div>
          <h1>каталог обуви</h1>
        </div>
        <span className="catalog-count">{products.data?.length ?? 0} моделей</span>
      </div>
      {user && (
        <div className="catalog-toolbar">
          <div className="search-input">
            <Search size={19} />
            <input
              aria-label="поиск по названию и описанию"
              placeholder="поиск по названию и описанию"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="очистить поиск"
                onClick={() => setSearch("")}
              >
                <X />
              </Button>
            )}
          </div>
          <select
            aria-label="категория"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            disabled={categories.isPending || categories.isError}
          >
            <option value="">все категории</option>
            {categories.data?.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name.toLocaleLowerCase("ru")}
              </option>
            ))}
          </select>
          <div className="sort-input">
            <SlidersHorizontal size={17} />
            <select
              aria-label="сортировка по цене"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="">по умолчанию</option>
              <option value="price_asc">цена: по возрастанию</option>
              <option value="price_desc">цена: по убыванию</option>
            </select>
          </div>
        </div>
      )}
      {categories.isError && !products.isError && (
        <RequestError error={categories.error} retry={() => void categories.refetch()} />
      )}
      <div className="catalog-caption">
        <span>
          {user && (search || category) ? `найдено: ${products.data?.length ?? 0}` : "все товары"}
        </span>
        <span>цены в рублях, за пару</span>
      </div>
      {products.isFetching && <p role="status">загрузка...</p>}
      {products.isError && (
        <RequestError error={products.error} retry={() => void products.refetch()} />
      )}
      <div className="catalog-list">
        {products.data?.map((product) => (
          <Link
            className={`product-card ${isLowStock(product.stock) ? "card-low-stock" : ""}`}
            to="/product/$productId"
            params={{ productId: String(product.id) }}
            key={product.id}
          >
            <div className="product-photo">
              <ProductImage product={product} />
              {product.discountPercent > 0 && (
                <span className="photo-discount">−{product.discountPercent}%</span>
              )}
            </div>
            <div className="product-content">
              <span className="manufacturer">{product.manufacturer?.toLocaleLowerCase("ru")}</span>
              <h2>{product.name.toLocaleLowerCase("ru")}</h2>
              <dl>
                <div>
                  <dt>категория</dt>
                  <dd>{categoryName(product).toLocaleLowerCase("ru")}</dd>
                </div>
                <div>
                  <dt>количество</dt>
                  <dd className={isLowStock(product.stock) ? "stock-critical" : "stock-normal"}>
                    <span className="stock-dot" />
                    {stockLabel(product.stock)}
                    <span className="stock-number"> / {product.stock} шт.</span>
                  </dd>
                </div>
                <div>
                  <dt>{product.composition ? "состав" : "описание"}</dt>
                  <dd>{(product.composition ?? product.description).toLocaleLowerCase("ru")}</dd>
                </div>
              </dl>
            </div>
            <div className="product-price">
              <Price
                price={product.finalPrice}
                base={product.price}
                discount={product.discountPercent}
              />
              <span className="product-open">
                подробнее
                <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        ))}
      </div>
      {products.isSuccess && !products.data.length && (
        <div className="empty-state">
          <Search size={32} />
          <h2>товары не найдены</h2>
          {user && (
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setCategory("");
              }}
            >
              сбросить поиск и категорию
            </Button>
          )}
        </div>
      )}
    </>
  );
}
