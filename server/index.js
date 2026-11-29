import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

// The log is saved in each person's browser, so the server only serves the app.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, "..", "dist");

const app = express();

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use(express.static(dist));

// Single page app fallback. Express 5 changed wildcard route syntax,
// so this stays a plain middleware on purpose.
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(dist, "index.html"));
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Workout log listening on ${port}`));
