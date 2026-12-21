import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { inr } from "../lib/format";
import { getSocket } from "../lib/socket";

export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [flash, setFlash] = useState("");

  const load = useCallback(() => {
    api("/admin/overview")
      .then((d) => setData(d))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    const onHospital = () => load();
    socket.on("hospital:updated", onHospital);
    return () => socket.off("hospital:updated", onHospital);
  }, [load]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 2400);
    return () => clearTimeout(t);
  }, [flash]);

  async function applyPrice(h) {
    const priceIndex = Number(drafts[h.id] ?? h.priceIndex);
    try {
      const r = await api(`/admin/hospitals/${h.id}`, { method: "PATCH", body: { priceIndex } });
      setFlash(
        r.hospital.flagged
          ? `⚠ ${h.name} flagged: ${r.hospital.flagReason}`
          : `${h.name} price index updated to ${r.hospital.priceIndex.toFixed(2)}×`
      );
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function clearFlag(h) {
    await api(`/admin/hospitals/${h.id}/clear-flag`, { method: "POST" }).catch(() => {});
    setFlash(`Flag cleared for ${h.name}`);
    load();
  }

  async function toggleEmergency(h) {
    await api(`/admin/hospitals/${h.id}`, { method: "PATCH", body: { emergency: !h.emergency } }).catch(() => {});
    load();
  }

  if (error) {
    return (
      <div className="page">
        <div className="alert">{error}</div>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="page">
        <div className="empty">loading admin console…</div>
      </div>
    );
  }

  const { stats, model, hospitals, topTreatments } = data;
  const maxCount = Math.max(1, ...topTreatments.map((t) => t.count));

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">06 · Hospital administrator</div>
          <h1 className="display">Admin console.</h1>
          <p className="page__sub">
            Monitor usage, audit the ML model, and keep hospital pricing honest. Price changes broadcast live
            to every open patient session.
          </p>
        </div>
      </header>

      {flash && <div className="toast mono">{flash}</div>}

      <div className="stat-grid">
        {[
          ["Registered users", stats.users],
          ["Estimates generated", stats.estimates],
          ["Avg. estimate", inr(stats.avgEstimate)],
          ["Care plans", stats.plans],
          ["Hospitals listed", stats.hospitals],
          ["Flagged for pricing", stats.flagged],
        ].map(([label, value]) => (
          <div className="card stat" key={label}>
            <span className="kicker">{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>

      <div className="admin-grid">
        {/* ---------- model card ---------- */}
        <section className="card panel">
          <div className="panel__head">
            <div>
              <div className="kicker">Model card</div>
              <h3>{model.algorithm}</h3>
            </div>
            <span className="badge badge--high">v{model.version}</span>
          </div>

          <div className="metric-grid">
            <div>
              <span className="kicker">R² (held-out)</span>
              <b>{model.metrics.r2}</b>
            </div>
            <div>
              <span className="kicker">MAE</span>
              <b>{inr(model.metrics.mae_inr)}</b>
            </div>
            <div>
              <span className="kicker">MAPE</span>
              <b>{model.metrics.mape_pct}%</b>
            </div>
            <div>
              <span className="kicker">Interval coverage</span>
              <b>{model.metrics.interval_coverage_pct}%</b>
            </div>
          </div>

          <dl className="kv">
            <dt>Dataset</dt>
            <dd>
              {model.dataset.name} · {model.dataset.records.toLocaleString("en-IN")} synthetic records ({model.dataset.train} train / {model.dataset.test} test)
            </dd>
            <dt>Features</dt>
            <dd>{model.features.join(", ")} + one-hot treatment, city tier & hospital category</dd>
            <dt>Calibration</dt>
            <dd>{model.dataset.calibration}</dd>
            <dt>Range</dt>
            <dd>
              Empirical 10th–90th percentile of test residual ratios (median width {model.metrics.median_range_width_pct}%)
            </dd>
          </dl>
        </section>

        {/* ---------- usage analytics ---------- */}
        <section className="card panel">
          <div className="panel__head">
            <div>
              <div className="kicker">Usage analytics</div>
              <h3>Most estimated treatments</h3>
            </div>
          </div>

          {topTreatments.length === 0 && <div className="empty">No estimates yet — run one from the estimator.</div>}

          <div className="hbar">
            {topTreatments.map((t) => (
              <div className="hbar__row" key={t.name}>
                <span className="hbar__label">{t.name}</span>
                <div className="bar">
                  <i style={{ width: `${(t.count / maxCount) * 100}%` }} />
                </div>
                <span className="hbar__val mono">
                  {t.count}× · avg {inr(t.avg)}
                </span>
              </div>
            ))}
          </div>

          <p className="fineprint" style={{ marginTop: 16 }}>
            Only treatment names and amounts are stored — no patient identifiers.
          </p>
        </section>
      </div>

      {/* ---------- pricing audit ---------- */}
      <section className="card panel" style={{ marginTop: 16 }}>
        <div className="panel__head">
          <div>
            <div className="kicker">Pricing audit</div>
            <h3>Hospital price index & anomaly detection</h3>
          </div>
          <span className="fineprint">Benchmark: appendectomy estimate · index 1.00 = peer average</span>
        </div>

        <div className="table-wrap">
          <table className="ctable atable">
            <thead>
              <tr>
                <th>Hospital</th>
                <th>Category</th>
                <th>Sample est.</th>
                <th>Price index</th>
                <th>Emergency</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {hospitals.map((h) => {
                const draft = drafts[h.id] ?? h.priceIndex;
                return (
                  <tr key={h.id} className={h.flagged ? "row--flagged" : ""}>
                    <td>
                      <b>{h.name}</b>
                      <span className="ctable__sub">{h.area}</span>
                    </td>
                    <td>
                      {h.categoryLabel}
                      {h.accredited && <span className="pill pill--good" style={{ marginLeft: 6 }}>NABH</span>}
                    </td>
                    <td>{inr(h.sample)}</td>
                    <td>
                      <div className="price-edit">
                        <input
                          type="number"
                          step="0.05"
                          min="0.3"
                          max="3"
                          value={draft}
                          onChange={(e) => setDrafts((d) => ({ ...d, [h.id]: e.target.value }))}
                          aria-label={`Price index for ${h.name}`}
                        />
                        <button className="btn" style={{ padding: "5px 10px", fontSize: 11 }} onClick={() => applyPrice(h)}>
                          Apply
                        </button>
                      </div>
                    </td>
                    <td>
                      <button className={`btn ${h.emergency ? "btn--solid" : ""}`} style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => toggleEmergency(h)}>
                        {h.emergency ? "24×7 on" : "off"}
                      </button>
                    </td>
                    <td>
                      {h.flagged ? (
                        <div className="flagcell">
                          <span className="pill pill--emergency">⚠ Flagged</span>
                          <button className="btn btn--ghost" style={{ padding: "3px 8px", fontSize: 11 }} onClick={() => clearFlag(h)}>
                            Clear
                          </button>
                        </div>
                      ) : (
                        <span className="pill pill--good">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="fineprint" style={{ marginTop: 12 }}>
          Anomaly rule: price index ≥ 1.80× or ≤ 0.50× of the peer benchmark auto-flags the hospital as a
          pricing outlier. Flagged hospitals are marked in patient-facing lists and excluded from top
          recommendation scores. {data.disclaimer}
        </p>
      </section>
    </div>
  );
}
