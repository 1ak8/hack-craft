import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Spinner, ErrorBox } from '../../components/navigator/PageShell';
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

function DoctorTopBar({ user, onLogout }) {
  return (
    <header className="fixed top-0 inset-x-0 z-40 h-[60px] bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-700 to-emerald-500 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[21px]">stethoscope</span>
          </div>
          <div className="min-w-0">
            <p className="font-heading font-black text-[15px] text-slate-900 leading-none">SehatSaarthi <span className="text-teal-700">Doctor</span></p>
            <p className="text-[10px] font-bold text-slate-400 truncate">Navigator panel · appointments only</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-black text-teal-800">
            <span className="material-symbols-outlined text-[15px]">person</span>{user?.name || 'Doctor'}
          </span>
          <button onClick={onLogout} className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
            <span className="material-symbols-outlined text-[17px]">logout</span>Logout
          </button>
        </div>
      </div>
    </header>
  );
}

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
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
      setSaveMsg('Profile updated — patients ko nayi fee, days aur slots turant dikhenge.');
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
      <DoctorTopBar user={user} onLogout={logout} />
      <main className="pt-[60px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Heading */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white flex items-center justify-center shadow-md shadow-teal-700/20 shrink-0">
                <span className="material-symbols-outlined text-[24px]">stethoscope</span>
              </div>
              <div>
                <h1 className="font-heading font-black text-2xl sm:text-3xl text-slate-900 leading-tight">Doctor Navigator Panel</h1>
                <p className="text-sm text-slate-500 font-medium mt-1 max-w-2xl">Appointment requests manage karein aur apni consultation fee, availability aur hospital details update karein — taaki patients aapko sahi cost ke saath find kar sakein.</p>
              </div>
            </div>
            <button onClick={loadBookings} disabled={bookLoading} className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center gap-1.5 self-start md:self-auto">
              <span className="material-symbols-outlined text-[17px]">{bookLoading ? 'progress_activity' : 'refresh'}</span>Refresh
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            {[
              { l: 'Total bookings', v: stats.total, i: 'event_note', c: 'text-slate-900' },
              { l: 'New requests', v: stats.pending, i: 'pending_actions', c: stats.pending ? 'text-amber-700' : 'text-slate-900' },
              { l: 'Today', v: stats.today, i: 'today', c: 'text-teal-800' },
              { l: 'Upcoming', v: stats.upcoming, i: 'event_upcoming', c: 'text-sky-800' },
              { l: 'Completed fees', v: inr(stats.revenue), i: 'payments', c: 'text-emerald-700' },
            ].map((s) => (
              <div key={s.l} className="glass-card rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">{s.i}</span>{s.l}</p>
                <p className={`font-heading font-black text-2xl mt-1 ${s.c}`}>{s.v}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Appointments */}
            <section className="xl:col-span-8 space-y-4">
              <div className="glass-card rounded-2xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">calendar_month</span> Appointments</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {FILTERS.map((f) => (
                      <button key={f.id} onClick={() => setFilter(f.id)} className={`px-3 py-1.5 rounded-lg text-[11px] font-black border transition-all ${filter === f.id ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-teal-300'}`}>
                        {f.label}
                        {f.id === 'scheduled' && stats.pending > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[9.5px]">{stats.pending}</span>}
                      </button>
                    ))}
                  </div>
                </div>

                {bookErr && <div className="mb-3"><ErrorBox message={bookErr} onRetry={loadBookings} /></div>}
                {bookLoading && <Spinner label="Loading appointments…" />}
                {!bookLoading && filtered.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                    <span className="material-symbols-outlined text-slate-400 text-[36px]">event_busy</span>
                    <p className="text-sm font-black text-slate-700 mt-1">Is filter me koi appointment nahi</p>
                    <p className="text-xs text-slate-500 font-medium mt-1">Jab patient Find Care se aapko book karega, request yahan dikhegi.</p>
                  </div>
                )}
                <div className="space-y-3">
                  {filtered.map((b) => {
                    const st = STATUS_STYLE[b.status] || STATUS_STYLE.scheduled;
                    const d = daysFromNow(b.date);
                    const busy = rowBusy === b._id;
                    return (
                      <article key={b._id} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[22px]">{b.type === 'teleconsultation' ? 'videocam' : 'person'}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-black text-slate-900">{b.patientName || 'Patient'}</h3>
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black flex items-center gap-0.5 ${st.cls}`}><span className="material-symbols-outlined text-[12px]">{st.icon}</span>{st.label}</span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-black text-slate-600 capitalize">{b.type === 'teleconsultation' ? 'Teleconsultation' : 'In-person'}</span>
                            </div>
                            <p className="text-[11.5px] font-bold text-slate-600 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">event</span>{fmtDate(b.date)} · {b.timeSlot} ({d === 0 ? 'Today' : d > 0 ? `in ${d} day${d > 1 ? 's' : ''}` : `${Math.abs(d)} day(s) ago`})</span>
                              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">confirmation_number</span>Token #{b.tokenNumber}</span>
                              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">payments</span>{inr(b.fee)} (indicative)</span>
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">local_hospital</span>{b.hospitalName}{b.hospitalCity ? `, ${b.hospitalCity}` : ''}</span>
                              {b.patientPhone && <a href={`tel:${b.patientPhone}`} className="flex items-center gap-1 text-teal-700 font-black hover:underline"><span className="material-symbols-outlined text-[14px]">call</span>{b.patientPhone}</a>}
                            </p>
                            {b.reason && <p className="mt-2 text-[11.5px] font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"><span className="font-black text-slate-500">Reason:</span> {b.reason}</p>}
                          </div>
                          <div className="flex sm:flex-col gap-2 shrink-0">
                            {b.status === 'scheduled' && (
                              <button onClick={() => changeStatus(b, 'confirmed')} disabled={busy} className="h-9 px-3.5 rounded-xl bg-teal-700 text-white text-[11px] font-black hover:bg-teal-800 disabled:opacity-60 flex items-center justify-center gap-1">
                                <span className="material-symbols-outlined text-[16px]">check</span>Confirm
                              </button>
                            )}
                            {b.status === 'confirmed' && (
                              <button onClick={() => changeStatus(b, 'completed')} disabled={busy} className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1">
                                <span className="material-symbols-outlined text-[16px]">task_alt</span>Mark completed
                              </button>
                            )}
                            {['scheduled', 'confirmed'].includes(b.status) && (
                              <button onClick={() => { if (window.confirm(`Cancel appointment of ${b.patientName || 'patient'} on ${fmtDate(b.date)} ${b.timeSlot}?`)) changeStatus(b, 'cancelled'); }} disabled={busy} className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 text-slate-600 text-[11px] font-black hover:text-rose-700 hover:border-rose-300 disabled:opacity-60 flex items-center justify-center gap-1">
                                <span className="material-symbols-outlined text-[16px]">close</span>Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Profile */}
            <aside className="xl:col-span-4 space-y-4">
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-1"><span className="material-symbols-outlined text-teal-700">badge</span> My public profile</h2>
                <p className="text-[11px] font-semibold text-slate-500 mb-4">Ye details patients ko Find Care aur Compare me dikhti hain.</p>

                {profileErr && <ErrorBox message={profileErr} onRetry={loadProfile} />}
                {profileLoading && <Spinner label="Loading profile…" />}

                {!profileLoading && profile && !profile.linked && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900 leading-relaxed">
                    <p className="font-black flex items-center gap-1"><span className="material-symbols-outlined text-[17px]">info</span>Aapka account navigator doctor directory se linked nahi hai.</p>
                    <p className="mt-1">Demo ke liye <b>doctor@test.com</b> se login karein — wo Dr. Rajesh Sharma (CHC Sitapur) se linked hai aur yahan fee/availability edit kar sakte hain.</p>
                  </div>
                )}

                {!profileLoading && profile?.linked && (
                  <>
                    <div className="rounded-2xl bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-4 mb-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-teal-100">Linked directory profile</p>
                      <h3 className="font-heading font-black text-lg leading-tight mt-0.5">{profile.name}</h3>
                      <p className="text-xs font-bold text-teal-50/90 mt-0.5">{profile.specialty} · {profile.qualification} · {profile.experience} yrs exp</p>
                      <p className="text-[11px] font-bold text-teal-50/80 mt-1 flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">local_hospital</span>{profile.hospitalName}, {profile.city}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">★ {profile.rating}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">Current fee {inr(profile.fee)}</span>
                        {profile.hospitalFlagged && <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">Facility flagged by admin</span>}
                      </div>
                    </div>

                    <form onSubmit={saveProfile} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Consultation fee (₹)</label>
                          <input type="number" min={0} max={20000} step={50} value={form.fee} onChange={(e) => setF('fee', e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Experience</label>
                          <input disabled value={`${profile.experience} years`} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Available days</label>
                        <input value={form.days} onChange={(e) => setF('days', e.target.value)} placeholder="e.g. Mon, Wed, Fri" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Time slots <span className="normal-case tracking-normal font-bold text-slate-400">(comma separated, 24h)</span></label>
                        <input value={form.slots} onChange={(e) => setF('slots', e.target.value)} placeholder="e.g. 10:00, 11:30, 16:00" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {form.slots.split(',').map((s) => s.trim()).filter(Boolean).map((s) => <span key={s} className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-[10px] font-black text-teal-800">{s}</span>)}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Short bio <span className="normal-case tracking-normal font-bold text-slate-400">(patients ko dikhega)</span></label>
                        <textarea rows={3} value={form.bio} onChange={(e) => setF('bio', e.target.value)} placeholder="e.g. 12+ years in cataract & retina surgery. Focus on affordable, transparent care." className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-none" />
                      </div>
                      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 cursor-pointer">
                        <input type="checkbox" checked={form.teleconsult} onChange={(e) => setF('teleconsult', e.target.checked)} className="w-4 h-4 accent-teal-700 rounded" />
                        <span className="text-xs font-black text-slate-700 flex items-center gap-1.5"><span className="material-symbols-outlined text-[17px] text-teal-700">videocam</span>Teleconsultation available (80% of fee)</span>
                      </label>
                      {saveErr && <ErrorBox message={saveErr} />}
                      {saveMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-black text-emerald-800 flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px]">check_circle</span>{saveMsg}</div>}
                      <button type="submit" disabled={saveBusy} className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60">
                        {saveBusy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">save</span>}
                        {saveBusy ? 'Saving…' : 'Save public profile'}
                      </button>
                      <p className="text-[10px] font-semibold text-slate-400 text-center">Fee indicative hai — final amount hospital par confirm hota hai. Override admin audit log me record hota hai.</p>
                    </form>
                  </>
                )}
              </div>

              <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-teal-700 text-[22px]">info</span>
                <p className="text-[11px] font-semibold text-slate-600 leading-relaxed">Is panel me sirf appointment requests aur public profile management hai. Clinical features (prescriptions, lab orders, referrals, OPD queue) is version se hata diye gaye hain kyunki SehatSaarthi ab <b>Smart Healthcare Navigator &amp; Cost Optimizer</b> hai.</p>
              </div>
            </aside>
          </div>

          <footer className="mt-10 mb-4 text-center text-[11px] text-slate-400 font-semibold leading-relaxed">
            <p>SehatSaarthi · Smart Healthcare Navigator &amp; Medical Cost Optimization · Doctor panel (navigator edition)</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
