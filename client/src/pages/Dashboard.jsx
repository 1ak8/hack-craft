import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { getSocket } from "../lib/socket";
import { useAuth } from "../lib/auth";

const COLUMNS = [
  { id: "open", label: "Backlog" },
  { id: "doing", label: "In progress" },
  { id: "done", label: "Shipped" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [presence, setPresence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState(null);

  const load = useCallback(() => {
    api("/records")
      .then((d) => setRecords(d.records))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();

    const socket = getSocket();
    const onPresence = (list) => setPresence(list);
    const onCreate = (r) => setRecords((p) => (p.some((x) => x.id === r.id) ? p : [r, ...p]));
    const onUpdate = (r) => setRecords((p) => p.map((x) => (x.id === r.id ? r : x)));
    const onDelete = ({ id }) => setRecords((p) => p.filter((x) => x.id !== id));

    socket.on("presence:update", onPresence);
    socket.on("record:created", onCreate);
    socket.on("record:updated", onUpdate);
    socket.on("record:deleted", onDelete);

    return () => {
      socket.off("presence:update", onPresence);
      socket.off("record:created", onCreate);
      socket.off("record:updated", onUpdate);
      socket.off("record:deleted", onDelete);
    };
  }, [load]);

  const grouped = useMemo(() => {
    const g = Object.fromEntries(COLUMNS.map((c) => [c.id, []]));
    for (const r of records) (g[r.status] || g.open).push(r);
    return g;
  }, [records]);

  async function move(id, status) {
    setRecords((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      await api(`/records/${id}`, { method: "PATCH", body: { status } });
    } catch {
      load();
    }
  }

  async function remove(id) {
    setRecords((p) => p.filter((r) => r.id !== id));
    try {
      await api(`/records/${id}`, { method: "DELETE" });
    } catch {
      load();
    }
  }

  const online = Math.max(presence.length, 1);

  return (
    <main className="wrap">
      <div className="appbar">
        <div>
          <div className="kicker">Live board</div>
          <h1>Mission control</h1>
        </div>

        <div className="presence" title="Everyone connected right now">
          <div className="avatar-stack">
            {presence.slice(0, 4).map((p) => (
              <span className="avatar" key={p.id}>
                {String(p.email || "?").slice(0, 1).toUpperCase()}
              </span>
            ))}
          </div>
          <span className="dot" />
          {online} online
        </div>
      </div>

      <div className="board">
        {COLUMNS.map((col) => (
          <section
            key={col.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragId) move(dragId, col.id);
              setDragId(null);
            }}
          >
            <div className="col__head">
              <span>{col.label}</span>
              <span className="col__count">{grouped[col.id].length}</span>
            </div>

            <div className="col__body">
              {loading && <div className="empty">loading…</div>}

              {!loading && grouped[col.id].length === 0 && (
                <div className="empty">drop items here</div>
              )}

              {grouped[col.id].map((r) => (
                <article
                  className="task"
                  key={r.id}
                  draggable
                  onDragStart={() => setDragId(r.id)}
                  onDragEnd={() => setDragId(null)}
                  style={{ opacity: dragId === r.id ? 0.45 : 1 }}
                >
                  <h4>{r.title}</h4>
                  {r.body && <p>{r.body}</p>}
                  <div className="task__meta">
                    <span>{r.ownerName || "anon"}</span>
                    {r.ownerId === user.id && (
                      <button
                        onClick={() => remove(r.id)}
                        style={{
                          background: "none",
                          border: 0,
                          color: "var(--muted)",
                          fontFamily: "var(--font-mono)",
                          fontSize: 10,
                          padding: 0,
                        }}
                        title="Delete"
                      >
                        delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      <button className="btn btn--solid fab" onClick={() => setCreating(true)}>
        + New item
      </button>

      {creating && <CreateModal onClose={() => setCreating(false)} />}
    </main>
  );
}

function CreateModal({ onClose }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/records", { method: "POST", body: { title, body, status: "open" } });
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="modal" onClick={onClose}>
      <form className="card modal__card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="kicker">New item</div>
        <h2 className="display" style={{ fontSize: 32, margin: "8px 0 20px" }}>
          Add to the board
        </h2>

        <div style={{ display: "grid", gap: 14 }}>
          <div className="field">
            <label htmlFor="t">Title</label>
            <input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to happen?" autoFocus required />
          </div>
          <div className="field">
            <label htmlFor="b">Details</label>
            <textarea id="b" rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Optional context…" style={{ resize: "vertical" }} />
          </div>

          {error && <div className="alert">{error}</div>}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn--solid" disabled={busy}>
              {busy ? "Adding…" : "Add item"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
