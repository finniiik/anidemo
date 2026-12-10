import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Package, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import {
  canEdit,
  canManage,
  money,
  statusName,
  type Order,
  type OrderStatus,
} from "@/utils/catalogLogic";
import { api } from "@/services/api";
import { ordersOptions, refreshShop } from "@/services/queries";
import { BackButton, RequestError } from "./shared";

export function Orders() {
  const { user } = useShop();
  const orders = useQuery(ordersOptions(user));
  return (
    <>
      <BackButton />
      {!user ? (
        <div className="empty-state">
          <Package size={36} />
          <h1>войдите для просмотра заказов</h1>
          <Button asChild>
            <Link to="/login">войти</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="page-heading">
            <h1>{canManage(user) ? "управление заказами" : "мои заказы"}</h1>
          </div>
          {orders.isFetching && <p role="status">загрузка...</p>}
          {orders.isError && (
            <RequestError error={orders.error} retry={() => void orders.refetch()} />
          )}
          {orders.data && (
            <>
              <div className="orders-summary">
                <span>{orders.data.length} заказов</span>
                <span>
                  общая сумма{" "}
                  <strong>
                    {money(
                      orders.data.reduce(
                        (sum, order) => sum + (order.status === "cancelled" ? 0 : order.totalPrice),
                        0,
                      ),
                    )}
                  </strong>
                </span>
              </div>
              <div className="order-list">
                {orders.data.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </div>
              {!orders.data.length && (
                <div className="empty-state">
                  <Package size={36} />
                  <h2>заказов пока нет</h2>
                  <Button asChild>
                    <Link to="/">выбрать товары</Link>
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
function OrderRow({ order }: { order: Order }) {
  const { user } = useShop();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const sending = useRef(false);
  const mutation = useMutation<unknown, Error, OrderStatus | "delete">({
    mutationFn: async (action) => {
      if (!user) throw new Error("войдите повторно");
      return action === "delete"
        ? api.deleteOrder(user, order.id)
        : api.changeStatus(user, order.id, action);
    },
    onSuccess: async (_, action) => {
      if (action === "delete")
        queryClient.setQueryData<Order[]>(["orders", user?.id], (orders) =>
          orders?.filter((item) => item.id !== order.id),
        );
      setConfirming(false);
      await refreshShop(queryClient);
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  function act(action: OrderStatus | "delete") {
    if (sending.current) return;
    sending.current = true;
    mutation.mutate(action);
  }
  return (
    <article className="order-card">
      <div className="order-header">
        <div className="order-number">
          <Package size={20} />
          <strong>заказ №{order.id}</strong>
        </div>
        <div className="order-client">
          <strong>
            {order.user?.fullName.toLocaleLowerCase("ru") ?? `клиент №${order.userId}`}
          </strong>
          <span>{new Date(order.createdAt).toLocaleString("ru-RU")}</span>
        </div>
        <strong className="order-amount">{money(order.totalPrice)}</strong>
        <span className={`order-status status-${order.status}`}>{statusName(order.status)}</span>
      </div>
      <div className="order-product">
        <Link to="/product/$productId" params={{ productId: String(order.productId) }}>
          {order.product?.name.toLocaleLowerCase("ru") ?? `товар №${order.productId}`}
        </Link>
        <span>{order.quantity} шт.</span>
      </div>
      <div className="order-actions order-actions-bar">
        {order.status !== "cancelled" && (
          <Button variant="outline" disabled={mutation.isPending} onClick={() => act("cancelled")}>
            <X />
            отменить
          </Button>
        )}
        {canManage(user) && order.status === "new" && (
          <Button variant="outline" disabled={mutation.isPending} onClick={() => act("completed")}>
            <Check />
            завершить
          </Button>
        )}
        {canEdit(user) && (
          <Button
            variant="ghost"
            size="icon"
            className="danger-action"
            disabled={mutation.isPending}
            aria-label={`удалить заказ №${order.id}`}
            title="удалить заказ"
            onClick={() => setConfirming(true)}
          >
            <Trash2 />
          </Button>
        )}
        {mutation.isPending && <span role="status">загрузка...</span>}
      </div>
      {mutation.isError && <RequestError error={mutation.error} />}
      {confirming && (
        <div className="modal-backdrop">
          <section
            className="confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-${order.id}`}
          >
            <h2 id={`delete-${order.id}`}>удалить заказ №{order.id}?</h2>
            <div className="dialog-actions">
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setConfirming(false)}
              >
                отмена
              </Button>
              <Button
                variant="destructive"
                disabled={mutation.isPending}
                onClick={() => act("delete")}
              >
                <Trash2 />
                удалить
              </Button>
            </div>
          </section>
        </div>
      )}
    </article>
  );
}
