import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PageShell, { IndicativeBadge, Spinner, ErrorBox } from '../../components/navigator/PageShell';
import { getMeta, getHospitals, compareHospitals, createPlan, inr, inrShort } from '../../services/navigator';
import { CATEGORY_STYLE } from '../../components/navigator/ui';

const WEIGHT_META = [
  { key: 'cost', label: 'Cost', icon: 'payments', hint: 'Lower estimated cost scores higher' },
  { key: 'quality', label: 'Quality', icon: 'star', hint: 'Patient rating & accreditation' },
  { key: 'distance', label: 'Distance', icon: 'near_me', hint: 'Closer to your location' },
  { key: 'speed', label: 'Speed', icon: 'schedule', hint: 'Shorter average wait time' },
];

const DEFAULT_WEIGHTS = { cost: 35, quality: 30, distance: 20, speed: 15 };

function ScoreRing({ score, size = 56 }) {
  const r = 15.5; const c = 2 * Math.PI * r;
  const color = score >= 75 ? '#0d9488' : score >= 55 ? '#d97706' : '#e11d48';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="#e2e8f0" strokeWidth="4" />
        <circle cx="18" cy="18" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black" style={{ color }}>{score}</span>
    </div>
  );
}

function Bar({ label, value, max = 100, color = 'bg-teal-500' }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] font-black text-slate-500 mb-0.5"><span className="capitalize">{label}</span><span>{value}</span></div>
      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} /></div>
    </div>
  );
}

export default function Compare() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [allHospitals, setAllHospitals] = useState([]);
  const [hospErr, setHospErr] = useState('');

  const initialIds = useMemo(() => {
    const raw = params.get('hospitals') || params.get('hospital') || '';
    return raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 6);
  }, [params]);

  const [form, setForm] = useState({
    treatmentId: params.get('treatment') || 'cataract',
    roomCategory: 'general',
    age: 45,
    comorbidities: 0,
  });
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [pickerCity, setPickerCity] = useState('');
  const [pickerQ, setPickerQ] = useState('');
  const [origin, setOrigin] = useState(null);
  const [originCityId, setOriginCityId] = useState('');
  const [geoMsg, setGeoMsg] = useState('');

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [planBusyId, setPlanBusyId] = useState('');
  const [planMsg, setPlanMsg] = useState('');

  const resultsRef = useRef(null);

  useEffect(() => {
    Promise.all([getMeta(), getHospitals({})]).then(([m, h]) => {
      setMeta(m); setAllHospitals(h.data || []);
    }).catch((e) => setHospErr(e?.response?.data?.message || 'Could not load comparison data'));
  }, []);

  // If treatment param changes externally, sync
  useEffect(() => {
    const t = params.get('treatment');
    if (t) setForm((f) => ({ ...f, treatmentId: t }));
  }, [params]);

  const treatment = useMemo(() => meta?.treatments.find((t) => t.id === form.treatmentId), [meta, form.treatmentId]);
  const grouped = useMemo(() => {
    if (!meta) return {};
    const g = {};
    meta.treatments.forEach((t) => { (g[t.group] = g[t.group] || []).push(t); });
    return g;
  }, [meta]);

  const pickerList = useMemo(() => {
    let rows = allHospitals;
    if (pickerCity) rows = rows.filter((h) => h.cityId === pickerCity);
    if (pickerQ.trim()) {
      const q = pickerQ.trim().toLowerCase();
      rows = rows.filter((h) => `${h.name} ${h.city} ${h.specialties.join(' ')}`.toLowerCase().includes(q));
    }
    return rows.slice(0, 60);
  }, [allHospitals, pickerCity, pickerQ]);

  const toggleHospital = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  const applyOriginCity = (cityId) => {
    setOriginCityId(cityId);
    const c = meta?.cities.find((x) => x.id === cityId);
    if (c) setOrigin({ lat: c.lat, lng: c.lng, label: c.name });
    else setOrigin(null);
    setGeoMsg('');
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setGeoMsg('Geolocation is not supported in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)), label: 'Your location' });
        setOriginCityId(''); setGeoMsg('Using your live location for distance scoring.');
      },
      () => setGeoMsg('Location permission denied — pick an origin city instead.'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const runCompare = async (overrideIds) => {
    const ids = overrideIds || selectedIds;
    if (ids.length < 2) { setErr('Select at least 2 hospitals to compare.'); return; }
    setErr(''); setPlanMsg(''); setLoading(true); setResult(null);
    try {
      const data = await compareHospitals({
        treatmentId: form.treatmentId, hospitalIds: ids, roomCategory: form.roomCategory,
        age: Number(form.age) || 30, comorbidities: Number(form.comorbidities) || 0,
        weights, origin: origin ? { lat: origin.lat, lng: origin.lng } : null,
      });
      setResult(data);
      setExpanded(data.recommendedHospitalId);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Comparison failed. Please try again.');
    } finally { setLoading(false); }
  };

  // Auto-run when arriving with pre-selected hospitals + treatment
  useEffect(() => {
    if (allHospitals.length && initialIds.length >= 2 && !result && !loading && !err) {
      runCompare(initialIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allHospitals.length]);

  const addToPlan = async (row) => {
    setPlanBusyId(row.hospital.id); setErr(''); setPlanMsg('');
    try {
      const plan = await createPlan({
        treatmentId: form.treatmentId, hospitalId: row.hospital.id, roomCategory: form.roomCategory,
        age: Number(form.age) || 30, comorbidities: Number(form.comorbidities) || 0, generateFromEstimate: true,
      });
      setPlanMsg(`${row.hospital.name} ke liye plan ban gaya — My Plans khol rahe hain…`);
      setTimeout(() => navigate('/patient/plans', { state: { planId: plan._id } }), 600);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not create plan');
    } finally { setPlanBusyId(''); }
  };

  const totalW = weights.cost + weights.quality + weights.distance + weights.speed || 1;

  return (
    <PageShell
      title="Compare Hospitals"
      subtitle="Ek hi treatment ke liye 2–6 hospitals ko cost, quality, distance aur wait-time par side-by-side compare karein — apni priorities ke hisaab se ranked."
      icon="compare_arrows"
      actions={<IndicativeBadge />}
    >
      {hospErr && <ErrorBox message={hospErr} />}
      {!meta && !hospErr ? <Spinner label="Loading…" /> : meta && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left: setup */}
            <section className="xl:col-span-5 space-y-5">
              {/* Treatment */}
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3">
                  <span className="material-symbols-outlined text-teal-700">healing</span> 1 · Treatment &amp; patient
                </h2>
                <select value={form.treatmentId} onChange={(e) => { setForm((f) => ({ ...f, treatmentId: e.target.value })); setResult(null); }} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                  {Object.entries(grouped).map(([group, list]) => (
                    <optgroup key={group} label={group}>
                      {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </optgroup>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Room</label>
                    <select value={form.roomCategory} onChange={(e) => { setForm((f) => ({ ...f, roomCategory: e.target.value })); setResult(null); }} className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {meta.roomCategories.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Age</label>
                    <input type="number" min={0} max={110} value={form.age} onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))} className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Co-morbid.</label>
                    <select value={form.comorbidities} onChange={(e) => setForm((f) => ({ ...f, comorbidities: Number(e.target.value) }))} className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
                {treatment && (
                  <p className="mt-2 text-[11px] font-semibold text-slate-500">
                    {treatment.specialty} · {treatment.kind.replace('_', ' ')} · {treatment.stayDays > 0 ? `~${treatment.stayDays} day stay` : 'no admission stay'} · base {inr(treatment.baseCost)} (private Tier-2 reference)
                  </p>
                )}
              </div>

              {/* Weights */}
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-teal-700">tune</span> 2 · What matters most to you?
                </h2>
                <p className="text-[11px] font-semibold text-slate-500 mb-3">Sliders adjust karein — ranking turant uske hisaab se compute hogi.</p>
                <div className="space-y-3.5">
                  {WEIGHT_META.map((w) => (
                    <div key={w.key}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black text-slate-700 flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">{w.icon}</span>{w.label}</span>
                        <span className="text-[11px] font-black text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">{Math.round((weights[w.key] / totalW) * 100)}%</span>
                      </div>
                      <input type="range" min={0} max={100} step={5} value={weights[w.key]} onChange={(e) => { setWeights((x) => ({ ...x, [w.key]: Number(e.target.value) })); }} className="w-full accent-teal-700" />
                      <p className="text-[10px] font-semibold text-slate-400">{w.hint}</p>
                    </div>
                  ))}
                </div>
                <button onClick={() => setWeights(DEFAULT_WEIGHTS)} className="mt-2 text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">restart_alt</span> Reset to balanced</button>
              </div>

              {/* Origin */}
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-2">
                  <span className="material-symbols-outlined text-teal-700">near_me</span> 3 · Your location <span className="text-[10px] font-black text-slate-400 uppercase">(optional)</span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select value={originCityId} onChange={(e) => applyOriginCity(e.target.value)} className="flex-1 min-w-[150px] h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    <option value="">Select origin city…</option>
                    {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.state}</option>)}
                  </select>
                  <button onClick={useMyLocation} className="h-10 px-3.5 rounded-xl bg-white border border-teal-300 text-teal-800 text-xs font-black hover:bg-teal-50 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">my_location</span> Use my location
                  </button>
                </div>
                {origin && (
                  <p className="mt-2 text-[11px] font-bold text-teal-800 flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">check_circle</span>Origin set: {origin.label} ({origin.lat.toFixed(2)}, {origin.lng.toFixed(2)}) — distance will be scored.</p>
                )}
                {!origin && <p className="mt-2 text-[11px] font-semibold text-slate-500">Origin set nahi hai to distance weight ignore hoga (sabko neutral score milega).</p>}
                {geoMsg && <p className="mt-1.5 text-[11px] font-bold text-sky-700">{geoMsg}</p>}
              </div>
            </section>

            {/* Right: hospital picker */}
            <section className="xl:col-span-7">
              <div className="glass-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="font-heading font-black text-base text-slate-900 flex items-center gap-2">
                    <span className="material-symbols-outlined text-teal-700">local_hospital</span> 4 · Select hospitals to compare
                  </h2>
                  <span className="px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-black text-teal-800">{selectedIds.length}/6 selected</span>
                </div>

                {/* selected chips */}
                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {selectedIds.map((id) => {
                      const h = allHospitals.find((x) => x.id === id);
                      return (
                        <span key={id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-teal-700 text-white text-[11px] font-black">
                          {h?.name || id}
                          <button onClick={() => toggleHospital(id)} className="w-5 h-5 rounded-full hover:bg-white/20 flex items-center justify-center"><span className="material-symbols-outlined text-[14px]">close</span></button>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <input value={pickerQ} onChange={(e) => setPickerQ(e.target.value)} placeholder="Search hospital, city or specialty…" className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  <select value={pickerCity} onChange={(e) => setPickerCity(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    <option value="">All cities</option>
                    {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto pr-1">
                  {pickerList.map((h) => {
                    const active = selectedIds.includes(h.id);
                    const cat = CATEGORY_STYLE[h.category] || CATEGORY_STYLE.private;
                    const full = !active && selectedIds.length >= 6;
                    return (
                      <button key={h.id} type="button" disabled={full} onClick={() => toggleHospital(h.id)} className={`text-left rounded-xl border p-3 transition-all disabled:opacity-40 ${active ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-500/20' : 'border-slate-200 bg-white hover:border-teal-300'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-black text-slate-900 leading-snug">{h.name}</p>
                          <span className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center ${active ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white text-transparent'}`}><span className="material-symbols-outlined text-[15px]">check</span></span>
                        </div>
                        <p className="text-[10.5px] font-bold text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
                          <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-black ${cat.cls}`}>{cat.label}</span>
                          {h.city} · ★ {h.rating} · ~{h.waitMinutes}m wait
                        </p>
                        {h.flagged && <p className="text-[10px] font-black text-rose-700 mt-1">⚠ Flagged by admin</p>}
                      </button>
                    );
                  })}
                  {pickerList.length === 0 && <p className="text-xs font-semibold text-slate-500 col-span-2 py-4 text-center">No hospitals match your search.</p>}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button onClick={() => runCompare()} disabled={loading || selectedIds.length < 2} className="px-5 h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 hover:shadow-md transition-all">
                    {loading ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">compare_arrows</span>}
                    {loading ? 'Comparing…' : `Compare ${selectedIds.length || ''} hospitals`}
                  </button>
                  {selectedIds.length > 0 && (
                    <button onClick={() => { setSelectedIds([]); setResult(null); }} className="px-4 h-11 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-black hover:bg-slate-50">Clear selection</button>
                  )}
                  <Link to="/patient/find-care" className="px-4 h-11 rounded-xl bg-white border border-slate-200 text-teal-800 text-xs font-black hover:bg-teal-50 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">travel_explore</span> Discover on map
                  </Link>
                </div>
                {selectedIds.length === 1 && <p className="mt-2 text-[11px] font-bold text-amber-700">Select at least one more hospital to compare.</p>}
                {err && <p className="mt-2 text-xs font-bold text-rose-700">{err}</p>}
                {planMsg && <p className="mt-2 text-xs font-bold text-emerald-700">{planMsg}</p>}
              </div>
            </section>
          </div>

          {/* Results */}
          <div ref={resultsRef} className="mt-6 scroll-mt-24">
            {loading && <div className="glass-card rounded-2xl p-6"><Spinner label="Scoring hospitals on your priorities…" /></div>}
            {!loading && result && (
              <div className="space-y-5 animate-fadeIn">
                {/* Recommendation banner */}
                {(() => {
                  const rec = result.rows.find((r) => r.hospital.id === result.recommendedHospitalId);
                  const cheapest = result.rows.find((r) => r.hospital.id === result.cheapestHospitalId);
                  const best = result.rows.find((r) => r.hospital.id === result.bestRatedHospitalId);
                  return (
                    <div className="glass-card rounded-2xl overflow-hidden">
                      <div className="bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex items-start gap-3.5">
                            <ScoreRing score={rec.score} size={64} />
                            <div>
                              <p className="text-[10px] font-black uppercase tracking-widest text-teal-100">Recommended for you · {result.treatment.name}</p>
                              <h2 className="font-heading font-black text-xl sm:text-2xl leading-tight mt-0.5">{rec.hospital.name}</h2>
                              <p className="text-teal-50/90 text-xs font-bold mt-1">{rec.hospital.categoryName} · {rec.hospital.city} · ★ {rec.hospital.rating}{rec.distanceKm != null ? ` · ${rec.distanceKm} km` : ''}</p>
                            </div>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-[10px] font-black uppercase tracking-widest text-teal-100">Indicative cost range</p>
                            <p className="font-heading font-black text-2xl">{inr(rec.estimate.low)} – {inr(rec.estimate.high)}</p>
                            <p className="text-teal-50/90 text-xs font-bold">Most likely {inr(rec.estimate.mid)} · {rec.confidence.level} confidence</p>
                          </div>
                        </div>
                        <p className="text-sm font-medium text-teal-50 leading-relaxed mt-4 max-w-4xl">{result.summary}</p>
                        <div className="flex flex-wrap gap-2 mt-4">
                          <button onClick={() => addToPlan(rec)} disabled={planBusyId === rec.hospital.id} className="px-4 py-2.5 rounded-xl bg-white text-teal-800 text-xs font-black hover:bg-teal-50 flex items-center gap-1.5 disabled:opacity-60">
                            <span className="material-symbols-outlined text-[17px]">playlist_add</span>{planBusyId === rec.hospital.id ? 'Creating plan…' : 'Add recommended to plan'}
                          </button>
                          <button onClick={() => navigate(`/patient/estimator?treatment=${result.treatment.id}&hospital=${rec.hospital.id}`)} className="px-4 py-2.5 rounded-xl bg-teal-900/40 border border-white/25 text-white text-xs font-black hover:bg-teal-900/60 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[17px]">calculate</span> Full estimate
                          </button>
                          <button onClick={() => navigate(`/patient/find-care?specialty=${encodeURIComponent(result.treatment.specialty)}`)} className="px-4 py-2.5 rounded-xl bg-teal-900/40 border border-white/25 text-white text-xs font-black hover:bg-teal-900/60 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[17px]">event_available</span> Book consultation
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-white/70">
                        <div className="p-4">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-emerald-600">savings</span> Cheapest option</p>
                          <p className="text-sm font-black text-slate-900 mt-1 leading-snug">{cheapest.hospital.name}</p>
                          <p className="text-[11px] font-bold text-slate-500">{inr(cheapest.estimate.mid)} likely{cheapest.hospital.id === rec.hospital.id ? ' · also recommended' : ` · saves ${inr(rec.estimate.mid - cheapest.estimate.mid)} vs recommended`}</p>
                        </div>
                        <div className="p-4">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-amber-600">star</span> Best rated</p>
                          <p className="text-sm font-black text-slate-900 mt-1 leading-snug">{best.hospital.name}</p>
                          <p className="text-[11px] font-bold text-slate-500">★ {best.hospital.rating} ({best.hospital.reviews} reviews) · {best.hospital.accreditation || '—'}</p>
                        </div>
                        <div className="p-4">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-600">balance</span> Your priority mix</p>
                          <p className="text-[11px] font-bold text-slate-600 mt-1">{Object.entries(result.weightsNormalized).map(([k, v]) => `${k} ${v}%`).join(' · ')}</p>
                          <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{result.rows.length} hospitals compared</p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Table */}
                <div className="glass-card rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">table_chart</span> Side-by-side comparison</h3>
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Ranked by your weights · tap a row for reasons</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px] text-left">
                      <thead>
                        <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Hospital</th>
                          <th className="px-4 py-3">Est. cost (low – high)</th>
                          <th className="px-4 py-3">Match score</th>
                          <th className="px-4 py-3">Rating</th>
                          <th className="px-4 py-3">Distance</th>
                          <th className="px-4 py-3">Wait</th>
                          <th className="px-4 py-3">Accreditation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.rows.map((row, idx) => {
                          const isRec = row.hospital.id === result.recommendedHospitalId;
                          const isCheap = row.hospital.id === result.cheapestHospitalId;
                          const open = expanded === row.hospital.id;
                          return (
                            <FragmentRow key={row.hospital.id} row={row} idx={idx} isRec={isRec} isCheap={isCheap} open={open}
                              onToggle={() => setExpanded(open ? null : row.hospital.id)}
                              onPlan={() => addToPlan(row)} planBusy={planBusyId === row.hospital.id}
                              onEstimate={() => navigate(`/patient/estimator?treatment=${result.treatment.id}&hospital=${row.hospital.id}`)}
                              treatmentId={result.treatment.id} />
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <p className="text-[10px] font-semibold text-slate-400 leading-relaxed">{result.disclaimer}</p>
              </div>
            )}

            {!loading && !result && (
              <div className="glass-card rounded-2xl p-8 text-center">
                <span className="material-symbols-outlined text-teal-700 text-[36px]">compare_arrows</span>
                <h3 className="font-heading font-black text-lg text-slate-900 mt-2">Compare karke smart decision lein</h3>
                <p className="text-xs text-slate-500 font-medium mt-1 max-w-xl mx-auto">Treatment choose karein, apni priorities set karein, 2–6 hospitals select karein aur Compare dabayein. Har hospital ka cost range, match score, reasons aur trade-offs dikhenge.</p>
              </div>
            )}
          </div>
        </>
      )}
    </PageShell>
  );
}

/* One table row + expandable detail row */
function FragmentRow({ row, idx, isRec, isCheap, open, onToggle, onPlan, planBusy, onEstimate }) {
  const h = row.hospital;
  const cat = CATEGORY_STYLE[h.category] || CATEGORY_STYLE.private;
  const scoreColor = row.score >= 75 ? 'text-teal-700 bg-teal-50 border-teal-200' : row.score >= 55 ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-rose-700 bg-rose-50 border-rose-200';
  return (
    <>
      <tr onClick={onToggle} className={`cursor-pointer transition-colors ${open ? 'bg-teal-50/50' : 'hover:bg-slate-50'} ${isRec ? 'bg-teal-50/30' : ''}`}>
        <td className="px-4 py-3.5 align-top">
          <span className={`inline-flex w-7 h-7 rounded-lg items-center justify-center text-xs font-black ${idx === 0 ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>{idx + 1}</span>
        </td>
        <td className="px-4 py-3.5 align-top">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-black ${cat.cls}`}>{h.categoryName}</span>
            {isRec && <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white text-[9.5px] font-black flex items-center gap-0.5"><span className="material-symbols-outlined text-[12px]">workspace_premium</span>Recommended</span>}
            {isCheap && !isRec && <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9.5px] font-black">Cheapest</span>}
            {h.flagged && <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9.5px] font-black">Flagged</span>}
          </div>
          <p className="text-[13px] font-black text-slate-900 mt-1 leading-snug">{h.name}</p>
          <p className="text-[10.5px] font-bold text-slate-500 mt-0.5">{h.city}, {h.state}{h.emergency ? ' · 24×7 Emergency' : ''}</p>
        </td>
        <td className="px-4 py-3.5 align-top">
          <p className="text-sm font-black text-slate-900">{inr(row.estimate.mid)}</p>
          <p className="text-[10.5px] font-bold text-slate-500">{inrShort(row.estimate.low)} – {inrShort(row.estimate.high)}</p>
          <p className="text-[10px] font-semibold text-slate-400">{row.confidence.level} confidence</p>
        </td>
        <td className="px-4 py-3.5 align-top">
          <div className="flex items-center gap-2">
            <ScoreRing score={row.score} size={44} />
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${scoreColor}`}>{row.score}/100</span>
          </div>
        </td>
        <td className="px-4 py-3.5 align-top">
          <p className="text-sm font-black text-amber-700 flex items-center gap-0.5"><span className="material-symbols-outlined text-[15px] fill">star</span>{h.rating}</p>
          <p className="text-[10px] font-bold text-slate-400">{h.reviews} reviews</p>
        </td>
        <td className="px-4 py-3.5 align-top">
          {row.distanceKm != null ? <><p className="text-sm font-black text-slate-900">{row.distanceKm} km</p><p className="text-[10px] font-bold text-slate-400">from origin</p></> : <span className="text-[11px] font-bold text-slate-400">Origin not set</span>}
        </td>
        <td className="px-4 py-3.5 align-top">
          <p className="text-sm font-black text-slate-900">~{h.waitMinutes} min</p>
          <p className="text-[10px] font-bold text-slate-400">{h.beds} beds · {h.icuBeds} ICU</p>
        </td>
        <td className="px-4 py-3.5 align-top">
          <p className="text-[11px] font-black text-slate-700">{h.accreditation || '—'}</p>
          <p className="text-[10px] font-bold text-slate-400">{(h.schemes || []).slice(0, 2).join(', ') || '—'}</p>
        </td>
      </tr>
      {open && (
        <tr className="bg-slate-50/70">
          <td colSpan={8} className="px-4 sm:px-6 py-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2.5">Score breakdown</p>
                <div className="space-y-2.5">
                  <Bar label="Cost" value={row.breakdown.cost} color="bg-emerald-500" />
                  <Bar label="Quality" value={row.breakdown.quality} color="bg-amber-500" />
                  <Bar label="Distance" value={row.breakdown.distance} color="bg-sky-500" />
                  <Bar label="Speed" value={row.breakdown.speed} color="bg-violet-500" />
                </div>
                <p className="mt-3 text-[10px] font-semibold text-slate-400">Each factor is normalised 0–100 across the selected hospitals, then combined using your weights.</p>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-200 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 mb-2 flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">thumb_up</span> Why this hospital</p>
                <ul className="space-y-1.5">
                  {row.reasons.map((r, i) => <li key={i} className="text-[11.5px] font-semibold text-slate-700 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] text-emerald-600 mt-0.5">check_circle</span>{r}</li>)}
                </ul>
              </div>
              <div className="rounded-2xl bg-white border border-amber-200 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 mb-2 flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">balance</span> Trade-offs</p>
                {row.tradeoffs.length ? (
                  <ul className="space-y-1.5">
                    {row.tradeoffs.map((r, i) => <li key={i} className="text-[11.5px] font-semibold text-slate-700 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] text-amber-600 mt-0.5">remove_circle</span>{r}</li>)}
                  </ul>
                ) : <p className="text-[11.5px] font-semibold text-slate-500">No major trade-offs on your selected priorities.</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  <button onClick={(e) => { e.stopPropagation(); onPlan(); }} disabled={planBusy} className="px-3 py-2 rounded-xl bg-teal-700 text-white text-[11px] font-black hover:bg-teal-800 disabled:opacity-60 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">playlist_add</span>{planBusy ? 'Creating…' : 'Add to plan'}
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onEstimate(); }} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">calculate</span> Full estimate
                  </button>
                  <a href={`tel:${h.phone}`} onClick={(e) => e.stopPropagation()} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">call</span> Call
                  </a>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
