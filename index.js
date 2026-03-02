require("dotenv").config();
const createServer = require("./server");

const app  = createServer();
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`TechStore API running at http://localhost:${PORT}/api/v1`);
});