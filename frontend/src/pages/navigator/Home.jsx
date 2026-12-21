import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageShell from '../../components/navigator/PageShell';
import { useAuth } from '../../context/AuthContext';
import { getPlans, getProfile, getMyBookings, inr, fmtDate, daysFromNow } from '../../services/navigator';

const MODULES = [
  { to: '/patient/assistant', icon: 'smart_toy', title: 'AI Health Assistant', desc: 'Symptoms → right specialist, urgency & next steps. Hindi / English.', tint: 'from-teal-600 to-emerald-500' },
  { to: '/patient/estimator', icon: 'calculate', title: 'Cost Estimator', desc: 'Itemised treatment cost range with confidence & data sources.', tint: 'from-sky-600 to-cyan-500' },
  { to: '/patient/find-care', icon: 'local_hospital', title: 'Find Care', desc: 'Map-based hospital & doctor discovery with smart filters.', tint: 'from-indigo-600 to-blue-500' },
  { to: '/patient/compare', icon: 'compare_arrows', title: 'Compare Hospitals', desc: 'Side-by-side costs, ranking & reasons for the recommendation.', tint: 'from-violet-600 to-fuchsia-500' },
  { to: '/patient/plans', icon: 'event_note', title: 'My Healthcare Plans', desc: 'Budget, expenses, reminders & AI care journey planner.', tint: 'from-amber-500 to-orange-500' },
  { to: '/patient/reports', icon: 'lab_profile', title: 'Report Analyzer', desc: 'Upload a photo or paste report text — get a simple summary and questions for your doctor.', tint: 'from-emerald-600 to-teal-500' },
  { to: '/patient/claim-check', icon: 'fact_check', title: 'Claim / Bill Check', desc: 'Detect misleading health claims, ads & suspicious bills.', tint: 'from-rose-600 to-pink-500' },
  { to: '/patient/emergency', icon: 'emergency', title: 'Emergency Care', desc: 'Nearest 24×7 emergency hospitals, one-tap call & directions.', tint: 'from-red-600 to-rose-500' },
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
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-6 sm:p-8 shadow-glass">
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute right-24 bottom-0 w-40 h-40 rounded-full bg-emerald-300/20 blur-xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
          <div className="flex-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-white/15 border border-white/20 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" /> Smart Healthcare Navigator
            </span>
            <h1 className="font-heading font-black text-2xl sm:text-4xl mt-3 leading-tight">
              Hello, {user?.name?.split(' ')[0] || 'there'} 👋
            </h1>
            <p className="text-teal-50/90 text-sm sm:text-base font-medium mt-2 max-w-2xl">
              Find the right hospital, understand treatment costs upfront, and track your treatment plan against your budget — all in one place.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <Link to="/patient/assistant" className="px-4 py-2.5 rounded-xl bg-white text-teal-800 text-xs font-black flex items-center gap-1.5 hover:bg-teal-50 transition-all shadow-sm">
                <span className="material-symbols-outlined text-[18px]">smart_toy</span> Ask AI Assistant
              </Link>
              <Link to="/patient/estimator" className="px-4 py-2.5 rounded-xl bg-teal-900/40 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 hover:bg-teal-900/60 transition-all">
                <span className="material-symbols-outlined text-[18px]">calculate</span> Estimate Treatment Cost
              </Link>
              <Link to="/patient/find-care" className="px-4 py-2.5 rounded-xl bg-teal-900/40 border border-white/25 text-white text-xs font-black flex items-center gap-1.5 hover:bg-teal-900/60 transition-all">
                <span className="material-symbols-outlined text-[18px]">local_hospital</span> Find Care Near Me
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-[380px]">
            {stats.map((st) => (
              <div key={st.label} className="rounded-2xl bg-white/12 border border-white/20 backdrop-blur p-3.5">
                <div className="flex items-center gap-2 text-teal-50/80 text-[10px] font-black uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[16px]">{st.icon}</span>{st.label}
                </div>
                <div className="font-heading font-black text-xl mt-1 truncate">{st.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Emergency strip */}
      <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex items-center gap-2.5 text-rose-800 text-sm font-bold">
          <span className="material-symbols-outlined text-rose-600">emergency</span>
          Medical emergency? Call 108 / 112 immediately or find the nearest 24×7 emergency hospital.
        </div>
        <Link to="/patient/emergency" className="shrink-0 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700 flex items-center gap-1.5 self-start sm:self-auto">
          <span className="material-symbols-outlined text-[16px]">near_me</span> Emergency Finder
        </Link>
      </div>

      {/* Modules */}
      <section className="mt-8">
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="font-heading font-black text-xl text-slate-900">What would you like to do?</h2>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">Eight tools to navigate care and costs with confidence.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MODULES.map((m) => (
            <Link key={m.to} to={m.to} className="group glass-card rounded-2xl p-5 card-lift hover:border-teal-300 flex flex-col">
              <div className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${m.tint} text-white flex items-center justify-center shadow-md`}>
                <span className="material-symbols-outlined text-[23px]">{m.icon}</span>
              </div>
              <h3 className="font-heading font-black text-[15px] text-slate-900 mt-3.5 flex items-center gap-1.5">
                {m.title}
                <span className="material-symbols-outlined text-[16px] text-teal-600 opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-0.5">arrow_forward</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed mt-1.5">{m.desc}</p>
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
