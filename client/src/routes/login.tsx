import { useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "@/components/shop/shop-context";
import { BackButton } from "@/components/shop/shared";
import { errorMessage } from "@/services/api";
import { pageHead } from "@/utils/page-head";

export const Route = createFileRoute("/login")({
  head: () => pageHead("вход", "вход в степмаркет по логину клиента, менеджера или администратора"),
  component: Login,
});
function Login() {
  const [loginInput, setLoginInput] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const { login } = useShop();
  const navigate = useNavigate();
  return (
    <>
      <BackButton />
      <div className="login-layout">
        <div className="login-symbol">
          <LogIn size={29} />
        </div>
        <div className="eyebrow">личный кабинет</div>
        <h1>вход в степмаркет</h1>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (sending.current) return;
            if (!loginInput.trim()) {
              setError("введите логин");
              return;
            }
            sending.current = true;
            setPending(true);
            setError("");
            try {
              await login(loginInput);
              await navigate({ to: "/" });
            } catch (error) {
              setError(errorMessage(error));
            } finally {
              sending.current = false;
              setPending(false);
            }
          }}
        >
          <label htmlFor="login-input">логин</label>
          <input
            id="login-input"
            name="username"
            autoComplete="username"
            placeholder="введите ваш логин"
            value={loginInput}
            disabled={pending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
            onChange={(event) => {
              setLoginInput(event.target.value);
              setError("");
            }}
          />
          {error && (
            <p className="field-error" id="login-error" role="alert">
              {error}
            </p>
          )}
          <Button size="lg" type="submit" disabled={pending}>
            {pending ? "загрузка..." : "войти"}
            <ArrowRight />
          </Button>
        </form>
      </div>
    </>
  );
}
