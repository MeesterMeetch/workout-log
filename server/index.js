import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import { pool, migrate, seedUsers } from "./db.js";
import { issueSession, clearSession, requireUser } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, "..", "dist");

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/login", async (req, res) => {
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Enter a username and password." });
  }

  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "That username and password do not match." });
  }

  issueSession(res, user);
  res.json({ username: user.username, displayName: user.display_name });
});

app.post("/api/logout", (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

app.get("/api/me", requireUser, (req, res) => {
  res.json({ username: req.user.username, displayName: req.user.displayName });
});

app.get("/api/entries", requireUser, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, to_char(log_date, 'YYYY-MM-DD') AS log_date, week, day_id,
            exercise_id, exercise_name, weight::float AS weight, sets, reps, rep_list, note
       FROM entries
      WHERE user_id = $1
      ORDER BY log_date DESC, id DESC
      LIMIT 2000`,
    [req.user.id]
  );
  res.json(rows);
});

const RETURNING = `id, to_char(log_date, 'YYYY-MM-DD') AS log_date, week, day_id,
               exercise_id, exercise_name, weight::float AS weight, sets, reps, rep_list, note`;

function parseEntry(b) {
  const logDate = String(b.logDate ?? b.log_date ?? "").slice(0, 10);
  const weight = Number(b.weight);
  const rawReps = b.repList ?? b.rep_list;
  const repList = Array.isArray(rawReps)
    ? rawReps.map(Number).filter((n) => Number.isFinite(n) && n >= 0 && n <= 500)
    : [];
  const exerciseId = b.exerciseId ?? b.exercise_id;
  const exerciseName = b.exerciseName ?? b.exercise_name;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate)) return { error: "Pick a valid date." };
  if (!exerciseId || !exerciseName) return { error: "Missing exercise." };
  if (!Number.isFinite(weight) || weight < 0) return { error: "Weight needs a number." };
  if (repList.length < 1 || repList.length > 10) return { error: "Log between one and ten sets." };

  return {
    values: [
      logDate,
      String(b.week || "A"),
      String(b.dayId ?? b.day_id ?? ""),
      String(exerciseId),
      String(exerciseName),
      weight,
      repList.length,
      Math.max(...repList),
      repList,
      b.note ? String(b.note).slice(0, 280) : null,
    ],
  };
}

function upsert(client, userId, values) {
  return client.query(
    `INSERT INTO entries (user_id, log_date, week, day_id, exercise_id, exercise_name, weight, sets, reps, rep_list, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (user_id, exercise_id, log_date)
     DO UPDATE SET weight = EXCLUDED.weight,
                   sets = EXCLUDED.sets,
                   reps = EXCLUDED.reps,
                   rep_list = EXCLUDED.rep_list,
                   week = EXCLUDED.week,
                   day_id = EXCLUDED.day_id,
                   note = EXCLUDED.note
     RETURNING ${RETURNING}`,
    [userId, ...values]
  );
}

app.post("/api/entries", requireUser, async (req, res) => {
  const parsed = parseEntry(req.body || {});
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { rows } = await upsert(pool, req.user.id, parsed.values);
  res.json(rows[0]);
});

// Used to upload entries saved on a phone and to import a backup file.
app.post("/api/entries/bulk", requireUser, async (req, res) => {
  const list = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 5000) : null;
  if (!list) return res.status(400).json({ error: "Send a list of entries." });

  const client = await pool.connect();
  let saved = 0;
  let skipped = 0;
  try {
    await client.query("BEGIN");
    for (const item of list) {
      const parsed = parseEntry(item || {});
      if (parsed.error) {
        skipped += 1;
        continue;
      }
      await upsert(client, req.user.id, parsed.values);
      saved += 1;
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  res.json({ saved, skipped });
});

app.delete("/api/entries/:id", requireUser, async (req, res) => {
  await pool.query("DELETE FROM entries WHERE id = $1 AND user_id = $2", [
    Number(req.params.id),
    req.user.id,
  ]);
  res.json({ ok: true });
});

app.use(express.static(dist));

// Single page app fallback. Express 5 changed wildcard route syntax,
// so this stays a plain middleware on purpose.
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(dist, "index.html"));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something broke on the server." });
});

const port = process.env.PORT || 3000;

migrate()
  .then(seedUsers)
  .then(() => {
    app.listen(port, () => console.log(`Workout log listening on ${port}`));
  })
  .catch((err) => {
    console.error("Startup failed:", err);
    process.exit(1);
  });
