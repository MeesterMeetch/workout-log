import { useEffect, useMemo, useState } from "react";
import { WEEKS, WEEK_LABEL, KIND_LABEL } from "./routine.js";

function todayKey() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

function prettyDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function repsOf(entry) {
  if (Array.isArray(entry.rep_list) && entry.rep_list.length) return entry.rep_list;
  return Array.from({ length: entry.sets }, () => entry.reps);
}

function repsText(entry) {
  return repsOf(entry).join(" / ");
}

function volume(entry) {
  return repsOf(entry).reduce((a, b) => a + b, 0) * (entry.weight || 1);
}

const STORE_KEY = "workout-log.entries.v1";

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveEntries(list) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function sortEntries(list) {
  return [...list].sort((a, b) =>
    a.log_date === b.log_date ? b.id - a.id : a.log_date < b.log_date ? 1 : -1
  );
}

function isEntry(e) {
  return (
    e &&
    typeof e.exercise_id === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(e.log_date)) &&
    Number.isFinite(Number(e.weight))
  );
}

export default function App() {
  return <Log />;
}

function Log() {
  const [week, setWeek] = useState(() => {
    try {
      const saved = localStorage.getItem("workout-log.week");
      return saved && WEEKS[saved] ? saved : "A";
    } catch {
      return "A";
    }
  });
  const [dayIdx, setDayIdx] = useState(0);
  const [date, setDate] = useState(todayKey());
  const [entries, setEntries] = useState([]);
  const [view, setView] = useState("today");
  const [error, setError] = useState("");

  useEffect(() => {
    setEntries(sortEntries(loadEntries()));
  }, []);

  function commit(next) {
    const sorted = sortEntries(next);
    setEntries(sorted);
    if (!saveEntries(sorted)) {
      setError("Could not save on this device. Check that private browsing is off.");
    } else {
      setError("");
    }
  }

  const day = WEEKS[week][dayIdx];

  const byExercise = useMemo(() => {
    const map = {};
    for (const e of entries) {
      (map[e.exercise_id] ||= []).push(e);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => (a.log_date < b.log_date ? 1 : -1));
    }
    return map;
  }, [entries]);

  async function save(exercise, values) {
    const weight = Number(values.weight);
    const repList = values.repList
      .map(Number)
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 500);
    if (!Number.isFinite(weight) || weight < 0) throw new Error("Weight needs a number.");
    if (repList.length < 1) throw new Error("Log at least one set.");

    const existing = entries.find(
      (e) => e.exercise_id === exercise.id && e.log_date === date
    );
    const entry = {
      id: existing ? existing.id : Date.now(),
      log_date: date,
      week,
      day_id: day.id,
      exercise_id: exercise.id,
      exercise_name: exercise.name,
      weight,
      sets: repList.length,
      reps: Math.max(...repList),
      rep_list: repList,
      note: null,
    };
    commit([entry, ...entries.filter((e) => e !== existing)]);
  }

  function remove(id) {
    commit(entries.filter((e) => e.id !== id));
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workout-log-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function importBackup(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error();
      const incoming = data.filter(isEntry);
      const key = (e) => `${e.exercise_id}|${e.log_date}`;
      const map = new Map(entries.map((e) => [key(e), e]));
      incoming.forEach((e, i) => {
        map.set(key(e), { ...e, id: Number(e.id) || Date.now() + i, weight: Number(e.weight) });
      });
      commit([...map.values()]);
    } catch {
      setError("That file is not a workout log backup.");
    }
  }

  return (
    <div className="shell">
      <header className="top">
        <div>
          <p className="eyebrow">Home gym</p>
          <h1 className="wordmark">Workout Log</h1>
        </div>
      </header>

      <nav className="tabs">
        <button
          className={view === "today" ? "tab on" : "tab"}
          onClick={() => setView("today")}
        >
          Session
        </button>
        <button
          className={view === "history" ? "tab on" : "tab"}
          onClick={() => setView("history")}
        >
          History
        </button>
      </nav>

      {error && <p className="error">{error}</p>}

      {view === "today" ? (
        <>
          <div className="controls">
            <div className="switch">
              {Object.keys(WEEKS).map((w) => (
                <button
                  key={w}
                  className={week === w ? "switch-btn on" : "switch-btn"}
                  onClick={() => {
                    setWeek(w);
                    setDayIdx(0);
                    try {
                      localStorage.setItem("workout-log.week", w);
                    } catch {}
                  }}
                >
                  {WEEK_LABEL[w] || `Week ${w}`}
                </button>
              ))}
            </div>
            <input
              className="date"
              type="date"
              value={date}
              max={todayKey()}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="days">
            {WEEKS[week].map((d, i) => (
              <button
                key={d.id}
                className={i === dayIdx ? `day on ${d.kind}` : `day ${d.kind}`}
                onClick={() => setDayIdx(i)}
              >
                <span className="day-num">Day {i + 1}</span>
                <span className="day-kind">{KIND_LABEL[d.kind]}</span>
              </button>
            ))}
          </div>

          <p className="day-label">{day.label}</p>

          {day.exercises.map((ex) => (
            <ExerciseCard
              key={ex.id}
              exercise={ex}
              date={date}
              history={byExercise[ex.id] || []}
              onSave={(values) => save(ex, values)}
            />
          ))}
        </>
      ) : (
        <History
          entries={entries}
          onDelete={remove}
          onExport={exportBackup}
          onImport={importBackup}
        />
      )}
    </div>
  );
}

function ExerciseCard({ exercise, date, history, onSave }) {
  const bw = !!exercise.bodyweight;
  const load = (e) => (bw ? "bodyweight" : `${e.weight} lb`);
  const todayEntry = history.find((e) => e.log_date === date) || null;
  const previous = history.find((e) => e.log_date < date) || null;

  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState(["12", "12", "12"]);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const source = todayEntry || previous;
    setEditing(false);
    setWeight(bw ? "0" : source ? String(source.weight) : "");
    setReps(source ? repsOf(source).map(String) : ["12", "12", "12"]);
  }, [exercise.id, date, todayEntry?.id, previous?.id]);

  const volumeDelta =
    todayEntry && previous ? volume(todayEntry) - volume(previous) : null;

  function setRep(i, value) {
    setReps((prev) => prev.map((r, idx) => (idx === i ? value : r)));
  }

  async function submit() {
    setBusy(true);
    try {
      await onSave({ weight: bw ? 0 : weight, repList: reps.map((r) => Number(r) || 0) });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  const showForm = !todayEntry || editing;

  return (
    <section className="lift">
      <div className="lift-head">
        <h2>{exercise.name}</h2>
        {exercise.focus && <span className="focus">Focus lift</span>}
      </div>

      <p className="ghost-line">
        {previous
          ? `Last time ${prettyDate(previous.log_date)}: ${load(previous)}, ${repsText(previous)}`
          : "No history yet. This one sets the baseline."}
      </p>

      {showForm ? (
        <div className="entry">
          {!bw && (
          <label className="num">
            <span>Weight</span>
            <input
              type="number"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="lb"
            />
          </label>
          )}

          <div className="sets">
            {reps.map((r, i) => (
              <label className="num" key={i}>
                <span>Set {i + 1}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={r}
                  onChange={(e) => setRep(i, e.target.value)}
                />
              </label>
            ))}
          </div>

          <div className="set-actions">
            <button
              className="ghost small"
              onClick={() => setReps((prev) => [...prev, prev[prev.length - 1] || "12"])}
              disabled={reps.length >= 10}
            >
              Add set
            </button>
            {reps.length > 1 && (
              <button
                className="ghost small"
                onClick={() => setReps((prev) => prev.slice(0, -1))}
              >
                Remove set
              </button>
            )}
          </div>

          <button className="primary" onClick={submit} disabled={busy}>
            {busy ? "Saving" : todayEntry ? "Update" : "Log it"}
          </button>
        </div>
      ) : (
        <div className="logged">
          <p className="logged-line">
            {load(todayEntry)}, {repsText(todayEntry)}
          </p>
          {volumeDelta !== null && volumeDelta !== 0 && (
            <span className={volumeDelta > 0 ? "delta up" : "delta down"}>
              volume {volumeDelta > 0 ? "up" : "down"} {Math.abs(volumeDelta)} {bw ? "reps" : "lb"}
            </span>
          )}
          <button className="ghost" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      )}
    </section>
  );
}

function History({ entries, onDelete, onExport, onImport }) {
  const days = useMemo(() => {
    const map = new Map();
    for (const e of entries) {
      if (!map.has(e.log_date)) map.set(e.log_date, []);
      map.get(e.log_date).push(e);
    }
    return [...map.entries()];
  }, [entries]);

  const backup = (
    <div className="backup">
      <p className="ghost-line">
        Your log is saved on this device only. Export a backup now and then.
      </p>
      <div className="set-actions">
        <button className="ghost small" onClick={onExport} disabled={!entries.length}>
          Export backup
        </button>
        <label className="ghost small import">
          Import backup
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImport(file);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </div>
  );

  if (days.length === 0) {
    return (
      <>
        {backup}
        <p className="empty">Nothing logged yet. Head to the session tab and put a lift in.</p>
      </>
    );
  }

  return (
    <div className="history">
      {backup}
      {days.map(([date, items]) => (
        <section key={date} className="history-day">
          <h3>{prettyDate(date)}</h3>
          {items.map((e) => (
            <div key={e.id} className="history-row">
              <span className="history-name">{e.exercise_name}</span>
              <span className="history-nums">
                {e.weight ? `${e.weight} lb` : "bodyweight"}, {repsText(e)}
              </span>
              <button className="ghost small" onClick={() => onDelete(e.id)}>
                Remove
              </button>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
