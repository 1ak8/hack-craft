import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useMeta } from "../lib/useMeta";
import { inr, inrShort, groupTreatments } from "../lib/format";
import { getSocket } from "../lib/socket";

export default function Compare() {
  const { meta } = useMeta();
  const [params, setParams] = useSearchParams();

  const treatmentId = params.get("treatment") || "cataract";
  const idsParam = params.get("ids") || "";

  const [weights, setWeights] = useState({ cost: 45, distance: 25, quality: 30 });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);

  const run = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const ids = idsParam ? idsParam.split(",").filter(Boolean) : [];
      const r = await api("/compare", {
        method: "POST",
        body: {
          treatmentId,
          hospitalIds: ids,
          priorities: { cost: weights.cost / 100, distance: weights.distance / 100, quality: weights.quality / 100 },
        },
        auth: false,
      });
      setData(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [treatmentId, idsParam, weights]);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, 180);
    return () => clearTimeout(timer.current);
  }, [run]);

  // realtime: admin price changes refresh the comparison live
  useEffect(() => {
    const socket = getSocket();
    const onHospital = () => run();
    socket.on("hospital:updated", onHospital);
    return () => socket.off("hospital:updated", onHospital);
  }, [run]);

  const setTreatment = (id) => {
    const next = new URLSearchParams(params);
    next.set("treatment", id);
    next.delete("ids");
    setParams(next);
  };

  const removeHospital = (id) => {
    const next = new URLSearchParams(params);
    next.set("ids", idsParam.split(",").filter((x) => x !== id).join(","));
    setParams(next);
  };

  const shown = useMemo(() => {
    if (!data) return [];
    const list = data.compared.length ? data.compared : data.allScores.slice(0, 4).map((s) => data.compared.find((c) => c.hospital.id === s.id)).filter(Boolean);
    return idsParam ? data.compared.slice().sort((a, b) => b.scores.total - a.scores.total) : list;
  }, [data, idsParam]);

  const grouped = meta ? groupTreatments(meta.treatments) : {};
  const rec = data?.recommendation;

  const total = weights.cost + weights.distance + weights.quality || 1;
  const pct = (k) => Math.round((weights[k] / total) * 100);

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">04 · Comparison & decision support</div>
          <h1 className="display">Compare. Then decide.</h1>
          <p className="page__sub">
            Side-by-side estimates for the same treatment, ranked by what you care about — and every
            recommendation explains itself.
          </p>
        </div>
      </header>

      <div className="split">
        <section className="card form-card">
          <div className="field">
            <label htmlFor="c-treat">Treatment</label>
            <select id="c-treat" value={treatmentId} onChange={(e) => setTreatment(e.target.value)}>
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
            <label>What matters to you?</label>

            {[
              ["cost", "Lowest cost"],
              ["distance", "Closest to me"],
              ["quality", "Ratings & accreditation"],
            ].map(([k, label]) => (
              <div className="slider" key={k}>
                <div className="slider__top">
                  <span>{label}</span>
                  <b className="mono">{pct(k)}%</b>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weights[k]}
                  onChange={(e) => setWeights((w) => ({ ...w, [k]: Number(e.target.value) }))}
                />
              </div>
            ))}
          </div>

          {idsParam && (
            <div className="field">
              <label>Selected hospitals ({idsParam.split(",").filter(Boolean).length})</label>
              <div className="chips">
                {idsParam
                  .split(",")
                  .filter(Boolean)
                  .map((id) => {
                    const h = data?.compared.find((c) => c.hospital.id === id);
                    return (
                      <button key={id} className="chip" onClick={() => removeHospital(id)}>
                        {h?.hospital.name || id} ✕
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </section>

        <div>
          {error && <div className="alert">{error}</div>}
          {!data && !error && <div className="empty">Ranking hospitals…</div>}

          {rec && (
            <section className="card rec">
              <div className="rec__head">
                <div>
                  <div className="kicker">Recommended for you</div>
                  <h2>{rec.hospitalName}</h2>
                </div>
                <div className="rec__score">
                  <b>{rec.score}</b>
                  <span>/ 100</span>
                </div>
              </div>
              <p className="rec__summary">{rec.summary}</p>
              <div className="chips">
                {rec.reasons.map((r) => (
                  <span className="chip chip--static" key={r}>
                    ✓ {r}
                  </span>
                ))}
              </div>
            </section>
          )}

          {data && shown.length > 0 && (
            <section className="card table-wrap">
              <table className="ctable">
                <thead>
                  <tr>
                    <th></th>
                    {idsParam && <th>Rank</th>}
                    {shown.map((c) => (
                      <th key={c.hospital.id}>
                        <div className="ctable__h">
                          <b>{c.hospital.name}</b>
                          <span>
                            {c.hospital.area} · {c.categoryLabel}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Estimated cost</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>
                        <b className="ctable__cost">{inr(c.total.mid)}</b>
                        <span className="ctable__sub">
                          {inrShort(c.total.low)} – {inrShort(c.total.high)}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Out-of-pocket (no insurance)</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{inr(c.total.mid)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Hidden / additional costs</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{inr(c.hiddenTotal)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Distance</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{c.distanceKm} km</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Patient rating</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>
                        {c.hospital.rating}★ <span className="ctable__sub">({c.hospital.ratingCount})</span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>NABH accredited</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{c.hospital.accredited ? "Yes" : "No"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>24×7 emergency</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{c.hospital.emergency ? "Yes" : "No"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>PM-JAY empanelled</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>{c.hospital.services.includes("PM-JAY Empanelled") ? "Yes" : "No"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Match score</td>
                    {idsParam && <td />}
                    {shown.map((c) => (
                      <td key={c.hospital.id}>
                        <div className="scorebar">
                          <i style={{ width: `${c.scores.total}%` }} />
                        </div>
                        <span className="ctable__sub">
                          cost {c.scores.cost} · dist {c.scores.distance} · quality {c.scores.quality}
                        </span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              {busy && <div className="kicker" style={{ padding: "10px 14px" }}>recalculating…</div>}
            </section>
          )}

          {data && shown.length === 0 && !busy && (
            <div className="empty">No hospital in the dataset offers this treatment.</div>
          )}
        </div>
      </div>
    </div>
  );
}
