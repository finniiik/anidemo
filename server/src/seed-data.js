import { readFile } from "node:fs/promises";

export async function seedDatabase(db, { Category, User, Product, Order }) {
  const { variantA } = JSON.parse(
    await readFile(new URL("../mockData.json", import.meta.url), "utf8"),
  );
  await db.sync();
  await db.transaction(async (transaction) => {
    for (const category of variantA.categories)
      await Category.findOrCreate({ where: { id: category.id }, defaults: category, transaction });
    for (const user of variantA.users)
      await User.findOrCreate({
        where: { id: user.id },
        defaults: {
          id: user.id,
          login: user.login,
          fullName: user.full_name,
          role: user.role_code,
        },
        transaction,
      });
    for (const product of variantA.products)
      await Product.findOrCreate({
        where: { id: product.id },
        defaults: {
          id: product.id,
          name: product.name,
          description: product.description,
          price: product.base_price,
          stock: product.variants.reduce((sum, variant) => sum + variant.quantity, 0),
          image: product.image || null,
          manufacturer: product.manufacturer_name,
          composition: product.composition,
          sizes: product.variants.map((variant) => variant.size),
          categoryId: product.category_id,
        },
        transaction,
      });
    for (const source of variantA.orders) {
      for (const item of source.items)
        await Order.findOrCreate({
          where: { id: item.id },
          defaults: {
            id: item.id,
            userId: source.user_id,
            productId: item.product_id,
            quantity: item.quantity,
            totalPrice: item.unit_price * item.quantity,
            status: "new",
            createdAt: new Date(`${source.order_date}T00:00:00.000Z`),
            sourceOrderId: source.id,
            size: item.size,
          },
          transaction,
        });
    }
    for (const table of ["Categories", "Users", "Products", "Orders"]) {
      await db.query(
        `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "${table}"`,
        { transaction },
      );
    }
  });
}
