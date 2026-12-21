import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import {
  adminOverview, adminHospitals, adminUpdateHospital, adminResetHospital,
  adminClaims, adminAudit, adminEstimates, inr, inrShort, fmtDateTime, fmtDate,
} from '../../services/navigator';
import { CATEGORY_STYLE, VERDICT } from '../../components/navigator/ui';

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'hospitals', label: 'Hospitals & Overrides', icon: 'local_hospital' },
  { id: 'claims', label: 'Claim Checks', icon: 'fact_check' },
  { id: 'estimates', label: 'Estimate Logs', icon: 'calculate' },
  { id: 'audit', label: 'Audit Trail', icon: 'receipt_long' },
];

const SEV_CLS = {
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  low: 'bg-sky-50 text-sky-700 border-sky-200',
  '': 'bg-slate-100 text-slate-500 border-slate-200',
};

function AdminTopBar({ user, onLogout }) {
  return (
    <header className="fixed top-0 inset-x-0 z-40 h-[60px] bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 to-teal-700 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[21px]">monitoring</span>
          </div>
          <div className="min-w-0">
            <p className="font-heading font-black text-[15px] text-slate-900 leading-none">SehatSaarthi <span className="text-teal-700">Cost Intelligence</span></p>
            <p className="text-[10px] font-bold text-slate-400 truncate">Admin console · pricing governance &amp; audit</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-black text-slate-700">
            <span className="material-symbols-outlined text-[15px]">admin_panel_settings</span>{user?.name || 'Admin'}
          </span>
          <button onClick={onLogout} className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
            <span className="material-symbols-outlined text-[17px]">logout</span>Logout
          </button>
        </div>
      </div>
    </header>
  );
}

export default function CostIntelligence() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('overview');

  const [overview, setOverview] = useState(null);
  const [ovLoading, setOvLoading] = useState(true);
  const [ovErr, setOvErr] = useState('');

  const loadOverview = async () => {
    setOvLoading(true); setOvErr('');
    try { setOverview(await adminOverview()); }
    catch (e) { setOvErr(e?.response?.data?.message || 'Could not load overview'); }
    finally { setOvLoading(false); }
  };

  useEffect(() => { loadOverview(); }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminTopBar user={user} onLogout={logout} />
      <main className="pt-[60px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-slate-900 to-teal-700 text-white flex items-center justify-center shadow-md shrink-0">
                <span className="material-symbols-outlined text-[24px]">monitoring</span>
              </div>
              <div>
                <h1 className="font-heading font-black text-2xl sm:text-3xl text-slate-900 leading-tight">Cost Intelligence Console</h1>
                <p className="text-sm text-slate-500 font-medium mt-1 max-w-3xl">Pricing governance, hospital verification, ML model health, fraud-check logs aur privacy audit trail — sab ek jagah.</p>
              </div>
            </div>
            <button onClick={loadOverview} disabled={ovLoading} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center gap-1.5 self-start md:self-auto">
              <span className="material-symbols-outlined text-[17px]">{ovLoading ? 'progress_activity' : 'refresh'}</span>Refresh
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide mb-6 pb-1">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${tab === t.id ? 'bg-teal-700 border-teal-700 text-white shadow-sm' : 'bg-white border-slate-200 text-slate-600 hover:border-teal-300'}`}>
                <span className="material-symbols-outlined text-[17px]">{t.icon}</span>{t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && <OverviewTab data={overview} loading={ovLoading} err={ovErr} onRetry={loadOverview} onJump={setTab} />}
          {tab === 'hospitals' && <HospitalsTab onChanged={loadOverview} />}
          {tab === 'claims' && <ClaimsTab />}
          {tab === 'estimates' && <EstimatesTab />}
          {tab === 'audit' && <AuditTab />}

          <footer className="mt-10 mb-4 text-center text-[11px] text-slate-400 font-semibold leading-relaxed">
            <p>SehatSaarthi · Cost Intelligence Console · Synthetic reference dataset — overrides audit-logged · not real hospital pricing</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------- OVERVIEW ------------------------------- */
function OverviewTab({ data, loading, err, onRetry, onJump }) {
  if (loading && !data) return <div className="glass-card rounded-2xl p-6"><Spinner label="Loading platform overview…" /></div>;
  if (err && !data) return <ErrorBox message={err} onRetry={onRetry} />;
  if (!data) return null;
  const c = data.counts || {};
  const ml = data.mlModel;
  const maxTreat = Math.max(1, ...(data.topTreatments || []).map((t) => t.count));
  const maxCity = Math.max(1, ...(data.topCities || []).map((t) => t.count));

  return (
    <div className="space-y-5 animate-fadeIn">
      {err && <ErrorBox message={err} onRetry={onRetry} />}
      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { l: 'Patients', v: c.patients, i: 'group', c: 'text-slate-900' },
          { l: 'Hospitals tracked', v: c.hospitals, i: 'local_hospital', c: 'text-teal-800' },
          { l: 'Flagged hospitals', v: c.flaggedHospitals, i: 'flag', c: c.flaggedHospitals ? 'text-rose-700' : 'text-slate-900' },
          { l: 'Estimates generated', v: c.estimates, i: 'calculate', c: 'text-sky-800' },
          { l: 'Avg. estimate (mid)', v: inrShort(c.avgEstimatedCost), i: 'payments', c: 'text-violet-800' },
          { l: 'Budget tracked', v: inrShort(c.totalBudgetTracked), i: 'savings', c: 'text-emerald-700' },
          { l: 'Health plans', v: c.plans, i: 'event_note', c: 'text-slate-900' },
          { l: 'Bookings', v: c.bookings, i: 'event_available', c: 'text-slate-900' },
          { l: 'Reports analysed', v: c.documents, i: 'document_scanner', c: 'text-slate-900' },
          { l: 'Claims checked', v: c.claims, i: 'fact_check', c: 'text-slate-900' },
          { l: 'Consented profiles', v: c.profilesWithConsent, i: 'verified_user', c: 'text-emerald-700' },
          { l: 'Audit events', v: c.audits, i: 'receipt_long', c: 'text-slate-900' },
        ].map((s) => (
          <div key={s.l} className="glass-card rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">{s.i}</span>{s.l}</p>
            <p className={`font-heading font-black text-2xl mt-1 ${s.c}`}>{s.v ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ML model card */}
        <section className="lg:col-span-5 space-y-5">
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="bg-gradient-to-br from-violet-800 to-violet-600 text-white p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-violet-200 flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">memory</span> ML cost prediction model</p>
              <h2 className="font-heading font-black text-xl mt-1">{ml?.algorithm || 'Gradient Boosting Regressor'}</h2>
              <p className="text-[11px] font-bold text-violet-100/90 mt-1">{ml ? `Trained ${fmtDate(ml.trainedAt)} · served from exported JSON trees in Node.js` : 'Model not loaded'}</p>
            </div>
            {ml ? (
              <div className="p-5">
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { l: 'R² score', v: Number(ml.r2 ?? 0).toFixed(4), i: 'trending_up' },
                    { l: 'MAE', v: inr(ml.mae), i: 'straighten' },
                    { l: 'MAPE', v: `${Number(ml.mape ?? 0).toFixed(2)}%`, i: 'percent' },
                  ].map((x) => (
                    <div key={x.l} className="rounded-xl bg-violet-50 border border-violet-200 p-3">
                      <p className="text-[9.5px] font-black uppercase tracking-wider text-violet-700 flex items-center gap-1"><span className="material-symbols-outlined text-[13px]">{x.i}</span>{x.l}</p>
                      <p className="font-heading font-black text-lg text-violet-950 mt-0.5">{x.v}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] font-semibold text-slate-500 leading-relaxed">6,000 synthetic samples pricing engine se generate kiye gaye (noise ke saath), Python scikit-learn se train hua, aur model ke decision trees JSON me export karke Node backend me inference hota hai — koi Python runtime production me nahi chahiye.</p>
                {ml.samples && <p className="mt-1.5 text-[10.5px] font-bold text-slate-400">Training samples: {ml.samples}{ml.trees ? ` · Trees: ${ml.trees} · Max depth: ${ml.maxDepth ?? '—'}` : ''}</p>}
              </div>
            ) : <div className="p-5 text-xs font-semibold text-slate-500">ML model file load nahi hua — rule-based pricing engine use ho raha hai.</div>}
          </div>

          {/* Dataset */}
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-teal-700">database</span> Reference dataset</h3>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { l: 'Hospitals', v: data.dataset?.hospitals },
                { l: 'Doctors', v: data.dataset?.doctors },
                { l: 'Treatments', v: data.dataset?.treatments },
                { l: 'Tests', v: data.dataset?.tests },
                { l: 'Cities', v: data.dataset?.cities },
                { l: 'Room types', v: data.dataset?.roomCategories },
              ].map((x) => (
                <div key={x.l} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <p className="font-heading font-black text-xl text-teal-800">{x.v ?? '—'}</p>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{x.l}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10.5px] font-semibold text-slate-400 leading-relaxed">Synthetic, anonymised reference dataset inspired by public cost benchmarks (CGHS / PM-JAY rate patterns). Koi real patient data nahi. Sabhi estimates indicative hain.</p>
          </div>
        </section>

        {/* Top treatments / cities */}
        <section className="lg:col-span-7 space-y-5">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-teal-700">leaderboard</span> Most estimated treatments</h3>
            {(!data.topTreatments || data.topTreatments.length === 0) ? <p className="text-xs font-semibold text-slate-500 py-3">Abhi tak koi estimate log nahi hua.</p> : (
              <div className="space-y-3">
                {data.topTreatments.map((t) => (
                  <div key={t._id}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black text-slate-800 truncate">{t.name || t._id}</span>
                      <span className="font-bold text-slate-500 shrink-0">{t.count} est. · avg {inr(t.avgMid)} <span className="text-slate-400">({inrShort(t.minMid)}–{inrShort(t.maxMid)})</span></span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500" style={{ width: `${Math.max(6, (t.count / maxTreat) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-teal-700">location_city</span> Estimates by city</h3>
            {(!data.topCities || data.topCities.length === 0) ? <p className="text-xs font-semibold text-slate-500 py-3">Abhi tak koi estimate log nahi hua.</p> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {data.topCities.map((t) => (
                  <div key={t._id}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black text-slate-800">{t.city || t._id}</span>
                      <span className="font-bold text-slate-500">{t.count} · avg {inrShort(t.avgMid)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500" style={{ width: `${Math.max(6, (t.count / maxCity) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-heading font-black text-sm text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-rose-600">fact_check</span> Claim verdicts</h3>
              <div className="space-y-2">
                {Object.keys(VERDICT).map((k) => (
                  <div key={k} className="flex items-center justify-between text-xs">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${VERDICT[k].cls}`}>{VERDICT[k].label}</span>
                    <span className="font-heading font-black text-lg text-slate-800">{data.claimsByVerdict?.[k] || 0}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-heading font-black text-sm text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-teal-700">event_available</span> Bookings by status</h3>
              <div className="space-y-2">
                {['scheduled', 'confirmed', 'completed', 'cancelled'].map((k) => (
                  <div key={k} className="flex items-center justify-between text-xs">
                    <span className="font-black text-slate-600 capitalize">{k}</span>
                    <span className="font-heading font-black text-lg text-slate-800">{data.bookingsByStatus?.[k] || 0}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Flagged hospitals */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-rose-600">flag</span> Flagged hospitals <span className="text-xs font-black text-slate-400">({data.flaggedHospitals?.length || 0})</span></h3>
          <button onClick={() => onJump('hospitals')} className="text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1">Manage hospitals <span className="material-symbols-outlined text-[15px]">arrow_forward</span></button>
        </div>
        {(!data.flaggedHospitals || data.flaggedHospitals.length === 0) ? <p className="text-xs font-semibold text-slate-500">Koi hospital flagged nahi hai. Hospitals tab se price index, emergency status ya flag override kar sakte hain.</p> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.flaggedHospitals.map((h) => (
              <div key={h.id} className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5">
                <p className="text-xs font-black text-slate-900 leading-snug">{h.name}</p>
                <p className="text-[10.5px] font-bold text-slate-500 mt-0.5">{h.city} · {h.categoryName} · index {Number(h.priceIndex).toFixed(2)}×</p>
                <p className="text-[11px] font-bold text-rose-800 mt-1.5 flex items-start gap-1"><span className="material-symbols-outlined text-[15px]">warning</span>{h.flagReason || 'Under review'}{h.flagSeverity ? ` (${h.flagSeverity})` : ''}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ HOSPITALS ------------------------------- */
function HospitalsTab({ onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name, priceIndex, emergency, verified, flagged, flagReason, flagSeverity }
  const [busy, setBusy] = useState(false);

  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(''), 3500); };

  const load = async () => {
    setLoading(true); setErr('');
    try { const res = await adminHospitals({}); setRows(res.data || []); }
    catch (e) { setErr(e?.response?.data?.message || 'Could not load hospitals'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const cities = useMemo(() => Array.from(new Set(rows.map((r) => r.city))).sort(), [rows]);
  const filtered = useMemo(() => {
    let out = rows;
    if (city) out = out.filter((r) => r.city === city);
    if (onlyFlagged) out = out.filter((r) => r.flagged);
    if (q.trim()) { const s = q.trim().toLowerCase(); out = out.filter((r) => `${r.name} ${r.city} ${r.categoryName}`.toLowerCase().includes(s)); }
    return out;
  }, [rows, city, onlyFlagged, q]);

  const openEdit = (h) => setEditing({
    id: h.id, name: h.name, priceIndex: h.priceIndex, emergency: !!h.emergency, verified: h.verified !== false,
    flagged: !!h.flagged, flagReason: h.flagReason || '', flagSeverity: h.flagSeverity || 'medium', hasOverride: !!h.hasOverride, basePriceIndex: h.basePriceIndex,
  });

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true); setErr('');
    try {
      const body = {
        priceIndex: Number(editing.priceIndex), emergency: !!editing.emergency, verified: !!editing.verified,
        flagged: !!editing.flagged, flagReason: editing.flagged ? editing.flagReason : '',
        flagSeverity: editing.flagged ? (editing.flagSeverity || 'medium') : '',
      };
      await adminUpdateHospital(editing.id, body);
      flash(`${editing.name} updated — overrides live hain aur audit log me record ho gaye.`);
      setEditing(null);
      await load();
      onChanged?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || 'Could not update hospital');
    } finally { setBusy(false); }
  };

  const resetOverride = async (h) => {
    if (!window.confirm(`Remove all admin overrides for ${h.name} and restore dataset defaults?`)) return;
    setBusy(true); setErr('');
    try {
      await adminResetHospital(h.id);
      flash(`${h.name}: overrides removed — dataset defaults restored.`);
      await load();
      onChanged?.();
    } catch (e) { setErr(e?.response?.data?.message || 'Could not reset override'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {notice && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-black text-emerald-800 flex items-center gap-2"><span className="material-symbols-outlined text-[17px]">check_circle</span>{notice}</div>}
      {err && <ErrorBox message={err} />}

      <div className="glass-card rounded-2xl p-4 flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[19px]">search</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search hospital, city or type…" className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
        </div>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none">
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 px-3 h-10 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-700 cursor-pointer">
          <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="w-4 h-4 accent-rose-600 rounded" /> Flagged only
        </label>
        <span className="h-10 px-3 rounded-xl bg-teal-50 border border-teal-200 text-xs font-black text-teal-800 flex items-center justify-center">{filtered.length} / {rows.length}</span>
      </div>

      {loading ? <div className="glass-card rounded-2xl p-6"><Spinner label="Loading hospitals…" /></div> : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Hospital</th>
                  <th className="px-4 py-3">Type / City</th>
                  <th className="px-4 py-3">Price index</th>
                  <th className="px-4 py-3">Flags &amp; status</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((h) => {
                  const cat = CATEGORY_STYLE[h.category] || CATEGORY_STYLE.private;
                  return (
                    <tr key={h.id} className={`bg-white ${h.flagged ? 'bg-rose-50/40' : ''}`}>
                      <td className="px-4 py-3 align-top">
                        <p className="text-xs font-black text-slate-900 leading-snug">{h.name}</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-0.5 font-mono">{h.id}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-black ${cat.cls}`}>{h.categoryName}</span>
                        <p className="text-[11px] font-bold text-slate-500 mt-1">{h.city}, {h.state}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="text-sm font-black text-slate-900">{Number(h.priceIndex).toFixed(2)}×</p>
                        {h.hasOverride
                          ? <p className="text-[10px] font-black text-violet-700">Override {h.basePriceIndex != null ? `(base ${Number(h.basePriceIndex).toFixed(2)}×)` : ''}</p>
                          : <p className="text-[10px] font-bold text-slate-400">Dataset default</p>}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap gap-1">
                          {h.emergency ? <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[9.5px] font-black">24×7 Emergency</span> : <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9.5px] font-black">No 24×7</span>}
                          {h.verified === false && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9.5px] font-black">Unverified</span>}
                          {h.flagged && <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9.5px] font-black">Flagged · {h.flagSeverity || 'medium'}</span>}
                        </div>
                        {h.flagged && h.flagReason && <p className="text-[10.5px] font-bold text-rose-700 mt-1 max-w-[220px]">{h.flagReason}</p>}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="text-xs font-black text-amber-700">★ {h.rating}</p>
                        <p className="text-[10px] font-bold text-slate-400">{h.reviews} reviews</p>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex flex-col gap-1.5 items-stretch">
                          <button onClick={() => openEdit(h)} className="h-8 px-3 rounded-lg bg-teal-700 text-white text-[11px] font-black hover:bg-teal-800 flex items-center justify-center gap-1"><span className="material-symbols-outlined text-[15px]">edit</span>Edit override</button>
                          {h.hasOverride && <button onClick={() => resetOverride(h)} disabled={busy} className="h-8 px-3 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-black hover:text-rose-700 hover:border-rose-300 flex items-center justify-center gap-1 disabled:opacity-50"><span className="material-symbols-outlined text-[15px]">restart_alt</span>Reset</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-xs font-semibold text-slate-500">No hospitals match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => { if (!busy) setEditing(null); }}>
          <div className="bg-white w-full sm:max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl shadow-glass overflow-hidden flex flex-col animate-fadeIn" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="min-w-0">
                <h3 className="font-heading font-black text-lg text-slate-900">Override hospital data</h3>
                <p className="text-[11px] font-bold text-slate-500 truncate">{editing.name}</p>
              </div>
              <button onClick={() => setEditing(null)} disabled={busy} className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 shrink-0"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>
            <form onSubmit={saveEdit} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Price index multiplier <span className="normal-case tracking-normal font-bold text-slate-400">(0.05 – 3.00; dataset default {editing.basePriceIndex != null ? `${Number(editing.basePriceIndex).toFixed(2)}×` : '—'})</span></label>
                <div className="flex items-center gap-3">
                  <input type="range" min={0.3} max={2.5} step={0.05} value={Number(editing.priceIndex) || 1} onChange={(e) => setEditing({ ...editing, priceIndex: e.target.value })} className="flex-1 accent-teal-700" />
                  <input type="number" min={0.05} max={3} step={0.01} value={editing.priceIndex} onChange={(e) => setEditing({ ...editing, priceIndex: e.target.value })} className="w-24 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-black text-right focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <p className="mt-1 text-[10.5px] font-semibold text-slate-400">Estimates is multiplier se scale hote hain (e.g. 0.80× = 20% sasta, 1.30× = 30% mehenga).</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { k: 'emergency', l: '24×7 Emergency', i: 'emergency' },
                  { k: 'verified', l: 'Verified data', i: 'verified' },
                  { k: 'flagged', l: 'Flag hospital', i: 'flag' },
                ].map((t) => (
                  <label key={t.k} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 cursor-pointer transition-all ${editing[t.k] ? (t.k === 'flagged' ? 'border-rose-400 bg-rose-50' : 'border-teal-500 bg-teal-50') : 'border-slate-200 bg-white'}`}>
                    <input type="checkbox" checked={!!editing[t.k]} onChange={(e) => setEditing({ ...editing, [t.k]: e.target.checked })} className="w-4 h-4 accent-teal-700 rounded" />
                    <span className="text-[11px] font-black text-slate-700 flex items-center gap-1"><span className="material-symbols-outlined text-[16px] text-teal-700">{t.i}</span>{t.l}</span>
                  </label>
                ))}
              </div>

              {editing.flagged && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 space-y-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-rose-700 mb-1">Flag reason (patients ko dikhega)</label>
                    <input value={editing.flagReason} onChange={(e) => setEditing({ ...editing, flagReason: e.target.value })} placeholder="e.g. Price discrepancy reported — under verification" className="w-full h-10 px-3 rounded-xl border border-rose-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-400/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-rose-700 mb-1">Severity</label>
                    <div className="flex gap-2">
                      {['low', 'medium', 'high'].map((s) => (
                        <button key={s} type="button" onClick={() => setEditing({ ...editing, flagSeverity: s })} className={`flex-1 h-9 rounded-lg border text-[11px] font-black capitalize ${editing.flagSeverity === s ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-rose-200 text-rose-700'}`}>{s}</button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[10.5px] font-semibold text-rose-800">Flagged hospitals patients ke liye warning ke saath dikhte hain aur unki nayi bookings block hoti hain.</p>
                </div>
              )}

              {err && <ErrorBox message={err} />}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setEditing(null)} disabled={busy} className="flex-1 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={busy} className="flex-[2] h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60">
                  {busy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">save</span>}
                  {busy ? 'Saving override…' : 'Save override'}
                </button>
              </div>
              <p className="text-[10px] font-semibold text-slate-400 text-center">Har override audit log me record hota hai. Reset se dataset default wapas aa jaate hain.</p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------- CLAIMS -------------------------------- */
function ClaimsTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  useEffect(() => {
    adminClaims().then((d) => { setRows(d || []); setLoading(false); })
      .catch((e) => { setErr(e?.response?.data?.message || 'Could not load claim checks'); setLoading(false); });
  }, []);

  if (loading) return <div className="glass-card rounded-2xl p-6"><Spinner label="Loading claim checks…" /></div>;
  if (err) return <ErrorBox message={err} />;
  if (!rows.length) return <div className="glass-card rounded-2xl p-8 text-center"><span className="material-symbols-outlined text-slate-400 text-[38px]">fact_check</span><p className="text-sm font-black text-slate-700 mt-1">No claim checks yet</p><p className="text-xs text-slate-500 font-medium mt-1">Patient jab Claim &amp; Bill Check use karega, results yahan audit ke liye dikhenge.</p></div>;

  return (
    <div className="space-y-3 animate-fadeIn">
      {rows.map((c) => {
        const v = VERDICT[c.verdict] || VERDICT.caution;
        return (
          <article key={c._id} className="glass-card rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full border text-[10.5px] font-black flex items-center gap-1 ${v.cls}`}><span className="material-symbols-outlined text-[14px]">{v.icon}</span>{v.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-black text-slate-600">Trust score {c.trustScore}/100</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-black text-slate-600">{c.flags?.length || 0} flag(s)</span>
              {c.method && <span className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-[10px] font-black text-violet-700">{c.method}{c.aiModel ? ` · ${c.aiModel}` : ''}</span>}
              <span className="ml-auto text-[10.5px] font-bold text-slate-400">{fmtDateTime(c.createdAt)}</span>
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 line-clamp-3">“{c.inputText}”</p>
            {c.explanation && <p className="mt-1.5 text-[11.5px] font-semibold text-slate-500 leading-relaxed">{c.explanation}</p>}
            {c.flags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {c.flags.map((f, i) => <span key={i} className={`px-2 py-0.5 rounded-full border text-[10px] font-black capitalize ${SEV_CLS[f.severity] || SEV_CLS.medium}`}>{String(f.type || '').replace(/_/g, ' ')} · {f.severity}</span>)}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

/* ------------------------------ ESTIMATES ------------------------------- */
function EstimatesTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  useEffect(() => {
    adminEstimates().then((d) => { setRows(d || []); setLoading(false); })
      .catch((e) => { setErr(e?.response?.data?.message || 'Could not load estimate logs'); setLoading(false); });
  }, []);

  if (loading) return <div className="glass-card rounded-2xl p-6"><Spinner label="Loading estimate logs…" /></div>;
  if (err) return <ErrorBox message={err} />;
  if (!rows.length) return <div className="glass-card rounded-2xl p-8 text-center"><span className="material-symbols-outlined text-slate-400 text-[38px]">calculate</span><p className="text-sm font-black text-slate-700 mt-1">No estimates logged yet</p><p className="text-xs text-slate-500 font-medium mt-1">Cost Estimator se generate hui estimates yahan transparency ke liye dikhti hain.</p></div>;

  return (
    <div className="glass-card rounded-2xl overflow-hidden animate-fadeIn">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left">
          <thead>
            <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Treatment</th>
              <th className="px-4 py-3">City / Facility</th>
              <th className="px-4 py-3">Room</th>
              <th className="px-4 py-3">Low – High</th>
              <th className="px-4 py-3">Mid</th>
              <th className="px-4 py-3">ML / Confidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r._id} className="bg-white">
                <td className="px-4 py-3 text-[11px] font-bold text-slate-500 whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <p className="text-xs font-black text-slate-900">{r.treatmentName || r.treatmentId}</p>
                  <p className="text-[10px] font-bold text-slate-400">{r.group || ''}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-xs font-bold text-slate-700">{r.city || r.cityId || '—'}</p>
                  <p className="text-[10px] font-bold text-slate-400">{r.hospitalName || r.hospitalCategory || ''}</p>
                </td>
                <td className="px-4 py-3 text-[11px] font-bold text-slate-600 capitalize">{String(r.roomCategory || '—').replace('_', ' ')}</td>
                <td className="px-4 py-3 text-[11px] font-bold text-slate-700 whitespace-nowrap">{inr(r.low)} – {inr(r.high)}</td>
                <td className="px-4 py-3 text-xs font-black text-teal-800 whitespace-nowrap">{inr(r.mid)}</td>
                <td className="px-4 py-3">
                  {r.mlPrediction != null ? <span className="text-[11px] font-black text-violet-700">{inr(r.mlPrediction)}</span> : <span className="text-[11px] font-bold text-slate-400">—</span>}
                  {r.confidence && <span className="block text-[10px] font-bold text-slate-400 capitalize">{r.confidence}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------- AUDIT --------------------------------- */
function AuditTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    adminAudit().then((d) => { setRows(d || []); setLoading(false); })
      .catch((e) => { setErr(e?.response?.data?.message || 'Could not load audit trail'); setLoading(false); });
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return rows;
    const s = q.trim().toLowerCase();
    return rows.filter((r) => `${r.action} ${r.actorRole || ''} ${r.actorName || ''} ${r.entity || ''} ${r.entityId || ''}`.toLowerCase().includes(s));
  }, [rows, q]);

  if (loading) return <div className="glass-card rounded-2xl p-6"><Spinner label="Loading audit trail…" /></div>;
  if (err) return <ErrorBox message={err} />;

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[19px]">search</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action, role, entity…" className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
        </div>
        <span className="text-[11px] font-black text-slate-500">{filtered.length} of {rows.length} events · latest 80</span>
      </div>
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => (
                <tr key={a._id} className="bg-white">
                  <td className="px-4 py-2.5 text-[11px] font-bold text-slate-500 whitespace-nowrap">{fmtDateTime(a.createdAt)}</td>
                  <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-[10.5px] font-black text-teal-800 font-mono">{a.action}</span></td>
                  <td className="px-4 py-2.5 text-[11px] font-bold text-slate-700">{a.actorRole || 'system'}{a.actorName ? ` · ${a.actorName}` : ''}</td>
                  <td className="px-4 py-2.5 text-[11px] font-bold text-slate-600">{a.entity || '—'}<span className="block text-[10px] font-mono text-slate-400">{a.entityId || ''}</span></td>
                  <td className="px-4 py-2.5 text-[10.5px] font-mono text-slate-500 max-w-[320px] truncate" title={a.meta ? JSON.stringify(a.meta) : ''}>{a.meta && Object.keys(a.meta).length ? JSON.stringify(a.meta) : '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-xs font-semibold text-slate-500">No audit events match this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
