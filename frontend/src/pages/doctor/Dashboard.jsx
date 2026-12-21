import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import LanguageSelector from '../../components/LanguageSelector';
import {
  getDoctorProfile, saveDoctorProfile, getMyBookings, updateBooking, inr, fmtDate, daysFromNow,
} from '../../services/navigator';

const STATUS_STYLE = {
  scheduled: { cls: 'bg-sky-50 text-sky-800 border-sky-200', label: 'Scheduled', icon: 'schedule' },
  confirmed: { cls: 'bg-teal-50 text-teal-800 border-teal-200', label: 'Confirmed', icon: 'event_available' },
  completed: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed', icon: 'check_circle' },
  cancelled: { cls: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Cancelled', icon: 'cancel' },
};
const FILTERS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'scheduled', label: 'Requests' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' },
];

const DOC_TABS = [
  { id: 'appointments', label: 'Appointments', icon: 'calendar_month' },
  { id: 'profile', label: 'My Public Profile', icon: 'badge' },
];

function DoctorTopBar({ user, tab, setTab, pendingCount, onLogout }) {
  const [open, setOpen] = useState(false);

  const navCls = (active) => `px-3.5 py-2 font-bold text-sm rounded-xl transition-all duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
    active
      ? 'bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-sm shadow-teal-700/25'
      : 'text-slate-700 hover:text-teal-950 hover:bg-teal-50/80'
  }`;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 w-full">
      <div className="w-full px-3 sm:px-4 lg:px-6 xl:px-8 flex items-center gap-2 h-[68px]">
        {/* Brand — exact match to PatientNavbar & Auth */}
        <button type="button" onClick={() => { setTab('appointments'); setOpen(false); }} className="flex items-center gap-2.5 shrink-0 group text-left cursor-pointer">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 via-teal-600 to-emerald-500 p-0.5 shadow-md shadow-teal-700/20 flex items-center justify-center shrink-0">
            <img src="/images/logo-transparent.png" alt="SehatSaarthi" className="w-full h-full rounded-[10px] object-cover notranslate bg-white" translate="no" />
          </div>
          <div className="flex flex-col">
            <span className="font-brand font-black text-slate-900 tracking-tight text-[20px] leading-none group-hover:text-teal-700 transition-colors notranslate" translate="no">SehatSaarthi</span>
            <span className="text-[8.5px] uppercase font-black tracking-wider text-teal-800 mt-0.5 hidden sm:block">Doctor Desk · Navigator</span>
          </div>
        </button>

        {/* Center Nav Tabs */}
        <nav className="hidden lg:flex items-center justify-center gap-1.5 xl:gap-2 flex-1 min-w-0 overflow-x-auto scrollbar-hide px-2">
          {DOC_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)} className={navCls(active)}>
                <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
                <span>{t.label}</span>
                {t.id === 'appointments' && pendingCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-black ${active ? 'bg-amber-400 text-amber-950' : 'bg-amber-100 text-amber-800'}`}>
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls — matching PatientNavbar */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="hidden sm:block"><LanguageSelector /></div>
          <a className="h-9 px-2.5 flex items-center gap-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black rounded-xl hover:bg-rose-100 transition-all" href="tel:108" title="Emergency Ambulance">
            <span className="material-symbols-outlined text-rose-600 text-[17px] animate-pulse">call</span>
            <span className="font-mono">108</span>
          </a>
          <button onClick={onLogout} className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 border border-slate-200 items-center justify-center transition-all" title="Sign Out">
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
          <button onClick={() => setOpen((v) => !v)} className="lg:hidden w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center" aria-label="Menu">
            <span className="material-symbols-outlined text-[20px]">{open ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="lg:hidden bg-white border-t border-slate-100 shadow-glass animate-fadeIn">
          <div className="p-4 grid grid-cols-2 gap-2">
            {DOC_TABS.map((t) => (
              <button key={t.id} onClick={() => { setTab(t.id); setOpen(false); }} className={`flex items-center gap-2 px-3 py-3 rounded-xl text-sm font-bold text-left border ${tab === t.id ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
          <div className="px-4 pb-4 flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-500 truncate">{user?.name || 'Doctor'}</div>
            <button onClick={onLogout} className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">logout</span> Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('appointments');
  const [profile, setProfile] = useState(null);
  const [profileErr, setProfileErr] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);

  const [form, setForm] = useState({ fee: '', days: '', slots: '', bio: '', teleconsult: true });
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const [bookings, setBookings] = useState([]);
  const [bookErr, setBookErr] = useState('');
  const [bookLoading, setBookLoading] = useState(true);
  const [filter, setFilter] = useState('upcoming');
  const [rowBusy, setRowBusy] = useState('');

  const loadProfile = async () => {
    setProfileLoading(true); setProfileErr('');
    try {
      const p = await getDoctorProfile();
      setProfile(p);
      setForm({
        fee: p.fee ?? '', days: p.days || '', slots: (p.slots || []).join(', '),
        bio: p.bio || '', teleconsult: p.teleconsult !== false,
      });
    } catch (e) {
      setProfileErr(e?.response?.data?.message || 'Could not load your doctor profile');
    } finally { setProfileLoading(false); }
  };

  const loadBookings = async () => {
    setBookLoading(true); setBookErr('');
    try {
      const res = await getMyBookings();
      setBookings(res.data || []);
    } catch (e) {
      setBookErr(e?.response?.data?.message || 'Could not load appointments');
    } finally { setBookLoading(false); }
  };

  useEffect(() => { loadProfile(); loadBookings(); }, []);

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaveBusy(true); setSaveMsg(''); setSaveErr('');
    try {
      await saveDoctorProfile({
        fee: Number(form.fee) || 0, days: form.days,
        slots: form.slots.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10),
        bio: form.bio, teleconsult: !!form.teleconsult,
      });
      setSaveMsg('Profile updated — patients will see the new fee, days and slots immediately.');
      setTimeout(() => setSaveMsg(''), 4000);
      loadProfile();
    } catch (e2) {
      setSaveErr(e2?.response?.data?.message || 'Could not save profile');
    } finally { setSaveBusy(false); }
  };

  const changeStatus = async (b, status) => {
    setRowBusy(b._id); setBookErr('');
    try {
      const updated = await updateBooking(b._id, status);
      setBookings((rows) => rows.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
    } catch (e) {
      setBookErr(e?.response?.data?.message || 'Could not update booking');
    } finally { setRowBusy(''); }
  };

  const stats = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'scheduled').length,
      today: bookings.filter((b) => b.status !== 'cancelled' && new Date(b.date).setHours(0, 0, 0, 0) === today).length,
      upcoming: bookings.filter((b) => ['scheduled', 'confirmed'].includes(b.status) && new Date(b.date).setHours(0, 0, 0, 0) >= today).length,
      completed: bookings.filter((b) => b.status === 'completed').length,
      revenue: bookings.filter((b) => b.status === 'completed').reduce((s, b) => s + (Number(b.fee) || 0), 0),
    };
  }, [bookings]);

  const filtered = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    let rows = [...bookings];
    if (filter === 'upcoming') rows = rows.filter((b) => ['scheduled', 'confirmed'].includes(b.status) && new Date(b.date).setHours(0, 0, 0, 0) >= today);
    else if (filter !== 'all') rows = rows.filter((b) => b.status === filter);
    rows.sort((a, b) => {
      if (filter === 'upcoming' || filter === 'scheduled' || filter === 'confirmed') return new Date(a.date) - new Date(b.date) || String(a.timeSlot).localeCompare(String(b.timeSlot));
      return new Date(b.date) - new Date(a.date);
    });
    return rows;
  }, [bookings, filter]);

  return (
    <div className="min-h-screen bg-slate-50">
      <DoctorTopBar user={user} tab={tab} setTab={setTab} pendingCount={stats.pending} onLogout={() => { if (window.confirm('Sign out of SehatSaarthi?')) logout(); }} />
      <main className="pt-[68px]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-6">
          {/* Light Hero Banner matching Patient Home */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-50 via-teal-50/50 to-emerald-50/40 border border-slate-200/90 text-slate-900 p-5 sm:p-6 shadow-sm mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1">
                <span className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 text-teal-800 px-3 py-1 rounded-full shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Doctor Navigator Desk
                </span>
                <h1 className="font-heading font-black text-2xl sm:text-3xl mt-3 leading-tight text-slate-900">
                  {tab === 'appointments' ? (
                    <>Hello, <span className="text-teal-700">{user?.name || 'Doctor'}</span> 👋</>
                  ) : (
                    <>My <span className="text-teal-700">Public Profile</span></>
                  )}
                </h1>
                <p className="text-slate-600 text-sm font-medium mt-1.5 max-w-2xl leading-relaxed">
                  {tab === 'appointments'
                    ? 'Confirm, complete, or manage incoming patient bookings from Find Care.'
                    : 'Update your consultation fee, availability, and bio shown to patients in Find Care and Compare.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button onClick={loadBookings} disabled={bookLoading} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs">
                  <span className="material-symbols-outlined text-[18px] text-teal-700">{bookLoading ? 'progress_activity' : 'refresh'}</span>Refresh
                </button>
                <button onClick={() => setTab(tab === 'appointments' ? 'profile' : 'appointments')} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-bold hover:bg-teal-800 flex items-center gap-1.5 shadow-sm">
                  <span className="material-symbols-outlined text-[18px]">{tab === 'appointments' ? 'badge' : 'calendar_month'}</span>
                  {tab === 'appointments' ? 'Edit Public Profile' : 'View Appointments'}
                </button>
              </div>
            </div>
          </section>

          {tab === 'appointments' && (
            <div className="space-y-5">
              {/* Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {[
                  { l: 'Total bookings', v: stats.total, i: 'event_note', c: 'text-slate-900' },
                  { l: 'New requests', v: stats.pending, i: 'pending_actions', c: stats.pending ? 'text-amber-700' : 'text-slate-900' },
                  { l: 'Today', v: stats.today, i: 'today', c: 'text-teal-800' },
                  { l: 'Upcoming', v: stats.upcoming, i: 'event_upcoming', c: 'text-sky-800' },
                  { l: 'Completed fees', v: inr(stats.revenue), i: 'payments', c: 'text-emerald-700' },
                ].map((s) => (
                  <div key={s.l} className="glass-card rounded-2xl p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><span className="material-symbols-outlined text-[17px] text-teal-700">{s.i}</span>{s.l}</p>
                    <p className={`font-heading font-black text-2xl sm:text-3xl mt-1.5 ${s.c}`}>{s.v}</p>
                  </div>
                ))}
              </div>

              {/* Full-width Appointments list */}
              <section className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">calendar_month</span> Appointments</h2>
                  <div className="flex flex-wrap gap-2">
                    {FILTERS.map((f) => (
                      <button key={f.id} onClick={() => setFilter(f.id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${filter === f.id ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-teal-300'}`}>
                        {f.label}
                        {f.id === 'scheduled' && stats.pending > 0 && <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[11px] font-black">{stats.pending}</span>}
                      </button>
                    ))}
                  </div>
                </div>

                {bookErr && <div className="mb-3"><ErrorBox message={bookErr} onRetry={loadBookings} /></div>}
                {bookLoading && <Spinner label="Loading appointments…" />}
                {!bookLoading && filtered.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
                    <span className="material-symbols-outlined text-slate-400 text-[40px]">event_busy</span>
                    <p className="text-base font-black text-slate-700 mt-2">No appointments in this filter</p>
                    <p className="text-sm text-slate-500 font-medium mt-1">When a patient books you from Find Care, the request will appear here.</p>
                  </div>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filtered.map((b) => {
                    const st = STATUS_STYLE[b.status] || STATUS_STYLE.scheduled;
                    const d = daysFromNow(b.date);
                    const busy = rowBusy === b._id;
                    return (
                      <article key={b._id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[22px]">{b.type === 'teleconsultation' ? 'videocam' : 'person'}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-black text-slate-900">{b.patientName || 'Patient'}</h3>
                              <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold flex items-center gap-1 ${st.cls}`}><span className="material-symbols-outlined text-[14px]">{st.icon}</span>{st.label}</span>
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 capitalize">{b.type === 'teleconsultation' ? 'Teleconsultation' : 'In-person'}</span>
                            </div>
                            <p className="text-sm font-semibold text-slate-700 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">event</span>{fmtDate(b.date)} · {b.timeSlot} ({d === 0 ? 'Today' : d > 0 ? `in ${d} day${d > 1 ? 's' : ''}` : `${Math.abs(d)} day(s) ago`})</span>
                              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">confirmation_number</span>Token #{b.tokenNumber}</span>
                              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">payments</span>{inr(b.fee)}</span>
                            </p>
                            <p className="text-xs font-semibold text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px]">local_hospital</span>{b.hospitalName}{b.hospitalCity ? `, ${b.hospitalCity}` : ''}</span>
                              {b.patientPhone && <a href={`tel:${b.patientPhone}`} className="flex items-center gap-1.5 text-teal-700 font-bold hover:underline"><span className="material-symbols-outlined text-[15px]">call</span>{b.patientPhone}</a>}
                            </p>
                            {b.reason && <p className="mt-2.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2"><span className="font-bold text-slate-600">Reason:</span> {b.reason}</p>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 justify-end">
                          {b.status === 'scheduled' && (
                            <button onClick={() => changeStatus(b, 'confirmed')} disabled={busy} className="h-9 px-4 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 disabled:opacity-60 flex items-center justify-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px]">check</span>Confirm
                            </button>
                          )}
                          {b.status === 'confirmed' && (
                            <button onClick={() => changeStatus(b, 'completed')} disabled={busy} className="h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px]">task_alt</span>Mark completed
                            </button>
                          )}
                          {['scheduled', 'confirmed'].includes(b.status) && (
                            <button onClick={() => { if (window.confirm(`Cancel appointment of ${b.patientName || 'patient'} on ${fmtDate(b.date)} ${b.timeSlot}?`)) changeStatus(b, 'cancelled'); }} disabled={busy} className="h-9 px-4 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:text-rose-700 hover:border-rose-300 disabled:opacity-60 flex items-center justify-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px]">close</span>Cancel
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Directory Card & Info */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div className="glass-card rounded-2xl p-5 sm:p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-1"><span className="material-symbols-outlined text-teal-700">verified</span> Directory listing</h2>
                    <p className="text-sm font-medium text-slate-500 mb-4">Your public card visible to patients in Find Care and Compare.</p>

                    {profileErr && <ErrorBox message={profileErr} onRetry={loadProfile} />}
                    {profileLoading && <Spinner label="Loading profile…" />}

                    {!profileLoading && profile && !profile.linked && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900 leading-relaxed">
                        <p className="font-bold flex items-center gap-1.5"><span className="material-symbols-outlined text-[18px]">info</span>Account not linked to the doctor directory.</p>
                        <p className="mt-1.5">For the demo, log in with <b>doctor@test.com</b> — it is linked to Dr. Rajesh Sharma (CHC Sitapur) and lets you edit fee and availability here.</p>
                      </div>
                    )}

                    {!profileLoading && profile?.linked && (
                      <div className="rounded-2xl bg-gradient-to-br from-slate-50 via-teal-50/60 to-emerald-50/40 border-2 border-teal-200 p-5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-teal-200 text-xs font-bold text-teal-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Linked directory profile
                        </span>
                        <h3 className="font-heading font-black text-2xl text-slate-900 leading-tight mt-2.5">{profile.name}</h3>
                        <p className="text-sm font-semibold text-slate-600 mt-1">{profile.specialty} · {profile.qualification} · {profile.experience} yrs exp</p>
                        <p className="text-sm font-semibold text-teal-800 mt-2 flex items-center gap-1.5"><span className="material-symbols-outlined text-[17px]">local_hospital</span>{profile.hospitalName}, {profile.city}</p>
                        <div className="flex flex-wrap gap-2 mt-4">
                          <span className="px-3 py-1 rounded-full bg-white border border-amber-200 text-xs font-bold text-amber-800">★ {profile.rating}</span>
                          <span className="px-3 py-1 rounded-full bg-white border border-teal-200 text-xs font-bold text-teal-800">Current fee {inr(profile.fee)}</span>
                          {profile.hospitalFlagged && <span className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">Facility flagged by admin</span>}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-3">
                    <span className="material-symbols-outlined text-teal-700 text-[22px] shrink-0">info</span>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">This panel manages appointment requests and your public fee/availability profile so patients get accurate cost expectations.</p>
                  </div>
                </div>
              </div>

              {/* Right: Edit Form */}
              <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
                <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-1"><span className="material-symbols-outlined text-teal-700">edit_square</span> Edit availability &amp; fee</h2>
                <p className="text-sm font-medium text-slate-500 mb-4">Changes reflect immediately for patients searching doctors.</p>

                {profile?.linked ? (
                  <form onSubmit={saveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Consultation fee (₹)</label>
                        <input type="number" min={0} max={20000} step={50} value={form.fee} onChange={(e) => setF('fee', e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Experience</label>
                        <input disabled value={`${profile.experience} years`} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-500" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Available days</label>
                        <input value={form.days} onChange={(e) => setF('days', e.target.value)} placeholder="e.g. Mon, Wed, Fri" className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Time slots <span className="normal-case font-medium text-slate-400">(comma separated, 24h)</span></label>
                        <input value={form.slots} onChange={(e) => setF('slots', e.target.value)} placeholder="e.g. 10:00, 11:30, 16:00" className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {form.slots.split(',').map((s) => s.trim()).filter(Boolean).map((s) => <span key={s} className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">{s}</span>)}
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Short bio <span className="normal-case font-medium text-slate-400">(visible to patients)</span></label>
                      <textarea rows={3} value={form.bio} onChange={(e) => setF('bio', e.target.value)} placeholder="e.g. 12+ years in cataract & retina surgery. Focus on affordable, transparent care." className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-none" />
                    </div>
                    <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 cursor-pointer">
                      <input type="checkbox" checked={form.teleconsult} onChange={(e) => setF('teleconsult', e.target.checked)} className="w-4 h-4 accent-teal-700 rounded" />
                      <span className="text-sm font-bold text-slate-700 flex items-center gap-2"><span className="material-symbols-outlined text-[18px] text-teal-700">videocam</span>Teleconsultation available (80% of fee)</span>
                    </label>
                    {saveErr && <ErrorBox message={saveErr} />}
                    {saveMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-800 flex items-center gap-2"><span className="material-symbols-outlined text-[18px]">check_circle</span>{saveMsg}</div>}
                    <button type="submit" disabled={saveBusy} className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60">
                      {saveBusy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">save</span>}
                      {saveBusy ? 'Saving…' : 'Save public profile'}
                    </button>
                    <p className="text-xs font-medium text-slate-400 text-center">The fee is indicative — the final amount is confirmed at the hospital. Overrides are recorded in the admin audit log.</p>
                  </form>
                ) : (
                  <p className="text-sm font-medium text-slate-500 py-8 text-center">Link a doctor directory profile to edit availability and fees.</p>
                )}
              </div>
            </div>
          )}

          <footer className="mt-10 mb-4 text-center text-xs text-slate-400 font-semibold leading-relaxed">
            <p>SehatSaarthi · Smart Healthcare Navigator &amp; Medical Cost Optimization · Doctor panel (navigator edition)</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
