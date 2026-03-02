const express     = require("express");
const swaggerUi   = require("swagger-ui-express");
const swaggerSpec = require("./src/swagger");

const authRoutes = require("./src/routes/auth.routes");
// const userRoutes     = require("./src/routes/user.routes");
// const categoryRoutes = require("./src/routes/category.routes");
// const productRoutes  = require("./src/routes/product.routes");
// const reviewRoutes   = require("./src/routes/review.routes");
// const cartRoutes     = require("./src/routes/cart.routes");
// const couponRoutes   = require("./src/routes/coupon.routes");
// const orderRoutes    = require("./src/routes/order.routes");
// const paymentRoutes  = require("./src/routes/payment.routes");
// const returnRoutes   = require("./src/routes/return.routes");

function createServer() {
  const app = express();

  app.use(express.json());

  // ── Swagger UI → http://localhost:3000/api-docs ─────
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "TechStore API Docs",
    swaggerOptions: { persistAuthorization: true },
  }));

  // ── Routes ──────────────────────────────────────────
  const api = "/api/v1";

  app.use(`${api}/auth`, authRoutes);
  // app.use(`${api}/users`,      userRoutes);
  // app.use(`${api}/categories`, categoryRoutes);
  // app.use(`${api}/products`,   productRoutes);
  // app.use(`${api}/reviews`,    reviewRoutes);
  // app.use(`${api}/cart`,       cartRoutes);
  // app.use(`${api}/coupons`,    couponRoutes);
  // app.use(`${api}/orders`,     orderRoutes);
  // app.use(`${api}/payments`,   paymentRoutes);
  // app.use(`${api}/returns`,    returnRoutes);

  return app;
}

module.exports = createServer;