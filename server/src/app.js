import express from "express";
import cors from "cors";
import { Op, ValidationError, ForeignKeyConstraintError } from "sequelize";
import {
  ApiError,
  positiveInteger,
  parseId,
  monthAgo,
  priceWithDiscount,
  authorizeOrder,
} from "./rules.js";

export function createApp(db, models, clock = () => new Date()) {
  const { Category, User, Product, Order } = models;
  const app = express();
  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json({ limit: "32kb" }));
  const wrap = (handler) => async (req, res, next) => {
    try {
      await handler(req, res);
    } catch (error) {
      next(error);
    }
  };
  const recentWhere = (now) => ({
    status: { [Op.ne]: "cancelled" },
    createdAt: { [Op.gte]: monthAgo(now), [Op.lte]: now },
  });
  const orderInclude = [
    { model: Product, as: "product" },
    { model: User, as: "user", attributes: ["id", "login", "fullName", "role"] },
  ];
  const enrich = async (products, transaction) => {
    if (!products.length) return [];
    const recent = await Order.findAll({
      attributes: ["productId"],
      where: { ...recentWhere(clock()), productId: { [Op.in]: products.map((p) => p.id) } },
      group: ["productId"],
      transaction,
    });
    const ids = new Set(recent.map((o) => o.productId));
    return products.map((p) => ({
      ...p.toJSON(),
      price: Number(p.price),
      ...priceWithDiscount(p.price, ids.has(p.id)),
    }));
  };
  const serializeOrder = (order) => ({ ...order.toJSON(), totalPrice: Number(order.totalPrice) });
  app.post(
    "/api/auth/login",
    wrap(async (req, res) => {
      const login = req.body?.login;
      if (typeof login !== "string" || !login.trim() || login.length > 255)
        throw new ApiError(400, "Укажите логин");
      const user = await User.findOne({
        where: { login: login.trim() },
        attributes: ["id", "login", "fullName", "role"],
      });
      if (!user) throw new ApiError(404, "Пользователь не найден");
      res.json(user);
    }),
  );
  app.get(
    "/api/categories",
    wrap(async (req, res) => res.json(await Category.findAll({ order: [["id", "ASC"]] }))),
  );
  app.get(
    "/api/products",
    wrap(async (req, res) => {
      const { search, categoryId, sort } = req.query;
      const where = {};
      if (search !== undefined) {
        if (typeof search !== "string" || search.length > 255)
          throw new ApiError(400, "Некорректный поиск");
        const pattern = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
        where[Op.or] = [
          { name: { [Op.iLike]: pattern } },
          { description: { [Op.iLike]: pattern } },
        ];
      }
      if (categoryId !== undefined) where.categoryId = parseId(categoryId, "categoryId");
      if (sort !== undefined && !["price_asc", "price_desc"].includes(sort))
        throw new ApiError(400, "Некорректная сортировка");
      const order = sort
        ? [
            ["price", sort === "price_asc" ? "ASC" : "DESC"],
            ["id", "ASC"],
          ]
        : [["id", "ASC"]];
      res.json(
        await enrich(
          await Product.findAll({ where, order, include: [{ model: Category, as: "category" }] }),
        ),
      );
    }),
  );
  app.get(
    "/api/products/:id",
    wrap(async (req, res) => {
      const product = await Product.findByPk(parseId(req.params.id), {
        include: [{ model: Category, as: "category" }],
      });
      if (!product) throw new ApiError(404, "Товар не найден");
      res.json((await enrich([product]))[0]);
    }),
  );
  app.use("/api/orders", async (req, res, next) => {
    try {
      const header = req.get("x-user-id");
      if (
        !header ||
        !/^[1-9]\d*$/.test(header) ||
        !Number.isSafeInteger(Number(header)) ||
        Number(header) > 2147483647
      )
        throw new ApiError(401, "Требуется x-user-id");
      const user = await User.findByPk(Number(header));
      if (!user) throw new ApiError(401, "Пользователь не найден");
      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  });
  app.get(
    "/api/orders",
    wrap(async (req, res) => {
      const where = req.user.role === "client" ? { userId: req.user.id } : {};
      const orders = await Order.findAll({
        where,
        include: orderInclude,
        order: [
          ["createdAt", "DESC"],
          ["id", "DESC"],
        ],
      });
      res.json(orders.map(serializeOrder));
    }),
  );
  app.post(
    "/api/orders",
    wrap(async (req, res) => {
      const productId = positiveInteger(req.body?.productId, "productId");
      const quantity = positiveInteger(req.body?.quantity, "quantity");
      const order = await db.transaction(async (transaction) => {
        const product = await Product.findByPk(productId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!product) throw new ApiError(400, "Товар не найден");
        if (product.stock < quantity) throw new ApiError(400, "Недостаточно товара на складе");
        const now = clock();
        const hasRecent = await Order.count({
          where: { productId, ...recentWhere(now) },
          transaction,
        });
        const { finalPrice } = priceWithDiscount(product.price, hasRecent > 0);
        product.stock -= quantity;
        await product.save({ transaction });
        return Order.create(
          {
            userId: req.user.id,
            productId,
            quantity,
            totalPrice: Math.round(finalPrice * quantity * 100) / 100,
            status: "new",
            createdAt: now,
          },
          { transaction },
        );
      });
      res.status(201).json(serializeOrder(order));
    }),
  );
  app.patch(
    "/api/orders/:id",
    wrap(async (req, res) => {
      const id = parseId(req.params.id);
      const status = req.body?.status;
      if (!["new", "completed", "cancelled"].includes(status))
        throw new ApiError(400, "Некорректный статус");
      const order = await db.transaction(async (transaction) => {
        const order = await Order.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!order) throw new ApiError(404, "Заказ не найден");
        authorizeOrder(req.user, order);
        if (order.status === "cancelled") throw new ApiError(400, "Заказ уже отменён");
        if (status === "cancelled") {
          const product = await Product.findByPk(order.productId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          if (!product) throw new ApiError(404, "Товар не найден");
          product.stock += order.quantity;
          await product.save({ transaction });
        }
        order.status = status;
        await order.save({ transaction });
        return order;
      });
      res.json(serializeOrder(order));
    }),
  );
  app.delete(
    "/api/orders/:id",
    wrap(async (req, res) => {
      if (req.user.role !== "admin")
        throw new ApiError(403, "Удаление доступно только администратору");
      const id = parseId(req.params.id);
      await db.transaction(async (transaction) => {
        const order = await Order.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!order) throw new ApiError(404, "Заказ не найден");
        if (order.status !== "cancelled") {
          const product = await Product.findByPk(order.productId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          if (!product) throw new ApiError(404, "Товар не найден");
          product.stock += order.quantity;
          await product.save({ transaction });
        }
        await order.destroy({ transaction });
      });
      res.json({ id, deleted: true });
    }),
  );
  app.use((req, res) => res.status(404).json({ error: "Маршрут не найден" }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status =
      error instanceof ApiError
        ? error.status
        : error instanceof ValidationError ||
            error instanceof ForeignKeyConstraintError ||
            error.type === "entity.parse.failed"
          ? 400
          : error.type === "entity.too.large"
            ? 413
            : 500;
    if (status === 500) console.error(error);
    res
      .status(status)
      .json({
        error:
          status === 500
            ? "Внутренняя ошибка сервера"
            : error.type === "entity.parse.failed"
              ? "Некорректный JSON"
              : error.message,
      });
  });
  return app;
}
