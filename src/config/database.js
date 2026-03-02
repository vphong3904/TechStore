const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || "localhost",
  port:     process.env.DB_PORT     || 3306,
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME     || "techstore",
  waitForConnections: true,
  connectionLimit:    10,
  timezone: "+07:00",
});

// test kết nối khi khởi động
pool.getConnection()
  .then((conn) => {
    console.log("[DB] MySQL connected");
    conn.release();
  })
  .catch((err) => {
    console.error("[DB] Kết nối MySQL thất bại:", err.message);
    process.exit(1);
  });

module.exports = pool;