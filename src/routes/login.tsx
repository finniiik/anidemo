import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "@/components/shop/shop-context";
import { BackButton } from "@/components/shop/shared";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/login")({
  head: () =>
    pageHead("Вход", "Вход в СтепМаркет по логину клиента, менеджера или администратора."),
  component: Login,
});
function Login() {
  const [loginInput, setLoginInput] = useState("");
  const { login } = useShop();
  const navigate = useNavigate();
  return (
    <>
      <BackButton />
      <div className="login-layout">
        <div className="login-symbol">
          <LogIn size={29} />
        </div>
        <div className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</div>
        <h1>Вход в СтепМаркет</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (login(loginInput)) {
              void navigate({ to: "/" });
            }
          }}
        >
          <label htmlFor="login-input">Логин</label>
          <input
            id="login-input"
            name="username"
            autoComplete="username"
            placeholder="Введите ваш логин"
            value={loginInput}
            onChange={(event) => setLoginInput(event.target.value)}
          />
          <Button size="lg" type="submit">
            Войти
            <ArrowRight />
          </Button>
        </form>
      </div>
    </>
  );
}
