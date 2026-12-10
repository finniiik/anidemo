import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, CircleAlert, LogIn, LogOut, Package, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import { money, roleName, type Product } from "@/utils/catalogLogic";
import { errorMessage } from "@/services/api";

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
              <img src="/logo.png" alt="логотип степмаркет" width="44" height="44" />
            </span>
            <span>
              <strong>
                степмаркет<span className="brand-dot">.</span>
              </strong>
              <small>обувь на каждый день</small>
            </span>
          </Link>
          <div className="header-right">
            {user && (
              <Button asChild variant={path === "/orders" ? "secondary" : "ghost"}>
                <Link to="/orders">
                  <Package />
                  заказы
                </Link>
              </Button>
            )}
            {user ? (
              <>
                <div className="user-info">
                  <strong>{user.fullName.toLocaleLowerCase("ru")}</strong>
                  <small>
                    <span className="status-dot" />
                    {roleName(user)}
                  </small>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="выйти"
                  title="выйти"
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
                <span className="guest-label">гость</span>
                <Button asChild>
                  <Link to="/login">
                    <LogIn />
                    войти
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
              aria-label="закрыть уведомление"
              onClick={dismissNotice}
            >
              <X />
            </Button>
          </div>
        )}
        {ready ? (
          children
        ) : (
          <div className="loading-state" role="status">
            загрузка...
          </div>
        )}
      </main>
      <footer className="shop-footer">
        <span>© 2026 степмаркет</span>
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
        if ((location.state.__TSR_index ?? 0) > 0) window.history.back();
        else void navigate({ to: "/" });
      }}
    >
      <ArrowLeft />
      назад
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
  const filename = product.image?.split("/").pop();
  return (
    <img
      className={className}
      src={filename ? `/images/${filename}` : "/picture.png"}
      alt={product.name.toLocaleLowerCase("ru")}
      onError={(event) => {
        const image = event.currentTarget;
        if (!image.src.endsWith("/picture.png")) image.src = "/picture.png";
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
  discount: number;
}) {
  return (
    <div className="price-block">
      {discount > 0 && <span className="price-old">{money(base)}</span>}
      <strong className="price-current">{money(price)}</strong>
      {discount > 0 ? (
        <span className="discount-label">−{discount}% скидка</span>
      ) : (
        <span className="no-discount">без скидки</span>
      )}
    </div>
  );
}
export function RequestError({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="request-error" role="alert">
      <CircleAlert size={20} />
      <p>{errorMessage(error)}</p>
      {retry && (
        <Button variant="outline" onClick={retry}>
          повторить
        </Button>
      )}
    </div>
  );
}
