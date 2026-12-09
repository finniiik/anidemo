import { DataTypes } from "sequelize";

export function defineModels(db) {
  const id = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true });
  const requiredString = () => ({
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: true },
  });
  const Category = db.define(
    "Category",
    {
      id: id(),
      name: { ...requiredString(), unique: true },
    },
    { timestamps: false },
  );
  const User = db.define(
    "User",
    {
      id: id(),
      login: { ...requiredString(), unique: true },
      fullName: requiredString(),
      role: { type: DataTypes.ENUM("client", "manager", "admin"), allowNull: false },
    },
    { timestamps: false },
  );
  const Product = db.define(
    "Product",
    {
      id: id(),
      name: requiredString(),
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
      price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, validate: { min: 0 } },
      stock: { type: DataTypes.INTEGER, allowNull: false, validate: { isInt: true, min: 0 } },
      image: { type: DataTypes.STRING, allowNull: true },
      manufacturer: requiredString(),
      composition: { type: DataTypes.TEXT, allowNull: false },
      sizes: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
      categoryId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { timestamps: false },
  );
  const Order = db.define(
    "Order",
    {
      id: id(),
      userId: { type: DataTypes.INTEGER, allowNull: false },
      productId: { type: DataTypes.INTEGER, allowNull: false },
      quantity: { type: DataTypes.INTEGER, allowNull: false, validate: { isInt: true, min: 1 } },
      totalPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, validate: { min: 0 } },
      status: {
        type: DataTypes.ENUM("new", "completed", "cancelled"),
        allowNull: false,
        defaultValue: "new",
      },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      sourceOrderId: { type: DataTypes.INTEGER, allowNull: true },
      size: { type: DataTypes.STRING, allowNull: true },
    },
    {
      updatedAt: false,
      indexes: [{ fields: ["productId", "createdAt", "status"] }, { fields: ["userId"] }],
    },
  );
  Category.hasMany(Product, { foreignKey: "categoryId", as: "products", onDelete: "RESTRICT" });
  Product.belongsTo(Category, { foreignKey: "categoryId", as: "category" });
  User.hasMany(Order, { foreignKey: "userId", as: "orders", onDelete: "RESTRICT" });
  Order.belongsTo(User, { foreignKey: "userId", as: "user" });
  Product.hasMany(Order, { foreignKey: "productId", as: "orders", onDelete: "RESTRICT" });
  Order.belongsTo(Product, { foreignKey: "productId", as: "product" });
  return { Category, User, Product, Order };
}
