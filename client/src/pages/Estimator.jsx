import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useMeta } from "../lib/useMeta";
import { inr, inrShort, groupTreatments } from "../lib/format";

export default function Estimator() {
  const { meta } = useMeta();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [form, setForm] = useState({
    treatmentId: params.get("treatment") || "cataract",
    hospitalId: "",
    roomType: "general",
    age: 45,
    comorbidities: 1,
    insurance: "none",
    coveragePct: 70,
  });
  const [hospitalList, setHospitalList] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [planMsg, setPlanMsg] = useState("");
  const timer = useRef(null);

  useEffect(() => {
    api("/hospitals", { auth: false })
      .then((d) => setHospitalList(d.hospitals))
      .catch(() => {});
  }, []);

  const treatment = useMemo(
    () => meta?.treatments.find((t) => t.id === form.treatmentId),
    [meta, form.treatmentId]
  );

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // re-run the estimate whenever inputs change (debounced)
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const t0 = performance.now();
      setBusy(true);
      setError("");
      try {
        const body = {
          ...form,
          age: Number(form.age),
          comorbidities: Number(form.comorbidities),
          coveragePct: Number(form.coveragePct),
          roomType: treatment?.admits ? form.roomType : "general",
        };
        const r = await api("/estimate", { method: "POST", body, auth: false });
        r._ms = Math.round(performance.now() - t0);
        setResult(r);
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    }, 200);
    return () => clearTimeout(timer.current);
  }, [form, treatment]);

  async function savePlan() {
    if (!result) return;
    setPlanMsg("");
    try {
      const items = [
        ...result.breakdown.map((b) => ({ label: b.label, amount: b.amount, dueDate: "" })),
        ...result.hidden.map((h) => ({ label: h.label, amount: h.amount, dueDate: "" })),
      ];
      await api("/plans", {
        method: "POST",
        body: {
          title: `${result.treatment.name} — care plan`,
          treatmentId: result.treatment.id,
          hospitalId: form.hospitalId || null,
          budget: result.total.mid + result.hiddenTotal,
          items,
          reminders: [
            { label: "Book consultation", date: "" },
            { label: "Complete pre-procedure tests", date: "" },
            { label: "Follow-up review", date: "" },
          ],
        },
      });
      setPlanMsg("Saved to Care Plans ✓");
    } catch (err) {
      setPlanMsg(err.message);
    }
  }

  const grouped = meta ? groupTreatments(meta.treatments) : {};

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">02 · Intelligent cost estimator</div>
          <h1 className="display">What will it actually cost?</h1>
          <p className="page__sub">
            An ML model trained on 6,000 synthetic records estimates the bill — itemised, with a confidence
            range, hidden costs and your real out-of-pocket.
          </p>
        </div>
      </header>

      <div className="split">
        {/* ---------------- form ---------------- */}
        <section className="card form-card">
          <div className="field">
            <label htmlFor="treatment">Treatment / service</label>
            <select id="treatment" value={form.treatmentId} onChange={set("treatmentId")}>
              {Object.entries(grouped).map(([group, list]) => (
                <optgroup label={group} key={group}>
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
            <label htmlFor="hospital">Hospital</label>
            <select id="hospital" value={form.hospitalId} onChange={set("hospitalId")}>
              <option value="">Typical private hospital (city average)</option>
              {hospitalList.map((h) => (
                <option value={h.id} key={h.id}>
                  {h.name} · {h.area} · {h.categoryLabel}
                </option>
              ))}
            </select>
          </div>

          {treatment?.admits && (
            <div className="field">
              <label htmlFor="room">Room category</label>
              <select id="room" value={form.roomType} onChange={set("roomType")}>
                {(meta?.roomTypes || []).map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.label} ({r.multiplier}×)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row">
            <div className="field">
              <label htmlFor="age">Patient age · {form.age} yrs</label>
              <input id="age" type="range" min="1" max="90" value={form.age} onChange={set("age")} />
            </div>
            <div className="field">
              <label htmlFor="comorb">Comorbidities</label>
              <select id="comorb" value={form.comorbidities} onChange={set("comorbidities")}>
                <option value="0">None</option>
                <option value="1">1 condition</option>
                <option value="2">2 conditions</option>
                <option value="3">3+ conditions</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="insurance">Insurance / scheme</label>
            <select id="insurance" value={form.insurance} onChange={set("insurance")}>
              <option value="none">No insurance — pay out of pocket</option>
              <option value="pmjay">Ayushman Bharat PM-JAY</option>
              <option value="private">Private health insurance</option>
            </select>
          </div>

          {form.insurance === "private" && (
            <div className="field">
              <label htmlFor="cov">Coverage · {form.coveragePct}%</label>
              <input id="cov" type="range" min="30" max="100" step="5" value={form.coveragePct} onChange={set("coveragePct")} />
            </div>
          )}

          <div className="model-note">
            <span className="dot" />
            <span>
              Model v{result?.meta?.model?.match(/v[\d.]+/)?.[0] || "1.0"} · inference{" "}
              <b>{result?._ms ?? "—"} ms</b> · {busy ? "recalculating…" : "up to date"}
            </span>
          </div>
        </section>

        {/* ---------------- result ---------------- */}
        <section className="card result-card">
          {error && <div className="alert">{error}</div>}
          {!result && !error && <div className="empty">Calculating your estimate…</div>}

          {result && (
            <>
              <div className="result__head">
                <div>
                  <div className="kicker">
                    {result.hospital ? `${result.hospital.name} · ${result.hospital.area}` : "City average · private hospital"}
                  </div>
                  <h2>{result.treatment.name}</h2>
                </div>
                <span className={`badge badge--${result.range.confidence}`}>
                  {result.range.confidenceLabel} confidence
                </span>
              </div>

              <div className="result__range">
                <div>
                  <span className="kicker">Likely range</span>
                  <b>
                    {inr(result.total.low)} <i>–</i> {inr(result.total.high)}
                  </b>
                </div>
                <div className="result__mid">
                  <span className="kicker">Expected</span>
                  <b>{inr(result.total.mid)}</b>
                </div>
              </div>

              <div className="result__block">
                <div className="kicker">Itemised breakdown</div>
                {result.breakdown.map((b) => (
                  <div className="brow" key={b.key}>
                    <div className="brow__label">
                      <span>{b.label}</span>
                      <b>{inr(b.amount)}</b>
                    </div>
                    <div className="bar">
                      <i style={{ width: `${Math.max(3, (b.amount / result.total.mid) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {result.hidden.length > 0 && (
                <div className="result__block">
                  <div className="kicker">Often forgotten · +{inr(result.hiddenTotal)}</div>
                  {result.hidden.map((h) => (
                    <div className="hrow" key={h.label}>
                      <div>
                        <span>{h.label}</span>
                        <em>{h.note}</em>
                      </div>
                      <b>{inr(h.amount)}</b>
                    </div>
                  ))}
                </div>
              )}

              <div className="oop">
                <div>
                  <span className="kicker">Your out-of-pocket</span>
                  <b>{inr(result.insurance.outOfPocket)}</b>
                </div>
                <div className="oop__side">
                  <span>
                    Insurance covers <b>{inr(result.insurance.covered)}</b>
                  </span>
                  <span>
                    Total incl. extras <b>{inr(result.total.mid + result.hiddenTotal)}</b>
                  </span>
                </div>
              </div>
              <p className="fineprint" style={{ marginTop: 8 }}>
                {result.insurance.note}
              </p>

              <div className="result__actions">
                <button className="btn btn--solid" onClick={() => navigate(`/app/compare?treatment=${result.treatment.id}`)}>
                  Compare hospitals →
                </button>
                <button className="btn" onClick={savePlan}>
                  Save as care plan
                </button>
                {planMsg && <span className="mono" style={{ fontSize: 12, color: "var(--accent)" }}>{planMsg}</span>}
              </div>

              <div className="source">
                <div className="kicker">Data source & transparency</div>
                <div className="source__grid">
                  <span>Dataset</span>
                  <b>{result.meta.dataset}</b>
                  <span>Model</span>
                  <b>{result.meta.model}</b>
                  <span>Fit</span>
                  <b>
                    R² {result.meta.metrics.r2} · MAE {inrShort(result.meta.metrics.mae_inr)} · interval coverage{" "}
                    {result.meta.metrics.interval_coverage_pct}%
                  </b>
                  <span>Calibration</span>
                  <b>{result.meta.source}</b>
                </div>
                <p className="fineprint" style={{ marginTop: 10 }}>
                  {result.disclaimer}
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
