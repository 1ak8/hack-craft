import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import LanguageSelector from '../../components/LanguageSelector';
import {
  adminOverview, adminHospitals, adminUpdateHospital, adminResetHospital,
  adminClaims, adminAudit, adminEstimates, adminReviews, adminModerateReview,
  inr, inrShort, fmtDateTime, fmtDate,
} from '../../services/navigator';
import { CATEGORY_STYLE, VERDICT } from '../../components/navigator/ui';

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'hospitals', label: 'Hospitals & Overrides', icon: 'local_hospital' },
  { id: 'reviews', label: 'Review Integrity', icon: 'reviews' },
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

function AdminTopBar({ user, tab, setTab, onLogout }) {
  const [open, setOpen] = useState(false);

  const navCls = (active) => `px-3 py-2 font-bold text-sm rounded-xl transition-all duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
    active
      ? 'bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-sm shadow-teal-700/25'
      : 'text-slate-700 hover:text-teal-950 hover:bg-teal-50/80'
  }`;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 w-full">
      <div className="w-full px-3 sm:px-4 lg:px-6 xl:px-8 flex items-center gap-2 h-[68px]">
        {/* Brand — exact match to PatientNavbar & Auth */}
        <button type="button" onClick={() => { setTab('overview'); setOpen(false); }} className="flex items-center gap-2.5 shrink-0 group text-left cursor-pointer">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 via-teal-600 to-emerald-500 p-0.5 shadow-md shadow-teal-700/20 flex items-center justify-center shrink-0">
            <img src="/images/logo-transparent.png" alt="SehatSaarthi" className="w-full h-full rounded-[10px] object-cover notranslate bg-white" translate="no" />
          </div>
          <div className="flex flex-col">
            <span className="font-brand font-black text-slate-900 tracking-tight text-[20px] leading-none group-hover:text-teal-700 transition-colors notranslate" translate="no">SehatSaarthi</span>
            <span className="text-[8.5px] uppercase font-black tracking-wider text-teal-800 mt-0.5 hidden sm:block">Admin · Cost Intelligence</span>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="hidden lg:flex items-center justify-center gap-1 xl:gap-1.5 flex-1 min-w-0 overflow-x-auto scrollbar-hide px-2">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={navCls(tab === t.id)}>
              <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        {/* Right Controls — matching PatientNavbar */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="hidden sm:block"><LanguageSelector /></div>
          <a className="h-9 px-2.5 flex items-center gap-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black rounded-xl hover:bg-rose-100 transition-all" href="tel:108" title="Emergency Ambulance">
            <span className="material-symbols-outlined text-rose-600 text-[17px] animate-pulse">call</span>
            <span className="font-mono">108</span>
          </a>
          <button onClick={() => { if (window.confirm('Sign out of SehatSaarthi?')) onLogout(); }} className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 border border-slate-200 items-center justify-center transition-all" title="Sign Out">
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
          <button onClick={() => setOpen((v) => !v)} className="lg:hidden w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center" aria-label="Menu">
            <span className="material-symbols-outlined text-[20px]">{open ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="lg:hidden bg-white border-t border-slate-100 shadow-glass max-h-[calc(100vh-68px)] overflow-y-auto animate-fadeIn">
          <div className="p-4 grid grid-cols-2 gap-2">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => { setTab(t.id); setOpen(false); }} className={`flex items-center gap-2 px-3 py-3 rounded-xl text-sm font-bold text-left border ${tab === t.id ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
          <div className="px-4 pb-4 flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-500 truncate">{user?.name || 'Admin'}</div>
            <button onClick={() => { if (window.confirm('Sign out?')) onLogout(); }} className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">logout</span> Sign out
            </button>
          </div>
        </div>
      )}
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
      <AdminTopBar user={user} tab={tab} setTab={setTab} onLogout={logout} />
      <main className="pt-[68px]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-6">
          {/* Light Hero Banner matching Patient Home */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-50 via-teal-50/50 to-emerald-50/40 border border-slate-200/90 text-slate-900 p-5 sm:p-6 shadow-sm mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1">
                <span className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 text-teal-800 px-3 py-1 rounded-full shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Cost Intelligence Governance
                </span>
                <h1 className="font-heading font-black text-2xl sm:text-3xl mt-3 leading-tight text-slate-900">
                  Cost Intelligence <span className="text-teal-700">Console</span>
                </h1>
                <p className="text-slate-600 text-sm font-medium mt-1.5 max-w-3xl leading-relaxed">
                  Pricing governance, hospital verification, ML model health, fraud-check logs and privacy audit trail — all in one place.
                </p>
              </div>
              <button onClick={loadOverview} disabled={ovLoading} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-50 flex items-center gap-1.5 self-start lg:self-auto shadow-2xs">
                <span className="material-symbols-outlined text-[18px] text-teal-700">{ovLoading ? 'progress_activity' : 'refresh'}</span>Refresh data
              </button>
            </div>
          </section>

          {tab === 'overview' && <OverviewTab data={overview} loading={ovLoading} err={ovErr} onRetry={loadOverview} onJump={setTab} />}
          {tab === 'hospitals' && <HospitalsTab onChanged={loadOverview} />}
          {tab === 'reviews' && <ReviewsTab />}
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
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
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
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">{s.i}</span>{s.l}</p>
            <p className={`font-heading font-black text-2xl sm:text-3xl mt-1.5 ${s.c}`}>{s.v ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* ML model card */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white rounded-3xl border-2 border-violet-200 overflow-hidden">
            <div className="bg-gradient-to-br from-slate-50 via-violet-50/50 to-indigo-50/30 border-b border-violet-100 p-5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-violet-200 text-xs font-bold text-violet-800">
                <span className="material-symbols-outlined text-[15px]">memory</span> ML cost prediction model
              </span>
              <h2 className="font-heading font-black text-xl text-slate-900 mt-2">{ml?.algorithm || 'Gradient Boosting Regressor'}</h2>
              <p className="text-xs font-semibold text-slate-500 mt-1">{ml ? `Trained ${fmtDate(ml.trainedAt)} · served from exported JSON trees in Node.js` : 'Model not loaded'}</p>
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
                      <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">{x.i}</span>{x.l}</p>
                      <p className="font-heading font-black text-lg text-violet-950 mt-0.5">{x.v}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600 leading-relaxed">6,000 synthetic samples were generated by the pricing engine, trained in Python scikit-learn, and the decision trees are exported to JSON for inference in Node.</p>
                {ml.samples && <p className="mt-1.5 text-xs font-semibold text-slate-400">Training samples: {ml.samples}{ml.trees ? ` · Trees: ${ml.trees} · Max depth: ${ml.maxDepth ?? '—'}` : ''}</p>}
              </div>
            ) : <div className="p-5 text-sm font-medium text-slate-500">The ML model file did not load — the rule-based pricing engine is being used.</div>}
          </div>

          {/* Dataset */}
          <div className="glass-card rounded-2xl p-5 flex-1 flex flex-col justify-between">
            <div>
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
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{x.l}</p>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-400 leading-relaxed">Synthetic, anonymised reference dataset inspired by public cost benchmarks (CGHS / PM-JAY rate patterns). All estimates are indicative.</p>
          </div>
        </section>

        {/* Top treatments / cities */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-teal-700">leaderboard</span> Most estimated treatments</h3>
            {(!data.topTreatments || data.topTreatments.length === 0) ? <p className="text-xs font-semibold text-slate-500 py-3">No estimates have been logged yet.</p> : (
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
            {(!data.topCities || data.topCities.length === 0) ? <p className="text-xs font-semibold text-slate-500 py-3">No estimates have been logged yet.</p> : (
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
        {(!data.flaggedHospitals || data.flaggedHospitals.length === 0) ? <p className="text-xs font-semibold text-slate-500">No hospitals are flagged. From the Hospitals tab you can override the price index, emergency status or flag.</p> : (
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
      flash(`${editing.name} updated — overrides are live and have been recorded in the audit log.`);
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
                <p className="mt-1 text-[10.5px] font-semibold text-slate-400">Estimates are scaled by this multiplier (e.g. 0.80× = 20% cheaper, 1.30× = 30% costlier).</p>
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
                    <label className="block text-[10px] font-black uppercase tracking-wider text-rose-700 mb-1">Flag reason (visible to patients)</label>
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
                  <p className="text-[10.5px] font-semibold text-rose-800">Flagged hospitals are shown to patients with a warning, and their new bookings are blocked.</p>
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
              <p className="text-[10px] font-semibold text-slate-400 text-center">Every override is recorded in the audit log. Reset restores the dataset defaults.</p>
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
  if (!rows.length) return <div className="glass-card rounded-2xl p-8 text-center"><span className="material-symbols-outlined text-slate-400 text-[38px]">fact_check</span><p className="text-sm font-black text-slate-700 mt-1">No claim checks yet</p><p className="text-xs text-slate-500 font-medium mt-1">When a patient uses Claim &amp; Bill Check, the results appear here for audit.</p></div>;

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
  if (!rows.length) return <div className="glass-card rounded-2xl p-8 text-center"><span className="material-symbols-outlined text-slate-400 text-[38px]">calculate</span><p className="text-sm font-black text-slate-700 mt-1">No estimates logged yet</p><p className="text-xs text-slate-500 font-medium mt-1">Estimates generated by the Cost Estimator appear here for transparency.</p></div>;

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

/* --------------------- ML5: REVIEW INTEGRITY QUEUE ---------------------- */
function ReviewsTab() {
  const [filter, setFilter] = useState('flagged');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async (f = filter) => {
    setLoading(true); setErr('');
    try {
      const res = await adminReviews(f);
      setRows(res.data || []);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not load review queue');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(filter); /* eslint-disable-next-line */ }, [filter]);

  const act = async (id, action) => {
    setBusyId(id);
    try {
      await adminModerateReview(id, action, `Moderator action: ${action}`);
      await load(filter);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Moderation action failed');
    } finally { setBusyId(''); }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'flagged', label: 'Flagged Queue' },
            { id: 'appeals', label: 'Pending Appeals' },
            { id: 'hidden', label: 'Hidden Reviews' },
            { id: 'all', label: 'All Reviews' },
          ].map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${filter === f.id ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300'}`}>
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">Anomaly scores prioritize review — never auto-delete or penalize public ratings without moderation.</span>
      </div>

      {err && <ErrorBox message={err} onRetry={() => load(filter)} />}
      {loading ? <div className="glass-card rounded-2xl p-6"><Spinner label="Loading review queue…" /></div> : rows.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <span className="material-symbols-outlined text-teal-700 text-[38px]">verified</span>
          <p className="text-base font-black text-slate-800 mt-2">No reviews in this queue</p>
          <p className="text-sm text-slate-500 font-medium mt-1">Flagged reviews, user reports, and author appeals appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r._id} className="glass-card rounded-2xl p-5 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">{r.rating} ★</span>
                  <span className="text-sm font-black text-slate-900">{r.hospitalName || r.hospitalId}</span>
                  <span className="text-xs font-semibold text-slate-500">by {r.authorName} · Rev #{r.revision}</span>
                  <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${r.status === 'published' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>{r.status}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-xs font-bold text-violet-800">
                    Priority {r.screening?.anomalyScore ?? 0}/100
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-400">{fmtDateTime(r.createdAt)}</span>
              </div>

              {r.title && <p className="text-sm font-bold text-slate-900">{r.title}</p>}
              <p className="text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3">{r.comment}</p>

              {r.screening?.reasons?.length > 0 && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs font-semibold text-amber-900 space-y-1">
                  <p className="font-bold">Screening signals ({r.screening.method}):</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {r.screening.reasons.map((rs, i) => <li key={i}>{rs}</li>)}
                  </ul>
                  {r.screening.matchedExcerpt && <p className="italic text-amber-800 mt-1">Matched excerpt: “{r.screening.matchedExcerpt}”</p>}
                </div>
              )}

              {r.appeal?.status === 'pending' && (
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs font-semibold text-sky-900">
                  <b>Author Appeal:</b> {r.appeal.reason}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button disabled={busyId === r._id} onClick={() => act(r._id, 'dismiss')} className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  Dismiss Flag (Keep Published)
                </button>
                {r.status !== 'hidden' ? (
                  <button disabled={busyId === r._id} onClick={() => act(r._id, 'hide')} className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700">
                    Hide Review
                  </button>
                ) : (
                  <button disabled={busyId === r._id} onClick={() => act(r._id, 'restore')} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                    Restore / Approve Appeal
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
