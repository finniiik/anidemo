import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  LogIn,
  LogOut,
  Package,
  ShoppingBag,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataset, useShop } from "./shop-context";
import { canManage, money, totalPrice, type Product } from "@/utils/catalogLogic";

export function ShopShell({ children }: { children: React.ReactNode }) {
  const { user, logout, notice, dismissNotice, ready } = useShop();
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <div className="shop-app">
      <header className="shop-header">
        <div className="header-inner">
          <Link to="/" className="shop-brand">
            <span className="brand-mark">
              <img src="/logo.png" alt="Логотип СтепМаркет" width="44" height="44" />
            </span>
            <span>
              <strong>
                СтепМаркет<span className="brand-dot">.</span>
              </strong>
              <small>ОБУВЬ НА КАЖДЫЙ ДЕНЬ</small>
            </span>
          </Link>
          <div className="header-right">
            {canManage(user) && (
              <Button asChild variant={path === "/orders" ? "secondary" : "ghost"}>
                <Link to="/orders">
                  <Package />
                  Заказы
                </Link>
              </Button>
            )}
            {user ? (
              <>
                <div className="user-info">
                  <strong>{user.full_name}</strong>
                  <small>
                    <span className="status-dot" />
                    {user.role_name}
                  </small>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Выйти"
                  title="Выйти"
                  onClick={() => {
                    logout();
                    void navigate({ to: "/" });
                  }}
                >
                  <LogOut />
                </Button>
              </>
            ) : (
              <>
                <span className="guest-label">Гость</span>
                <Button asChild>
                  <Link to="/login">
                    <LogIn />
                    Войти
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="shop-main">
        {notice && (
          <div className={`shop-notice ${notice.type}`} role="alert">
            {notice.type === "error" ? <CircleAlert size={21} /> : <CheckCircle2 size={21} />}
            <div>
              <strong>{notice.title}</strong>
              <p>{notice.message}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Закрыть уведомление"
              onClick={dismissNotice}
            >
              <X />
            </Button>
          </div>
        )}
        {ready ? children : <div className="loading-state">Загрузка каталога…</div>}
      </main>
      <footer className="shop-footer">
        <span>© 2026 {dataset.companyName}</span>
        <span>
          <span className="status-dot" />
          Локальный режим
        </span>
      </footer>
    </div>
  );
}
export function BackButton() {
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  return (
    <Button
      variant="ghost"
      className="back-button"
      onClick={() => {
        if ((location.state.__TSR_index ?? 0) > 0) {
          window.history.back();
        } else {
          void navigate({ to: "/" });
        }
      }}
    >
      <ArrowLeft />
      Назад
    </Button>
  );
}
export function ProductImage({
  product,
  className = "",
}: {
  product: Product;
  className?: string;
}) {
  return (
    <img
      className={className}
      src={product.image || "/picture.png"}
      alt={product.image ? product.name : "Нет фото"}
      onError={(event) => {
        const image = event.currentTarget;
        if (!image.src.endsWith("/picture.png")) {
          image.src = "/picture.png";
        }
      }}
    />
  );
}
export function Price({
  price,
  base,
  discount,
}: {
  price: number;
  base: number;
  discount: boolean;
}) {
  return (
    <div className="price-block">
      {discount && <span className="price-old">{money(base)}</span>}
      <strong className="price-current">{money(price)}</strong>
      {discount ? (
        <span className="discount-label">−25% скидка</span>
      ) : (
        <span className="no-discount">Без скидки</span>
      )}
    </div>
  );
}
export function DraftOrder() {
  const { draft, removeDraft, cancelDraft, confirmOrder, user, targetClient, setTargetClient } =
    useShop();
  const navigate = useNavigate();
  if (!draft.length) {
    return null;
  }
  return (
    <section className="draft-section">
      <div className="section-heading">
        <h2>
          <ShoppingBag size={21} />
          Черновик заказа <span className="count-badge">{draft.length}</span>
        </h2>
        <Button variant="ghost" onClick={cancelDraft}>
          Отменить заказ
        </Button>
      </div>
      {canManage(user) && (
        <label className="client-select">
          Клиент
          <select
            value={targetClient ?? ""}
            onChange={(event) => setTargetClient(Number(event.target.value))}
          >
            {dataset.users.map((client) => (
              <option key={client.id} value={client.id}>
                {client.full_name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="draft-items">
        {draft.map((item) => (
          <div className="draft-item" key={item.id}>
            <div>
              <strong>{item.product_name}</strong>
              <small>
                Размер {item.size} · {item.quantity} шт. × {money(item.unit_price)}
              </small>
            </div>
            <span>{money(item.quantity * item.unit_price)}</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Убрать ${item.product_name} из черновика`}
              onClick={() => removeDraft(item.id)}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      <div className="draft-total">
        <div>
          <small>Итого</small>
          <strong>{money(totalPrice(draft))}</strong>
        </div>
        <Button
          size="lg"
          onClick={() => {
            if (confirmOrder()) {
              void navigate({ to: "/" });
            }
          }}
        >
          Оформить заказ
          <ArrowRight />
        </Button>
      </div>
    </section>
  );
}
