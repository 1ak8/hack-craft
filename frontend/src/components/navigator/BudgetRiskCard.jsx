import { useEffect, useRef, useState } from 'react';
import { assessBudgetRisk, inr } from '../../services/navigator';

const RISK_STYLE = {
  low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  high: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function BudgetRiskCard({
  treatmentId,
  hospitalId = '',
  cityId = 'bhopal',
  hospitalCategory = 'private',
  roomCategory = 'general',
  age = 35,
  comorbidities = 0,
  initialBudget = 0,
  confirmedActual = null,
  onBudgetCommit = null,
}) {
  const [budget, setBudget] = useState(() => Math.max(0, Math.round(Number(initialBudget) || 0)));
  const [risk, setRisk] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    setBudget(Math.max(0, Math.round(Number(initialBudget) || 0)));
  }, [initialBudget, treatmentId]);

  useEffect(() => {
    if (!treatmentId) return;
    const myId = ++reqIdRef.current;
    setLoading(true);
    setErr('');
    const t = setTimeout(() => {
      assessBudgetRisk({
        treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities,
        budget,
        confirmedActual,
      })
        .then((res) => {
          if (reqIdRef.current === myId) {
            setRisk(res);
            setLoading(false);
          }
        })
        .catch((e) => {
          if (reqIdRef.current === myId) {
            setErr(e?.response?.data?.message || 'Could not calculate budget risk');
            setLoading(false);
          }
        });
    }, 220);
    return () => clearTimeout(t);
  }, [treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities, budget, confirmedActual]);

  const maxSlider = Math.max(50000, Math.round(((risk?.quantiles?.p90 || initialBudget || 30000) * 1.8) / 500) * 500);

  return (
    <div className="glass-card rounded-2xl p-5 border-2 border-teal-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-700">shield_with_heart</span>
            Budget Overrun Risk &amp; Funding Gap
          </h3>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Calibrated probability against comparable episode distributions — changing your budget never alters the treatment cost estimate.
          </p>
        </div>
        {risk && !loading && (
          <span className={`px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${RISK_STYLE[risk.riskLevel] || RISK_STYLE.moderate}`}>
            {risk.overrunPercent}% overrun risk ({risk.riskLevel})
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Editable Budget + Slider */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">Your Gross Budget (₹)</label>
            {onBudgetCommit && (
              <button
                type="button"
                onClick={() => onBudgetCommit(budget, risk)}
                className="text-xs font-bold text-teal-700 hover:underline"
              >
                Save to Plan
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-slate-500">₹</span>
            <input
              type="number"
              min={0}
              step={500}
              value={budget}
              onChange={(e) => setBudget(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
          </div>
          <input
            type="range"
            min={0}
            max={maxSlider}
            step={500}
            value={Math.min(maxSlider, budget)}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full accent-teal-700 mt-3"
          />
          <div className="flex justify-between text-[11px] font-semibold text-slate-400 mt-1">
            <span>₹0</span>
            <span>P50: {risk ? inr(risk.quantiles.p50) : '—'}</span>
            <span>P90: {risk ? inr(risk.quantiles.p90) : '—'}</span>
          </div>
        </div>

        {/* Live Output */}
        <div className="lg:col-span-7">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 flex items-center gap-3 text-slate-500">
              <span className="material-symbols-outlined animate-spin text-teal-700">progress_activity</span>
              <span className="text-sm font-semibold">Recalculating overrun probability for {inr(budget)}…</span>
            </div>
          ) : err ? (
            <p className="text-sm font-bold text-rose-700">{err}</p>
          ) : risk && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-xs font-bold text-slate-500">Overrun chance</p>
                  <p className="font-heading font-black text-2xl text-slate-900 mt-0.5">{risk.overrunPercent}%</p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                  <p className="text-xs font-bold text-amber-800">Typical gap (vs P50)</p>
                  <p className="font-heading font-black text-2xl text-amber-900 mt-0.5">{inr(risk.typicalGap)}</p>
                </div>
                <div className="rounded-xl bg-violet-50/70 border border-violet-200 p-3">
                  <p className="text-xs font-bold text-violet-800">P90 planning buffer</p>
                  <p className="font-heading font-black text-2xl text-violet-900 mt-0.5">{inr(risk.planningBuffer)}</p>
                </div>
              </div>

              <p className="text-sm font-semibold text-slate-800 bg-teal-50/60 border border-teal-200 rounded-xl px-3.5 py-2.5">
                {risk.plainSummary}
              </p>

              {risk.actualVariance && (
                <div className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2 ${risk.actualVariance.withinBudget ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                  <span>Confirmed Spent So Far: {inr(risk.actualVariance.confirmedActual)}</span>
                  <span>
                    {risk.actualVariance.withinBudget
                      ? `Within budget by ${inr(risk.actualVariance.savingsAmount)}`
                      : `Exceeded budget by ${inr(risk.actualVariance.overrunAmount)}`}
                  </span>
                </div>
              )}

              <p className="text-xs font-medium text-slate-500">
                {risk.evidenceScope} · {risk.priceYear} · {risk.modelVersion}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
