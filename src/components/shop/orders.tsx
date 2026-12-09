import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Package,
  Plus,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "./shop-context";
import { canEdit, canManage, money, totalPrice, type Order } from "@/utils/catalogLogic";
import { BackButton } from "./shared";

export function Orders() {
  const { state, user, removeOrder, removeItem } = useShop();
  const [confirmation, setConfirmation] = useState<{ orderId: number; itemId?: number } | null>(
    null,
  );
  if (!canManage(user)) {
    return (
      <>
        <BackButton />
        <div className="empty-state">
          <Package size={36} />
          <h1>Доступ ограничен</h1>
          <p>Заказы доступны Менеджеру и Администратору.</p>
          <Button asChild>
            <Link to="/">В каталог</Link>
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <BackButton />
      <div className="page-heading">
        <div>
          <div className="eyebrow">{user?.role_name}</div>
          <h1>Управление заказами</h1>
        </div>
        <Button asChild>
          <Link to="/">
            <Plus />
            Новый заказ
          </Link>
        </Button>
      </div>
      <div className="orders-summary">
        <span>{state.orders.length} заказов</span>
        <span>
          Общая сумма{" "}
          <strong>
            {money(state.orders.reduce((sum, order) => sum + totalPrice(order.items), 0))}
          </strong>
        </span>
      </div>
      <div className="order-list">
        {state.orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            onDelete={() => setConfirmation({ orderId: order.id })}
            onDeleteItem={(itemId) => setConfirmation({ orderId: order.id, itemId })}
          />
        ))}
      </div>
      {!state.orders.length && (
        <div className="empty-state">
          <Package size={36} />
          <h2>Заказов пока нет</h2>
          <Button asChild>
            <Link to="/">Выбрать товары</Link>
          </Button>
        </div>
      )}
      {confirmation && (
        <div className="modal-backdrop" onClick={() => setConfirmation(null)}>
          <section
            className="confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-top">
              <TriangleAlert size={26} />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Закрыть"
                onClick={() => setConfirmation(null)}
              >
                <X />
              </Button>
            </div>
            <h2 id="confirm-title">
              {confirmation.itemId ? "Удалить позицию?" : `Удалить заказ №${confirmation.orderId}?`}
            </h2>
            <p>
              Это действие необратимо.{" "}
              {confirmation.itemId ? "Количество товара" : "Все товары заказа"} вернётся в остатки
              каталога.
            </p>
            <div className="dialog-actions">
              <Button variant="outline" onClick={() => setConfirmation(null)}>
                Отмена
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (confirmation.itemId !== undefined) {
                    removeItem(confirmation.orderId, confirmation.itemId);
                  } else {
                    removeOrder(confirmation.orderId);
                  }
                  setConfirmation(null);
                }}
              >
                <Trash2 />
                Удалить
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
function OrderRow({
  order,
  onDelete,
  onDeleteItem,
}: {
  order: Order;
  onDelete: () => void;
  onDeleteItem: (id: number) => void;
}) {
  const { user, changeDate } = useShop();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(order.order_date);
  return (
    <article className="order-card">
      <div className="order-header">
        <div className="order-number">
          <Package size={20} />
          <strong>Заказ №{order.id}</strong>
        </div>
        <div className="order-client">
          <strong>{order.client_full_name}</strong>
          <span>{new Date(`${order.order_date}T12:00:00`).toLocaleDateString("ru-RU")}</span>
        </div>
        <strong className="order-amount">{money(totalPrice(order.items))}</strong>
        <div className="order-actions">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Состав заказа №${order.id}`}
            title="Состав заказа"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </Button>
          {canEdit(user) && (
            <Button
              variant="ghost"
              size="icon"
              title="Изменить дату"
              aria-label={`Изменить дату заказа №${order.id}`}
              onClick={() => {
                setEditing(!editing);
                setDate(order.order_date);
              }}
            >
              <CalendarDays />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="danger-action"
            aria-label={`Удалить заказ №${order.id}`}
            title="Удалить заказ"
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {editing && canEdit(user) && (
        <form
          className="date-edit"
          onSubmit={(event) => {
            event.preventDefault();
            changeDate(order.id, date);
            setEditing(false);
          }}
        >
          <label>
            Дата заказа
            <input
              aria-label="Дата заказа"
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <Button type="submit">Сохранить дату</Button>
          <Button variant="ghost" type="button" onClick={() => setEditing(false)}>
            Отмена
          </Button>
        </form>
      )}
      {expanded && (
        <div className="order-details">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Размер</th>
                  <th>Количество</th>
                  <th>Цена / шт.</th>
                  <th>Сумма</th>
                  {canEdit(user) && <th aria-label="Действия" />}
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.product_name}</strong>
                      <small>{item.manufacturer_name}</small>
                    </td>
                    <td>{item.size}</td>
                    <td>{item.quantity}</td>
                    <td>{money(item.unit_price)}</td>
                    <td>{money(item.quantity * item.unit_price)}</td>
                    {canEdit(user) && (
                      <td>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="danger-action"
                          title="Удалить позицию"
                          aria-label={`Удалить позицию ${item.product_name}`}
                          onClick={() => onDeleteItem(item.id)}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {order.items.length === 0 && <p className="empty-order">В заказе нет позиций</p>}
        </div>
      )}
    </article>
  );
}
