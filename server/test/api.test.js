import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createDatabase } from "../src/db.js";
import { defineModels } from "../src/models.js";
import { seedDatabase } from "../src/seed-data.js";
import { createApp } from "../src/app.js";
import { monthAgo, priceWithDiscount } from "../src/rules.js";

if (!process.env.DB_NAME?.endsWith("_test"))
  throw new Error("Тесты требуют отдельную базу с именем, заканчивающимся на _test");
const db = createDatabase();
const models = defineModels(db);
const { Product, Order, User, Category } = models;
const now = new Date("2026-12-09T15:22:00.000Z");
const app = createApp(db, models, () => now);
const asUser = (method, path, id = 1) => request(app)[method](path).set("x-user-id", String(id));

before(async () => {
  await db.authenticate();
  await db.sync({ force: true });
});
beforeEach(async () => {
  await db.query('TRUNCATE "Orders", "Products", "Users", "Categories" RESTART IDENTITY CASCADE');
  await seedDatabase(db, models);
});
after(async () => {
  await db.close();
});

test("seed повторяется без дубликатов и без сброса остатков", async () => {
  await Product.update({ stock: 7 }, { where: { id: 1 } });
  await seedDatabase(db, models);
  assert.equal(await Category.count(), 4);
  assert.equal(await User.count(), 4);
  assert.equal(await Product.count(), 5);
  assert.equal(await Order.count(), 3);
  assert.equal((await Product.findByPk(1)).stock, 7);
});

test("вход существующего пользователя возвращает четыре поля", async () => {
  const res = await request(app).post("/api/auth/login").send({ login: "client1" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    id: 1,
    login: "client1",
    fullName: "Иванов Алексей Сергеевич",
    role: "client",
  });
});
test("неизвестный логин возвращает 404", async () => {
  assert.equal((await request(app).post("/api/auth/login").send({ login: "unknown" })).status, 404);
});
test("категории возвращаются из базы", async () => {
  const res = await request(app).get("/api/categories");
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 4);
});
test("поиск без учёта регистра, категория и сортировка работают совместно", async () => {
  const res = await request(app)
    .get("/api/products")
    .query({ search: "КРОССОВКИ", categoryId: 1, sort: "price_desc" });
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map((p) => p.id),
    [4, 1],
  );
  assert.equal(res.body[0].category.name, "Кроссовки");
});
test("поиск учитывает описание", async () => {
  const res = await request(app).get("/api/products").query({ search: "АМОРТИЗИРУЮЩЕЙ" });
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map((p) => p.id),
    [1],
  );
});
test("товар без неотменённых заказов за последний месяц получает 25%", async () => {
  const res = await request(app).get("/api/products/1");
  assert.equal(res.status, 200);
  assert.equal(res.body.discountPercent, 25);
  assert.equal(res.body.finalPrice, 4200);
});
test("неотменённый заказ за последний месяц исключает скидку", async () => {
  const res = await request(app).get("/api/products/4");
  assert.equal(res.body.discountPercent, 0);
  assert.equal(res.body.finalPrice, 12800);
});
test("отменённый заказ не исключает скидку", async () => {
  await Order.update({ status: "cancelled" }, { where: { productId: 4 } });
  const res = await request(app).get("/api/products/4");
  assert.equal(res.body.discountPercent, 25);
  assert.equal(res.body.finalPrice, 9600);
});
test("последний месяц ограничен точной датой и не включает будущее", async () => {
  await Order.create({
    userId: 1,
    productId: 1,
    quantity: 1,
    totalPrice: 5600,
    createdAt: new Date("2026-11-09T15:21:59Z"),
  });
  await Order.create({
    userId: 1,
    productId: 1,
    quantity: 1,
    totalPrice: 5600,
    createdAt: new Date("2026-12-10T00:00:00Z"),
  });
  assert.equal((await request(app).get("/api/products/1")).body.discountPercent, 25);
  await Order.create({
    userId: 1,
    productId: 1,
    quantity: 1,
    totalPrice: 5600,
    createdAt: new Date("2026-11-09T15:22:00Z"),
  });
  assert.equal((await request(app).get("/api/products/1")).body.discountPercent, 0);
});
test("граница месяца корректна для 31 марта и перехода года", () => {
  assert.equal(
    monthAgo(new Date("2026-03-31T10:00:00Z")).toISOString(),
    "2026-02-28T10:00:00.000Z",
  );
  assert.equal(
    monthAgo(new Date("2026-01-09T10:00:00Z")).toISOString(),
    "2025-12-09T10:00:00.000Z",
  );
});
test("неизвестный товар возвращает 404", async () => {
  assert.equal((await request(app).get("/api/products/999")).status, 404);
});
test("отсутствующий или неизвестный x-user-id возвращает 401", async () => {
  for (const id of [undefined, "999", "abc", "0", "9999999999999999999"]) {
    const req = request(app).get("/api/orders");
    if (id) req.set("x-user-id", id);
    assert.equal((await req).status, 401);
  }
});
test("клиент видит только собственные заказы", async () => {
  const res = await asUser("get", "/api/orders", 1);
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 2);
  assert.ok(res.body.every((order) => order.userId === 1));
  assert.equal(res.body[0].user.login, "client1");
  assert.ok(res.body[0].product.name);
});
test("менеджер и администратор видят все заказы", async () => {
  for (const id of [3, 4]) {
    const res = await asUser("get", "/api/orders", id);
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 3);
  }
});
test("создание заказа списывает остаток и сохраняет цену со скидкой", async () => {
  const res = await asUser("post", "/api/orders").send({ productId: 1, quantity: 2 });
  assert.equal(res.status, 201);
  assert.equal(res.body.totalPrice, 8400);
  assert.equal(res.body.status, "new");
  assert.equal((await Product.findByPk(1)).stock, 10);
  assert.equal((await Order.findByPk(res.body.id)).userId, 1);
});
test("заказ превышающий остаток возвращает 400 без изменений", async () => {
  const res = await asUser("post", "/api/orders").send({ productId: 1, quantity: 13 });
  assert.equal(res.status, 400);
  assert.equal((await Product.findByPk(1)).stock, 12);
  assert.equal(await Order.count(), 3);
});
test("количество должно быть целым числом не меньше 1", async () => {
  for (const quantity of [0, -1, 1.5, "2", null, 2147483648]) {
    assert.equal(
      (await asUser("post", "/api/orders").send({ productId: 1, quantity })).status,
      400,
    );
  }
  assert.equal((await Product.findByPk(1)).stock, 12);
});
test("заказ несуществующего товара возвращает 400", async () => {
  assert.equal(
    (await asUser("post", "/api/orders").send({ productId: 999, quantity: 1 })).status,
    400,
  );
});
test("отмена возвращает остаток, повторная отмена возвращает 400", async () => {
  const created = await asUser("post", "/api/orders").send({ productId: 1, quantity: 2 });
  const path = `/api/orders/${created.body.id}`;
  assert.equal((await asUser("patch", path).send({ status: "cancelled" })).status, 200);
  assert.equal((await Product.findByPk(1)).stock, 12);
  assert.equal((await asUser("patch", path).send({ status: "cancelled" })).status, 400);
  assert.equal((await Product.findByPk(1)).stock, 12);
  assert.equal((await asUser("patch", path).send({ status: "new" })).status, 400);
});
test("клиент не меняет чужой заказ", async () => {
  assert.equal(
    (await asUser("patch", "/api/orders/1001", 2).send({ status: "cancelled" })).status,
    403,
  );
  assert.equal((await Product.findByPk(4)).stock, 9);
});
test("смена статуса на completed не возвращает остаток", async () => {
  const created = await asUser("post", "/api/orders").send({ productId: 1, quantity: 1 });
  assert.equal(
    (await asUser("patch", `/api/orders/${created.body.id}`).send({ status: "completed" })).status,
    200,
  );
  assert.equal((await Product.findByPk(1)).stock, 11);
});
test("некорректный статус возвращает 400", async () => {
  assert.equal((await asUser("patch", "/api/orders/1001").send({ status: "invalid" })).status, 400);
});
test("несуществующий заказ возвращает 404", async () => {
  assert.equal(
    (await asUser("patch", "/api/orders/9999").send({ status: "cancelled" })).status,
    404,
  );
  assert.equal((await asUser("delete", "/api/orders/9999", 4)).status, 404);
});
test("менеджер и клиент не могут удалить заказ: 403", async () => {
  for (const id of [1, 3])
    assert.equal((await asUser("delete", "/api/orders/1001", id)).status, 403);
  assert.equal(await Order.count(), 3);
});
test("администратор удаляет активный заказ с возвратом остатков", async () => {
  const res = await asUser("delete", "/api/orders/1001", 4);
  assert.equal(res.status, 200);
  assert.equal(await Order.findByPk(1001), null);
  assert.equal((await Product.findByPk(4)).stock, 10);
});
test("удаление отменённого заказа не возвращает остаток второй раз", async () => {
  await asUser("patch", "/api/orders/1001", 1).send({ status: "cancelled" });
  assert.equal((await asUser("delete", "/api/orders/1001", 4)).status, 200);
  assert.equal((await Product.findByPk(4)).stock, 10);
});
test("параллельные заказы не допускают отрицательного остатка", async () => {
  const responses = await Promise.all(
    [1, 2].map((id) => asUser("post", "/api/orders", id).send({ productId: 2, quantity: 2 })),
  );
  assert.deepEqual(responses.map((res) => res.status).sort(), [201, 400]);
  assert.equal((await Product.findByPk(2)).stock, 1);
});
test("параллельные отмены возвращают остаток только один раз", async () => {
  const responses = await Promise.all(
    [1, 1].map((id) => asUser("patch", "/api/orders/1001", id).send({ status: "cancelled" })),
  );
  assert.deepEqual(responses.map((res) => res.status).sort(), [200, 400]);
  assert.equal((await Product.findByPk(4)).stock, 10);
});
test("ошибка создания заказа откатывает списание", async () => {
  const rejectOrder = () => {
    throw new Error("test rollback");
  };
  Order.addHook("beforeCreate", "reject-order", rejectOrder);
  try {
    const res = await asUser("post", "/api/orders").send({ productId: 1, quantity: 1 });
    assert.equal(res.status, 500);
    assert.equal((await Product.findByPk(1)).stock, 12);
    assert.equal(await Order.count(), 3);
  } finally {
    Order.removeHook("beforeCreate", "reject-order");
  }
});
test("битый JSON возвращает JSON ошибку 400", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send('{"login":');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "Некорректный JSON");
});
test("неверные параметры каталога возвращают 400", async () => {
  for (const query of [{ categoryId: "abc" }, { sort: "bad" }, { categoryId: "0" }]) {
    assert.equal((await request(app).get("/api/products").query(query)).status, 400);
  }
});
test("модели запрещают отрицательные цены и остатки", async () => {
  const product = await Product.findByPk(1);
  await assert.rejects(product.update({ price: -1 }));
  await product.reload();
  await assert.rejects(product.update({ stock: -1 }));
  await product.reload();
  await assert.rejects(product.update({ stock: 1.5 }));
});
test("денежная цена округляется до копеек", () => {
  assert.deepEqual(priceWithDiscount("99.99", false), { discountPercent: 25, finalPrice: 74.99 });
});
