import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import PageShell, { IndicativeBadge, Spinner, ErrorBox } from '../../components/navigator/PageShell';
import BudgetRiskCard from '../../components/navigator/BudgetRiskCard';
import { getMeta, getProfile, getHospital, estimateCost, predictCost, createPlan, inr, inrShort } from '../../services/navigator';
import { CATEGORY_STYLE } from '../../components/navigator/ui';

const CONF_STYLE = {
  high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  moderate: 'bg-amber-50 text-amber-800 border-amber-200',
};

const GROUP_ICON = {
  Consultation: 'stethoscope', Diagnostics: 'science', Procedure: 'healing', 'Room & Stay': 'bed',
  'Medicines & Consumables': 'medication', 'Follow-up': 'event_repeat', Other: 'receipt_long',
};

export default function CostEstimator() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [form, setForm] = useState({
    treatmentId: params.get('treatment') || 'cataract',
    cityId: 'sitapur',
    hospitalCategory: 'private',
    hospitalId: '',
    roomCategory: 'general',
    age: 40,
    comorbidities: 0,
  });
  const [result, setResult] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState('');
  const [err, setErr] = useState('');
  const [planMsg, setPlanMsg] = useState('');
  const [planBusy, setPlanBusy] = useState(false);
  const [hospitalInfo, setHospitalInfo] = useState(null);

  useEffect(() => {
    const hid = params.get('hospital');
    if (!hid) return;
    getHospital(hid).then((h) => {
      setHospitalInfo({ id: h.id, name: h.name, city: h.city, cityId: h.cityId, categoryName: h.categoryName, category: h.category, flagged: h.flagged });
      setForm((f) => ({ ...f, hospitalId: h.id, cityId: h.cityId, hospitalCategory: h.category }));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('hospital')]);

  useEffect(() => {
    getMeta().then(setMeta).catch((e) => setLoadErr(e?.response?.data?.message || 'Failed to load estimator data'));
    getProfile().then((p) => {
      if (p?.consent?.given) {
        setForm((f) => ({
          ...f,
          age: p.age || f.age,
          comorbidities: Array.isArray(p.conditions) ? Math.min(4, p.conditions.length) : f.comorbidities,
          cityId: p.cityId || f.cityId,
        }));
      }
    }).catch(() => {});
  }, []);

  const treatment = useMemo(() => meta?.treatments.find((t) => t.id === form.treatmentId), [meta, form.treatmentId]);
  const grouped = useMemo(() => {
    if (!meta) return {};
    const g = {};
    meta.treatments.forEach((t) => { (g[t.group] = g[t.group] || []).push(t); });
    return g;
  }, [meta]);
  const hospitalOptions = useMemo(() => {
    if (!meta) return [];
    // meta has no hospitals list -> derive from city selection (fetch once lazily)
    return [];
  }, [meta]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const payload = () => {
    const body = {
      treatmentId: form.treatmentId, roomCategory: form.roomCategory,
      age: Number(form.age) || 30, comorbidities: Number(form.comorbidities) || 0,
    };
    if (form.hospitalId) body.hospitalId = form.hospitalId;
    else { body.cityId = form.cityId; body.hospitalCategory = form.hospitalCategory; }
    return body;
  };

  const runEstimate = async () => {
    setErr(''); setPlanMsg(''); setLoading('estimate'); setPrediction(null);
    try { setResult(await estimateCost(payload())); } catch (e) { setErr(e?.response?.data?.message || 'Estimate failed'); } finally { setLoading(''); }
  };
  const runPredict = async () => {
    setErr(''); setPlanMsg(''); setLoading('predict'); setResult(null);
    try { setPrediction(await predictCost(payload())); } catch (e) { setErr(e?.response?.data?.message || 'Prediction failed'); } finally { setLoading(''); }
  };
  const addToPlan = async () => {
    setPlanBusy(true); setErr('');
    try {
      const plan = await createPlan({ ...payload(), generateFromEstimate: true });
      setPlanMsg('Plan created! Opening My Plans…');
      setTimeout(() => navigate('/patient/plans', { state: { planId: plan._id } }), 500);
    } catch (e) { setErr(e?.response?.data?.message || 'Could not create plan'); } finally { setPlanBusy(false); }
  };

  const facility = result?.facility;
  const confidence = result?.confidence;

  return (
    <PageShell
      title="Intelligent Cost Estimator"
      subtitle="An itemised estimate for consultation, tests, procedure, room, medicines and follow-up — with a range, confidence and data source."
      icon="calculate"
      actions={<IndicativeBadge />}
    >
      {loadErr && <ErrorBox message={loadErr} />}
      {!meta && !loadErr ? <Spinner label="Loading estimator…" /> : meta && (
        <div className="space-y-6">
          {/* Top Full-Width Configuration Bar */}
          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-teal-700">tune</span> Configure your treatment estimate
              </h2>
              {!hospitalInfo && (
                <p className="text-xs font-semibold text-slate-500">
                  Want an exact hospital? Pick one in{' '}
                  <Link to={`/patient/find-care?specialty=${encodeURIComponent(treatment?.specialty || '')}`} className="text-teal-700 font-bold hover:underline">
                    Find Care
                  </Link>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Treatment */}
              <div className="md:col-span-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Treatment / Procedure</label>
                <select value={form.treatmentId} onChange={(e) => set('treatmentId', e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                  {Object.entries(grouped).map(([group, list]) => (
                    <optgroup key={group} label={group}>
                      {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </optgroup>
                  ))}
                </select>
                {treatment && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">{treatment.specialty}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 capitalize">{treatment.kind.replace('_', ' ')}</span>
                    {treatment.stayDays > 0 && <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">~{treatment.stayDays} day stay</span>}
                  </div>
                )}
              </div>

              {/* Facility */}
              <div className="md:col-span-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Facility &amp; Location</label>
                {hospitalInfo ? (
                  <div className="rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-teal-900 leading-snug flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px]">local_hospital</span>{hospitalInfo.name}</p>
                      <p className="text-xs font-semibold text-teal-700 mt-0.5">{hospitalInfo.categoryName} · {hospitalInfo.city}</p>
                      {hospitalInfo.flagged && <p className="text-xs font-bold text-rose-700 mt-0.5">⚠ Flagged by admin — verify before proceeding</p>}
                    </div>
                    <button type="button" onClick={() => { setHospitalInfo(null); setForm((f) => ({ ...f, hospitalId: '' })); }} className="shrink-0 text-xs font-bold text-teal-800 underline">Change</button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select value={form.cityId} onChange={(e) => { set('cityId', e.target.value); set('hospitalId', ''); }} className="h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                        {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.state})</option>)}
                      </select>
                      <select value={form.hospitalCategory} onChange={(e) => { set('hospitalCategory', e.target.value); set('hospitalId', ''); }} className="h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                        {meta.hospitalCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-500">
                      {meta.hospitalCategories.find((c) => c.id === form.hospitalCategory)?.note}
                    </p>
                  </>
                )}
              </div>

              {/* Age & Co-morbidities */}
              <div className="md:col-span-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Patient age</label>
                  <input type="number" min={0} max={110} value={form.age} onChange={(e) => set('age', e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Co-morbidities</label>
                  <select value={form.comorbidities} onChange={(e) => set('comorbidities', Number(e.target.value))} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Room category + Actions row */}
            <div className="mt-5 pt-4 border-t border-slate-200/70 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Room category</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {meta.roomCategories.map((r) => (
                    <button key={r.id} type="button" onClick={() => set('roomCategory', r.id)} className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${form.roomCategory === r.id ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-500/20' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                      <span className="block text-sm font-bold text-slate-900">{r.name}</span>
                      <span className="block text-xs font-semibold text-slate-500">{inr(r.baseRate)}/day base</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0">
                <button onClick={runEstimate} disabled={!!loading} className="flex-1 sm:flex-none px-6 h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 hover:shadow-md transition-all">
                  {loading === 'estimate' ? <span className="material-symbols-outlined text-[19px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[19px]">calculate</span>}
                  {loading === 'estimate' ? 'Calculating…' : 'Estimate Cost'}
                </button>
                <button onClick={runPredict} disabled={!!loading} className="flex-1 sm:flex-none px-5 h-11 rounded-xl bg-white border border-teal-300 text-teal-800 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 hover:bg-teal-50 transition-all">
                  {loading === 'predict' ? <span className="material-symbols-outlined text-[19px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[19px]">auto_awesome</span>}
                  {loading === 'predict' ? 'Calculating…' : 'Smart AI Estimate'}
                </button>
              </div>
            </div>
            {err && <p className="mt-3 text-sm font-bold text-rose-700">{err}</p>}
            {planMsg && <p className="mt-3 text-sm font-bold text-emerald-700">{planMsg}</p>}
          </section>

          {/* Results */}
          <section className="space-y-5">
            {!result && !prediction && !loading && (
              <div className="glass-card rounded-2xl p-8 text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                  <span className="material-symbols-outlined text-teal-700 text-[30px]">receipt_long</span>
                </div>
                <h3 className="font-heading font-black text-xl text-slate-900 mt-3">Know your treatment cost upfront</h3>
                <p className="text-sm text-slate-600 font-medium mt-1.5 max-w-xl mx-auto">Select a treatment, city, hospital category and room above, then press <b>Estimate Cost</b> for an itemised breakdown, cost range, confidence score and data sources.</p>
                <div className="grid sm:grid-cols-3 gap-4 max-w-4xl mx-auto mt-6 text-left">
                  {[
                    { icon: 'list_alt', t: 'Itemised breakdown', d: 'Consultation, tests, procedure, room, medicines, follow-ups' },
                    { icon: 'speed', t: 'Range + confidence', d: 'Low–mid–high band with an explainable confidence score' },
                    { icon: 'verified', t: 'Source transparency', d: 'Every estimate cites its dataset and disclaimer' },
                  ].map((x) => (
                    <div key={x.t} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <span className="material-symbols-outlined text-teal-700 text-[24px]">{x.icon}</span>
                      <p className="text-sm font-black text-slate-900 mt-2">{x.t}</p>
                      <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed">{x.d}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {loading === 'estimate' && <div className="glass-card rounded-2xl p-5 space-y-3"><div className="h-24 rounded-2xl bg-slate-100 animate-pulse" /><div className="h-40 rounded-2xl bg-slate-100 animate-pulse" /></div>}
            {loading === 'predict' && <div className="glass-card rounded-2xl p-5 space-y-3"><div className="h-24 rounded-2xl bg-slate-100 animate-pulse" /><div className="h-40 rounded-2xl bg-slate-100 animate-pulse" /></div>}

            {result && (
              <>
                {/* Range card */}
                <div className="glass-card rounded-2xl overflow-hidden">
                  <div className="bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-teal-100">Estimated total cost · {result.input.treatmentName}</p>
                        <p className="font-heading font-black text-3xl sm:text-4xl mt-1.5">{inr(result.range.low)} – {inr(result.range.high)}</p>
                        <p className="text-teal-50/90 text-xs font-bold mt-1">Most likely around <span className="text-white">{inr(result.range.mid)}</span> · {result.input.city}, {result.input.state}</p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider bg-white/90 ${CONF_STYLE[confidence.level]}`}>
                          <span className="material-symbols-outlined text-[14px]">verified</span>{confidence.level} confidence · {Math.round(confidence.score * 100)}%
                        </span>
                        <p className="text-[10px] font-bold text-teal-100 mt-1.5">{facility ? `${facility.name} (${facility.categoryName})` : `${result.input.hospitalCategoryName} hospital`} · {result.input.roomName}</p>
                      </div>
                    </div>
                    {/* range bar */}
                    <div className="mt-5">
                      <div className="relative h-2.5 rounded-full bg-white/20">
                        <div className="absolute inset-y-0 left-[12%] right-[12%] rounded-full bg-white/40" />
                        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-4.5 h-4.5 rounded-full bg-white border-4 border-emerald-500 shadow" style={{ width: 18, height: 18 }} />
                      </div>
                      <div className="flex justify-between text-[10px] font-black text-teal-100 mt-1.5"><span>Low {inrShort(result.range.low)}</span><span>Mid {inrShort(result.range.mid)}</span><span>High {inrShort(result.range.high)}</span></div>
                    </div>
                  </div>

                  {/* actions */}
                  <div className="p-4 flex flex-wrap items-center gap-2 bg-white/70">
                    <button onClick={addToPlan} disabled={planBusy} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 disabled:opacity-60 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[17px]">playlist_add</span> {planBusy ? 'Creating plan…' : 'Add to Healthcare Plan'}
                    </button>
                    <button onClick={() => navigate(`/patient/compare?treatment=${result.input.treatmentId}`)} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[17px]">compare_arrows</span> Compare hospitals
                    </button>
                    <button onClick={() => navigate(`/patient/find-care?specialty=${encodeURIComponent(result.input.specialty)}&city=${result.input.cityId}`)} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[17px]">local_hospital</span> Find {result.input.specialty}
                    </button>
                    {facility?.flagged && (
                      <span className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-black text-rose-700 flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px]">flag</span> Facility flagged by admin: {facility.flagReason || 'under review'}</span>
                    )}
                  </div>
                </div>

                {/* ML3: Interactive Budget Overrun & Funding Gap */}
                <BudgetRiskCard
                  treatmentId={result.input.treatmentId}
                  hospitalId={result.input.hospitalId || ''}
                  cityId={result.input.cityId}
                  hospitalCategory={result.input.hospitalCategory}
                  roomCategory={result.input.roomCategory}
                  age={result.input.age}
                  comorbidities={result.input.comorbidities}
                  initialBudget={result.range.mid}
                />

                {/* group totals */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(result.groupTotals).map(([g, amt]) => (
                    <div key={g} className="glass-card rounded-2xl p-3.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <span className="material-symbols-outlined text-[16px] text-teal-700">{GROUP_ICON[g] || 'receipt_long'}</span>{g}
                      </div>
                      <p className="font-heading font-black text-lg text-slate-900 mt-1">{inr(amt)}</p>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, Math.round((amt / result.range.mid) * 100))}%` }} /></div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                  {/* Itemised */}
                  <div className="lg:col-span-3 glass-card rounded-2xl p-5">
                    <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-teal-700">list_alt</span> Itemised breakdown
                    </h3>
                    <div className="divide-y divide-slate-100">
                      {result.items.map((it, i) => (
                        <div key={i} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-800 leading-snug">{it.label}</p>
                            <p className="text-[10px] font-semibold text-slate-500 mt-0.5">{it.category}{it.detail ? ` · ${it.detail}` : ''}</p>
                          </div>
                          <p className="text-xs font-black text-slate-900 whitespace-nowrap">{inr(it.amount)}</p>
                        </div>
                      ))}
                      <div className="pt-3 flex items-center justify-between">
                        <p className="text-sm font-black text-slate-900">Estimated total (mid)</p>
                        <p className="font-heading font-black text-lg text-teal-800">{inr(result.range.mid)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Confidence + extras + sources */}
                  <div className="lg:col-span-2 space-y-5">
                    <div className="glass-card rounded-2xl p-5">
                      <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-teal-700">speed</span> Why this confidence?
                      </h3>
                      <div className="flex items-center gap-3">
                        <div className="relative w-14 h-14 shrink-0">
                          <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#0d9488" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${confidence.score * 97.4} 97.4`} />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-teal-800">{Math.round(confidence.score * 100)}%</span>
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-900 capitalize">{confidence.level} confidence</p>
                          <p className="text-[11px] font-semibold text-slate-500">Tighter band = more reference data points</p>
                        </div>
                      </div>
                      <ul className="mt-3 space-y-1.5">
                        {confidence.basis.map((b, i) => (
                          <li key={i} className="text-[11px] font-semibold text-slate-600 flex items-start gap-1.5"><span className="material-symbols-outlined text-[14px] text-teal-600 mt-0.5">check_circle</span>{b}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-amber-600">warning</span> Possible extra expenses
                      </h3>
                      <ul className="space-y-2.5">
                        {result.additionalExpenses.map((x, i) => (
                          <li key={i} className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-black text-slate-800">{x.label}</p>
                              <p className="text-[10px] font-semibold text-slate-500">{x.note}</p>
                            </div>
                            <span className="text-[11px] font-black text-amber-700 whitespace-nowrap">~{inr(x.est)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-sky-700">source</span> Data sources & transparency
                      </h3>
                      <ul className="space-y-2">
                        {result.sources.map((s) => (
                          <li key={s.id} className="text-[11px] font-semibold text-slate-600">
                            <span className="font-black text-slate-800">{s.name}</span> — {s.note}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-[10px] font-semibold text-slate-400 leading-relaxed">{result.disclaimer}</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {prediction && (
              <>
                <div className="glass-card rounded-2xl overflow-hidden">
                  <div className="bg-gradient-to-br from-indigo-800 to-sky-600 text-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-sky-100">Smart estimate · {prediction.treatment.name}</p>
                        <p className="font-heading font-black text-3xl sm:text-4xl mt-1.5">{inr(prediction.prediction.low)} – {inr(prediction.prediction.high)}</p>
                        <p className="text-sky-50/90 text-xs font-bold mt-1">Most likely cost: <span className="text-white">{inr(prediction.prediction.mid)}</span></p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-indigo-800 border border-indigo-200 text-[10px] font-black uppercase tracking-wider">
                        <span className="material-symbols-outlined text-[14px]">auto_awesome</span> AI-assisted · Indicative
                      </span>
                    </div>
                  </div>
                    <div className="p-4 flex flex-wrap items-center gap-2 bg-white/70">
                      <button onClick={runEstimate} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[17px]">calculate</span> See itemised estimate
                      </button>
                      <button onClick={() => navigate(`/patient/compare?treatment=${prediction.treatment.id}`)} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[17px]">compare_arrows</span> Compare hospitals
                      </button>
                      {prediction.metadata && (
                        <span className="ml-auto text-xs font-semibold text-slate-500">
                          {prediction.metadata.geographicScope} · {prediction.metadata.priceYear} · {prediction.metadata.comparableCases} comparable cases ({Math.round((prediction.metadata.observedValidationCoverage || 0.8) * 100)}% interval coverage)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ML3: Interactive Budget Overrun & Funding Gap */}
                  <BudgetRiskCard
                    treatmentId={form.treatmentId}
                    hospitalId={form.hospitalId || ''}
                    cityId={form.cityId}
                    hospitalCategory={form.hospitalCategory}
                    roomCategory={form.roomCategory}
                    age={form.age}
                    comorbidities={form.comorbidities}
                    initialBudget={prediction.prediction.mid}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="glass-card rounded-2xl p-5">
                      <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-indigo-700">psychology</span> Model feature contributions</h3>
                      {Array.isArray(prediction.contributions) && prediction.contributions.length > 0 && (
                        <div className="space-y-2 mb-4 pb-3 border-b border-slate-100">
                          {prediction.contributions.map((c) => (
                            <div key={c.key} className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-700">{c.label}</span>
                              <span className={`font-black px-2 py-0.5 rounded-md border ${c.deltaInr > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : c.deltaInr < 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                                {c.deltaInr > 0 ? `+${inr(c.deltaInr)}` : c.deltaInr < 0 ? `-${inr(Math.abs(c.deltaInr))}` : 'Baseline'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <ul className="space-y-2.5">
                      {prediction.factors.map((f, i) => (
                        <li key={i} className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-black text-slate-800">{f.label}</p>
                            <p className="text-[11px] font-semibold text-slate-500">{f.value}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${f.impact === 'high' ? 'bg-rose-50 text-rose-700 border-rose-200' : f.impact === 'medium' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>{f.impact}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-indigo-700">analytics</span> Estimate accuracy &amp; source</h3>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { l: 'Accuracy', v: prediction.model.r2 },
                        { l: 'Avg. error', v: inr(prediction.model.mae) },
                        { l: 'Error %', v: `${prediction.model.mape}%` },
                      ].map((m) => (
                        <div key={m.l} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                          <p className="font-heading font-black text-lg text-slate-900">{m.v}</p>
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mt-0.5">{m.l}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] font-semibold text-slate-600 leading-relaxed"><span className="font-black text-slate-800">Method:</span> {prediction.model.algorithm}</p>
                    <p className="mt-1 text-[11px] font-semibold text-slate-600 leading-relaxed"><span className="font-black text-slate-800">Based on:</span> {prediction.model.samples?.toLocaleString('en-IN')} synthetic samples · {prediction.model.trainedAt?.slice(0, 10)}</p>
                    <p className="mt-2 text-[10px] font-semibold text-slate-400 leading-relaxed">{prediction.disclaimer}</p>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </PageShell>
  );
}
