import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageShell from '../../components/navigator/PageShell';
import { useAuth } from '../../context/AuthContext';
import { getPlans, getProfile, getMyBookings, inr, fmtDate, daysFromNow } from '../../services/navigator';

const MODULES = [
  { to: '/patient/assistant', icon: 'smart_toy', title: 'AI Health Assistant', desc: 'Symptoms → right specialist, urgency & next steps. Hindi / English.', badge: 'AI Triage', border: 'border-teal-300 hover:border-teal-500', iconBg: 'bg-teal-50 text-teal-700', pill: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-600' },
  { to: '/patient/estimator', icon: 'calculate', title: 'Cost Estimator', desc: 'Itemised treatment cost range with confidence & data sources.', badge: 'Itemised', border: 'border-sky-300 hover:border-sky-500', iconBg: 'bg-sky-50 text-sky-700', pill: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-600' },
  { to: '/patient/find-care', icon: 'local_hospital', title: 'Find Care', desc: 'Map-based hospital & doctor discovery with smart filters.', badge: 'Map Search', border: 'border-indigo-300 hover:border-indigo-500', iconBg: 'bg-indigo-50 text-indigo-700', pill: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-600' },
  { to: '/patient/compare', icon: 'compare_arrows', title: 'Compare Hospitals', desc: 'Side-by-side costs, ranking & reasons for the recommendation.', badge: 'Side-by-side', border: 'border-violet-300 hover:border-violet-500', iconBg: 'bg-violet-50 text-violet-700', pill: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-600' },
  { to: '/patient/plans', icon: 'event_note', title: 'My Healthcare Plans', desc: 'Budget, expenses, reminders & AI care journey planner.', badge: 'Budget & AI', border: 'border-amber-300 hover:border-amber-500', iconBg: 'bg-amber-50 text-amber-700', pill: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-600' },
  { to: '/patient/reports', icon: 'lab_profile', title: 'Report Analyzer', desc: 'Upload a photo or paste report text — get a simple summary and questions for your doctor.', badge: 'OCR Summary', border: 'border-emerald-300 hover:border-emerald-500', iconBg: 'bg-emerald-50 text-emerald-700', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600' },
  { to: '/patient/claim-check', icon: 'fact_check', title: 'Claim / Bill Check', desc: 'Detect misleading health claims, ads & suspicious bills.', badge: 'Bill Audit', border: 'border-rose-300 hover:border-rose-500', iconBg: 'bg-rose-50 text-rose-700', pill: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-600' },
  { to: '/patient/emergency', icon: 'emergency', title: 'Emergency Care', desc: 'Nearest 24×7 emergency hospitals, one-tap call & directions.', badge: '24×7 Live', border: 'border-red-300 hover:border-red-500', iconBg: 'bg-red-50 text-red-700', pill: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-600' },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState({ data: [], summary: null });
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([getPlans(), getProfile(), getMyBookings()]).then(([p, pr, b]) => {
      if (!alive) return;
      if (p.status === 'fulfilled') setPlans({ data: p.value.data || [], summary: p.value.summary });
      if (pr.status === 'fulfilled') setProfile(pr.value);
      if (b.status === 'fulfilled') setBookings((b.value.data || []).filter((x) => x.status !== 'cancelled').slice(0, 4));
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const s = plans.summary || {};
  const activePlans = plans.data.filter((p) => p.status === 'active');
  const reminders = s.upcomingReminders || [];
  const nextBooking = bookings.find((b) => ['scheduled', 'confirmed'].includes(b.status) && daysFromNow(b.date) >= 0);

  const stats = [
    { label: 'Active plans', value: loading ? '—' : activePlans.length, icon: 'event_note', cls: 'text-teal-700 bg-teal-50 border-teal-200' },
    { label: 'Upcoming reminders', value: loading ? '—' : reminders.length, icon: 'notifications_active', cls: 'text-amber-700 bg-amber-50 border-amber-200' },
    { label: 'Budget tracked', value: loading ? '—' : inr(s.totalBudget || 0), icon: 'savings', cls: 'text-sky-700 bg-sky-50 border-sky-200' },
    { label: 'Spent so far', value: loading ? '—' : inr(s.totalActual || 0), icon: 'payments', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  ];

  return (
    <PageShell>
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-50 via-teal-50/50 to-emerald-50/40 border border-slate-200/90 text-slate-900 p-4 sm:p-5 shadow-sm">
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1">
            <span className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 text-teal-800 px-2.5 py-0.5 rounded-full shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Smart Healthcare Navigator
            </span>
            <h1 className="font-heading font-black text-2xl sm:text-3xl mt-2 leading-tight text-slate-900">
              Hello, <span className="text-teal-700">{user?.name?.split(' ')[0] || 'Patient'}</span> 👋
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm font-medium mt-1 max-w-2xl leading-relaxed">
              Find the right hospital, understand treatment costs upfront, and track your treatment plan against your budget — all in one place.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {stats.map((st) => (
                <div key={st.label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs text-xs">
                  <span className={`material-symbols-outlined text-[16px] ${st.cls.split(' ')[0]}`}>{st.icon}</span>
                  <span className="text-slate-500 font-semibold">{st.label}:</span>
                  <span className="font-black text-slate-900">{st.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
            <Link to="/patient/assistant" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-teal-800 transition-all shadow-sm">
              <span className="material-symbols-outlined text-[17px]">smart_toy</span> Ask AI Assistant
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
            <div className="flex gap-2">
              <Link to="/patient/estimator" className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-all">
                <span className="material-symbols-outlined text-[16px] text-teal-700">calculate</span> Estimate
              </Link>
              <Link to="/patient/find-care" className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-all">
                <span className="material-symbols-outlined text-[16px] text-teal-700">local_hospital</span> Find Care
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Emergency strip */}
      <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-2 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex items-center gap-2 text-rose-800 text-xs sm:text-sm font-bold">
          <span className="material-symbols-outlined text-rose-600 text-[18px]">emergency</span>
          Medical emergency? Call 108 / 112 immediately or find the nearest 24×7 emergency hospital.
        </div>
        <Link to="/patient/emergency" className="shrink-0 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700 flex items-center gap-1.5 self-start sm:self-auto">
          <span className="material-symbols-outlined text-[15px]">near_me</span> Emergency Finder
        </Link>
      </div>

      {/* Modules */}
      <section className="mt-5">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">apps</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-black text-lg text-slate-900">What would you like to do?</h2>
              <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[11px] font-bold">Fast Access</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {MODULES.map((m) => (
            <Link key={m.to} to={m.to} className={`group bg-white rounded-2xl p-4 border-2 ${m.border} transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between`}>
              <div>
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-xl ${m.iconBg} flex items-center justify-center`}>
                    <span className="material-symbols-outlined text-[21px]">{m.icon}</span>
                  </div>
                  <div className={`w-8 h-8 rounded-full ${m.iconBg} flex items-center justify-center transition-transform group-hover:translate-x-0.5`}>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </div>
                </div>
                <h3 className="font-heading font-black text-sm sm:text-base text-slate-900 mt-3">
                  {m.title}
                </h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed mt-1">{m.desc}</p>
              </div>
              <div className="mt-3 pt-0.5">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${m.pill}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                  {m.badge}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Plans + reminders */}
      <section className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-teal-700">event_note</span> Active Healthcare Plans
            </h2>
            <Link to="/patient/plans" className="text-xs font-black text-teal-700 hover:underline flex items-center gap-1">
              View all <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </Link>
          </div>
          {loading ? (
            <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
          ) : activePlans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center">
              <span className="material-symbols-outlined text-slate-400 text-[34px]">add_task</span>
              <p className="text-sm font-black text-slate-700 mt-1">No healthcare plan yet</p>
              <p className="text-xs text-slate-500 font-medium mt-1">Start with a cost estimate and add it to a plan to track budget, expenses and reminders.</p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                <Link to="/patient/estimator" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800">Estimate a treatment</Link>
                <Link to="/patient/plans" className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50">Create manually</Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {activePlans.slice(0, 3).map((p) => {
                const t = p.totals || {};
                const spentPct = p.budget ? Math.min(100, Math.round(((t.actual || 0) / p.budget) * 100)) : 0;
                return (
                  <button key={p._id} onClick={() => navigate('/patient/plans', { state: { planId: p._id } })} className="w-full text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-all">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-black text-sm text-slate-900">{p.title}</p>
                        <p className="text-[11px] text-slate-500 font-bold mt-0.5">
                          {p.hospitalName || p.city || 'Hospital not selected'} {p.targetDate ? `· Target ${fmtDate(p.targetDate)}` : ''}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-black uppercase">{t.done || 0}/{t.total || 0} done</span>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500" style={{ width: `${spentPct}%` }} />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[11px] font-bold text-slate-500">
                      <span>Spent {inr(t.actual || 0)} of budget {inr(p.budget || 0)}</span>
                      <span>{spentPct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-amber-600">notifications_active</span> Upcoming
          </h2>
          {nextBooking && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 mb-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-sky-700">Next appointment</p>
              <p className="text-sm font-black text-slate-900 mt-1">{nextBooking.doctorName} · {nextBooking.specialty}</p>
              <p className="text-[11px] font-bold text-slate-600 mt-0.5">{fmtDate(nextBooking.date)} at {nextBooking.timeSlot} · {nextBooking.hospitalName}</p>
              <span className={`inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${nextBooking.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600 border border-slate-200'}`}>{nextBooking.status}</span>
            </div>
          )}
          {reminders.length === 0 && !nextBooking ? (
            <p className="text-xs text-slate-500 font-medium">No reminders yet. Create a plan with a target date to get test, visit and follow-up reminders.</p>
          ) : (
            <ul className="space-y-2">
              {reminders.slice(0, 5).map((r) => (
                <li key={r._id} className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${r.overdue ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}>
                  <span className={`material-symbols-outlined text-[18px] mt-0.5 ${r.overdue ? 'text-rose-600' : 'text-amber-600'}`}>{r.overdue ? 'notification_important' : 'event'}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-800 leading-snug">{r.text}</p>
                    <p className={`text-[10px] font-bold mt-0.5 ${r.overdue ? 'text-rose-600' : 'text-slate-500'}`}>{fmtDate(r.date)}{r.overdue ? ' · Overdue' : ''} · {r.planTitle}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Privacy note */}
      {profile && !profile.consent?.given && (
        <div className="mt-6 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
          <p className="text-xs font-bold text-teal-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">shield</span>
            Give consent in your Health Profile to personalise estimates with your age and health conditions.
          </p>
          <Link to="/patient/profile" className="shrink-0 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 self-start sm:self-auto">Open Health Profile</Link>
        </div>
      )}
    </PageShell>
  );
}
