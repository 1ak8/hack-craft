import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useMeta } from "../lib/useMeta";
import { inr, groupTreatments } from "../lib/format";
import { getSocket } from "../lib/socket";

export default function Plans() {
  const { meta } = useMeta();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [tick, setTick] = useState(null);

  const load = useCallback(() => {
    api("/plans")
      .then((d) => setPlans(d.plans))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    const onPlan = (e) => {
      setTick(e.type === "created" ? "A new plan was created in another tab" : e.type === "updated" ? "Plan updated just now" : "A plan was removed");
      load();
    };
    socket.on("plan:changed", onPlan);
    return () => socket.off("plan:changed", onPlan);
  }, [load]);

  useEffect(() => {
    if (!tick) return;
    const t = setTimeout(() => setTick(null), 2500);
    return () => clearTimeout(t);
  }, [tick]);

  async function toggleItem(plan, itemId) {
    const items = plan.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i));
    setPlans((p) => p.map((x) => (x.id === plan.id ? { ...x, items } : x)));
    try {
      await api(`/plans/${plan.id}`, { method: "PATCH", body: { items } });
    } catch {
      load();
    }
  }

  async function updateBudget(plan, budget) {
    setPlans((p) => p.map((x) => (x.id === plan.id ? { ...x, budget } : x)));
    await api(`/plans/${plan.id}`, { method: "PATCH", body: { budget } }).catch(load);
  }

  async function addReminder(plan, label) {
    const reminders = [...plan.reminders, { id: crypto.randomUUID(), label, date: "" }];
    setPlans((p) => p.map((x) => (x.id === plan.id ? { ...x, reminders } : x)));
    await api(`/plans/${plan.id}`, { method: "PATCH", body: { reminders } }).catch(load);
  }

  async function remove(plan) {
    setPlans((p) => p.filter((x) => x.id !== plan.id));
    await api(`/plans/${plan.id}`, { method: "DELETE" }).catch(load);
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">05 · Personalized healthcare planning</div>
          <h1 className="display">Your care plan.</h1>
          <p className="page__sub">
            Turn an estimate into a budget, a checklist and reminders. Plans sync live across every tab you have open.
          </p>
        </div>
        <button className="btn btn--solid" onClick={() => setCreating(true)}>
          + New care plan
        </button>
      </header>

      {tick && <div className="toast mono">{tick}</div>}

      {loading && <div className="empty">loading your plans…</div>}

      {!loading && plans.length === 0 && (
        <div className="card empty-card">
          <div className="kicker">Nothing here yet</div>
          <p>
            Create a plan from scratch, or open the <b>Cost Estimator</b> and press <b>“Save as care plan”</b> — items and budget fill in automatically.
          </p>
          <button className="btn btn--solid" onClick={() => setCreating(true)}>
            + New care plan
          </button>
        </div>
      )}

      <div className="plans">
        {plans.map((plan) => {
          const planned = plan.items.reduce((a, i) => a + (Number(i.amount) || 0), 0);
          const doneAmt = plan.items.filter((i) => i.done).reduce((a, i) => a + (Number(i.amount) || 0), 0);
          const budget = Number(plan.budget) || 0;
          const over = budget > 0 && planned > budget;
          const pctDone = planned ? Math.round((doneAmt / planned) * 100) : 0;

          return (
            <article className="card plan" key={plan.id}>
              <div className="plan__head">
                <div>
                  <div className="kicker">{plan.treatmentId ? meta?.treatments.find((t) => t.id === plan.treatmentId)?.group || "Care plan" : "Care plan"}</div>
                  <h3>{plan.title}</h3>
                  {plan.hospitalName && <span className="fineprint">{plan.hospitalName}</span>}
                </div>
                <button className="btn btn--ghost" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => remove(plan)}>
                  Delete
                </button>
              </div>

              <div className="plan__budget">
                <div>
                  <span className="kicker">Planned</span>
                  <b>{inr(planned)}</b>
                </div>
                <div>
                  <span className="kicker">Budget</span>
                  <input
                    type="number"
                    className="budget-input"
                    defaultValue={budget}
                    onBlur={(e) => updateBudget(plan, Number(e.target.value) || 0)}
                    aria-label="Budget"
                  />
                </div>
                <div>
                  <span className="kicker">Already paid / done</span>
                  <b>{inr(doneAmt)}</b>
                </div>
              </div>

              {over && <div className="flagline">⚠ Planned costs exceed your budget by {inr(planned - budget)}</div>}

              <div className="bar bar--lg" style={{ margin: "12px 0 16px" }}>
                <i style={{ width: `${budget ? Math.min(100, (doneAmt / budget) * 100) : pctDone}%` }} />
              </div>

              <div className="plan__cols">
                <div>
                  <div className="kicker">Checklist ({plan.items.filter((i) => i.done).length}/{plan.items.length})</div>
                  <ul className="checklist">
                    {plan.items.map((i) => (
                      <li key={i.id} className={i.done ? "is-done" : ""}>
                        <label>
                          <input type="checkbox" checked={i.done} onChange={() => toggleItem(plan, i.id)} />
                          <span>{i.label}</span>
                          <b>{inr(i.amount)}</b>
                        </label>
                      </li>
                    ))}
                    {plan.items.length === 0 && <li className="fineprint">No items yet.</li>}
                  </ul>
                </div>

                <div>
                  <div className="kicker">Reminders</div>
                  <ul className="reminders">
                    {plan.reminders.map((r) => (
                      <li key={r.id}>
                        <span className="dot" />
                        {r.label}
                        {r.date && <em className="mono"> · {r.date}</em>}
                      </li>
                    ))}
                    {plan.reminders.length === 0 && <li className="fineprint">No reminders yet.</li>}
                  </ul>
                  <ReminderInput onAdd={(label) => addReminder(plan, label)} />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {creating && (
        <CreatePlanModal
          meta={meta}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function ReminderInput({ onAdd }) {
  const [v, setV] = useState("");
  return (
    <form
      className="reminder-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        onAdd(v.trim());
        setV("");
      }}
    >
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Add reminder…" />
      <button className="btn" style={{ padding: "7px 12px", fontSize: 12 }}>
        Add
      </button>
    </form>
  );
}

function CreatePlanModal({ meta, onClose, onCreated }) {
  const [form, setForm] = useState({ title: "", treatmentId: "", hospitalId: "", budget: "", items: [], reminders: [] });
  const [hospitals, setHospitals] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [genMsg, setGenMsg] = useState("");
  const firstInput = useRef(null);

  useEffect(() => {
    api("/hospitals", { auth: false })
      .then((d) => setHospitals(d.hospitals))
      .catch(() => {});
    firstInput.current?.focus();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function generate() {
    if (!form.treatmentId) {
      setGenMsg("Pick a treatment first.");
      return;
    }
    setGenMsg("Generating from the ML estimate…");
    try {
      const r = await api("/estimate", {
        method: "POST",
        body: { treatmentId: form.treatmentId, hospitalId: form.hospitalId || null, roomType: "general", age: 40, comorbidities: 0, insurance: "none" },
        auth: false,
      });
      const items = [
        ...r.breakdown.map((b) => ({ label: b.label, amount: b.amount })),
        ...r.hidden.map((h) => ({ label: `Extra: ${h.label}`, amount: h.amount })),
      ];
      setForm((f) => ({
        ...f,
        budget: String(r.total.mid + r.hiddenTotal),
        title: f.title || `${r.treatment.name} — care plan`,
        items,
      }));
      setGenMsg(`Estimated ${inr(r.total.mid)} + ${inr(r.hiddenTotal)} extras · ${items.length} items added.`);
    } catch (err) {
      setGenMsg(err.message);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const hospitalName = hospitals.find((h) => h.id === form.hospitalId)?.name || "";
      await api("/plans", {
        method: "POST",
        body: {
          title: form.title,
          treatmentId: form.treatmentId || null,
          hospitalId: form.hospitalId || null,
          hospitalName,
          budget: Number(form.budget) || 0,
          items: form.items,
          reminders: form.reminders,
        },
      });
      onCreated();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const grouped = meta ? groupTreatments(meta.treatments) : {};
  const planned = form.items.reduce((a, i) => a + (Number(i.amount) || 0), 0);

  return (
    <div className="modal" onClick={onClose}>
      <form className="card modal__card modal__card--wide" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="kicker">New care plan</div>
        <h2 className="display" style={{ fontSize: 32, margin: "8px 0 18px" }}>
          Plan the journey
        </h2>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-title">Plan title</label>
            <input id="p-title" ref={firstInput} value={form.title} onChange={set("title")} placeholder="e.g. Cataract surgery — father" required />
          </div>
          <div className="field">
            <label htmlFor="p-treat">Treatment</label>
            <select id="p-treat" value={form.treatmentId} onChange={set("treatmentId")}>
              <option value="">Not linked</option>
              {Object.entries(grouped).map(([g, list]) => (
                <optgroup label={g} key={g}>
                  {list.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-hosp">Hospital</label>
            <select id="p-hosp" value={form.hospitalId} onChange={set("hospitalId")}>
              <option value="">Not decided</option>
              {hospitals.map((h) => (
                <option value={h.id} key={h.id}>
                  {h.name} · {h.area}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-budget">Budget (₹)</label>
            <input id="p-budget" type="number" min="0" value={form.budget} onChange={set("budget")} placeholder="0" />
          </div>
        </div>

        <div className="gen-row">
          <button type="button" className="btn" onClick={generate}>
            ✦ Generate items from ML estimate
          </button>
          <span className="fineprint">{genMsg || "Auto-fills checklist and budget for the selected treatment."}</span>
        </div>

        {form.items.length > 0 && (
          <div className="gen-items">
            {form.items.map((i, idx) => (
              <div className="gen-item" key={idx}>
                <span>{i.label}</span>
                <b>{inr(i.amount)}</b>
                <button
                  type="button"
                  className="x"
                  onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== idx) }))}
                  aria-label="Remove item"
                >
                  ✕
                </button>
              </div>
            ))}
            <div className="gen-total">
              <span>Planned total</span>
              <b>{inr(planned)}</b>
            </div>
          </div>
        )}

        {error && <div className="alert">{error}</div>}

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--solid" disabled={busy}>
            {busy ? "Creating…" : "Create plan"}
          </button>
        </div>
      </form>
    </div>
  );
}
