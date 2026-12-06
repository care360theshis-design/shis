import app from "./app.js";
import { isDatabaseConfigured } from "./db/pool.js";

const port = Number(process.env.API_PORT || process.env.PORT) || 3001;

app.listen(port, "0.0.0.0", () => {
  console.log(
    `[shis-api] listening on ${port}; database ${isDatabaseConfigured() ? "configured" : "not set yet"}`,
  );
});
