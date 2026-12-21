import { useEffect, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import {
  getProfile, saveProfile, exportMyData, deleteMyData, getMyActivity, getMeta, fmtDateTime,
} from '../../services/navigator';

const GENDERS = [
  { id: '', label: 'Prefer not to say' },
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'other', label: 'Other' },
];
const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const ACTION_META = {
  'consent.given': { icon: 'verified_user', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200', label: 'Consent given' },
  'consent.revoked': { icon: 'shield', cls: 'text-amber-700 bg-amber-50 border-amber-200', label: 'Consent revoked' },
  'profile.updated': { icon: 'edit', cls: 'text-teal-700 bg-teal-50 border-teal-200', label: 'Profile updated' },
  'data.exported': { icon: 'download', cls: 'text-sky-700 bg-sky-50 border-sky-200', label: 'Data exported' },
  'data.deleted': { icon: 'delete_forever', cls: 'text-rose-700 bg-rose-50 border-rose-200', label: 'Data deleted' },
  'document.analysed': { icon: 'document_scanner', cls: 'text-violet-700 bg-violet-50 border-violet-200', label: 'Report analysed' },
  'document.deleted': { icon: 'delete', cls: 'text-slate-600 bg-slate-100 border-slate-200', label: 'Document deleted' },
  'verify.checked': { icon: 'fact_check', cls: 'text-rose-700 bg-rose-50 border-rose-200', label: 'Claim checked' },
  'plan.created': { icon: 'playlist_add', cls: 'text-teal-700 bg-teal-50 border-teal-200', label: 'Plan created' },
  'plan.updated': { icon: 'edit_note', cls: 'text-teal-700 bg-teal-50 border-teal-200', label: 'Plan updated' },
  'plan.deleted': { icon: 'delete', cls: 'text-rose-700 bg-rose-50 border-rose-200', label: 'Plan deleted' },
  'plan.journey.generated': { icon: 'route', cls: 'text-violet-700 bg-violet-50 border-violet-200', label: 'AI journey generated' },
  'booking.created': { icon: 'event_available', cls: 'text-teal-700 bg-teal-50 border-teal-200', label: 'Booking created' },
  'booking.updated': { icon: 'event_repeat', cls: 'text-sky-700 bg-sky-50 border-sky-200', label: 'Booking updated' },
  'estimate.generated': { icon: 'calculate', cls: 'text-slate-600 bg-slate-100 border-slate-200', label: 'Cost estimated' },
};

const listToStr = (arr) => (Array.isArray(arr) ? arr.join(', ') : '');
const strToList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

const emptyForm = {
  fullName: '', age: '', gender: '', cityId: '', bloodGroup: '', conditions: '', allergies: '', medications: '', emergencyContact: '', abhaId: '',
};

export default function HealthProfile() {
  const [meta, setMeta] = useState(null);
  const [profile, setProfile] = useState(null);
  const [activity, setActivity] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [consentBusy, setConsentBusy] = useState(false);
  const [dangerBusy, setDangerBusy] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 4000); };

  const loadAll = async () => {
    setLoading(true); setErr('');
    try {
      const [p, act] = await Promise.all([getProfile(), getMyActivity()]);
      setProfile(p);
      setForm({
        fullName: p.fullName || '', age: p.age ?? '', gender: p.gender || '', cityId: p.cityId || '', bloodGroup: p.bloodGroup || '',
        conditions: listToStr(p.conditions), allergies: listToStr(p.allergies), medications: listToStr(p.medications),
        emergencyContact: p.emergencyContact || '', abhaId: p.abhaId || '',
      });
      setActivity(act || []);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not load your health profile');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    getMeta().then(setMeta).catch(() => {});
    loadAll();
  }, []);

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setBusy('save'); setErr('');
    try {
      const updated = await saveProfile({
        fullName: form.fullName.trim(), age: Number(form.age) || 0, gender: form.gender, cityId: form.cityId, bloodGroup: form.bloodGroup,
        conditions: strToList(form.conditions), allergies: strToList(form.allergies), medications: strToList(form.medications),
        emergencyContact: form.emergencyContact.trim(), abhaId: form.abhaId.trim(),
      });
      setProfile(updated);
      flash('Health profile saved');
      getMyActivity().then((a) => setActivity(a || [])).catch(() => {});
    } catch (e2) {
      setErr(e2?.response?.data?.message || 'Could not save profile');
    } finally { setBusy(''); }
  };

  const toggleConsent = async () => {
    if (!profile) return;
    const next = !profile.consent?.given;
    setConsentBusy(true); setErr('');
    try {
      const updated = await saveProfile({ consent: next });
      setProfile(updated);
      flash(next ? 'Consent diya gaya — personalised features ab active hain.' : 'Consent revoke ho gaya. Aapke data ka use personalised features ke liye band kar diya gaya hai.');
      getMyActivity().then((a) => setActivity(a || [])).catch(() => {});
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not update consent');
    } finally { setConsentBusy(false); }
  };

  const doExport = async () => {
    setBusy('export'); setErr('');
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `sehatsaarthi-my-data-${Date.now()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      flash('Data export downloaded (JSON)');
      getMyActivity().then((x) => setActivity(x || [])).catch(() => {});
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not export data');
    } finally { setBusy(''); }
  };

  const doDelete = async () => {
    setDangerBusy(true); setErr('');
    try {
      const res = await deleteMyData();
      setShowDeleteConfirm(false);
      flash(res?.message || 'All health-navigation data deleted');
      await loadAll();
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not delete data');
    } finally { setDangerBusy(false); }
  };

  const consentGiven = !!profile?.consent?.given;

  return (
    <PageShell
      title="Health Profile & Privacy"
      subtitle="Apni health details consent ke saath save karein, ek click me poora data export karein ya delete karein — privacy aapke control me."
      icon="shield_person"
      actions={<span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200"><span className="material-symbols-outlined text-[13px]">lock</span> Privacy-first · DPDP-aligned</span>}
    >
      {notice && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-black text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <span className="material-symbols-outlined text-[17px]">check_circle</span>{notice}
        </div>
      )}
      {err && <ErrorBox message={err} />}

      {loading ? <Spinner label="Loading your profile…" /> : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 space-y-5">
            {/* Consent */}
            <section className={`glass-card rounded-2xl p-5 border ${consentGiven ? 'border-emerald-300' : 'border-amber-300'}`}>
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${consentGiven ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
                  <span className="material-symbols-outlined text-[26px]">{consentGiven ? 'verified_user' : 'shield'}</span>
                </div>
                <div className="flex-1">
                  <h2 className="font-heading font-black text-lg text-slate-900 flex flex-wrap items-center gap-2">
                    Data use consent
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${consentGiven ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>{consentGiven ? 'Active' : 'Not given'}</span>
                  </h2>
                  <p className="text-xs font-semibold text-slate-600 leading-relaxed mt-1">
                    SehatSaarthi aapki health details (age, conditions, city) sirf personalised cost estimates, reminders aur AI journey planning ke liye use karta hai. Hum data kisi third party ko sell nahi karte. Consent kabhi bhi revoke kar sakte hain.
                  </p>
                  {profile?.consent?.givenAt && <p className="text-[10.5px] font-bold text-slate-500 mt-1.5">Given on {fmtDateTime(profile.consent.givenAt)}{profile.consent.version ? ` · Policy ${profile.consent.version}` : ''}</p>}
                  {profile?.consent?.revokedAt && !consentGiven && <p className="text-[10.5px] font-bold text-amber-700">Last revoked on {fmtDateTime(profile.consent.revokedAt)}</p>}
                  {profile?.consent?.purpose && <p className="text-[10.5px] font-semibold text-slate-400 mt-0.5">Purpose: {profile.consent.purpose}</p>}
                </div>
                <button onClick={toggleConsent} disabled={consentBusy} className={`h-11 px-5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60 ${consentGiven ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50' : 'bg-gradient-to-r from-teal-700 to-emerald-600 text-white hover:shadow-md'}`}>
                  <span className="material-symbols-outlined text-[18px]">{consentBusy ? 'progress_activity' : consentGiven ? 'shield' : 'verified_user'}</span>
                  {consentBusy ? 'Updating…' : consentGiven ? 'Revoke consent' : 'Give consent'}
                </button>
              </div>
            </section>

            {/* Profile form */}
            <form onSubmit={save} className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">badge</span> Personal &amp; health details</h2>
                <span className="text-[10px] font-bold text-slate-400">Optional fields — sirf jitna aap dena chahein</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Full name</label>
                  <input value={form.fullName} onChange={(e) => setF('fullName', e.target.value)} placeholder="Your name" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Age</label>
                  <input type="number" min={0} max={120} value={form.age} onChange={(e) => setF('age', e.target.value)} placeholder="e.g. 34" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Gender</label>
                  <select value={form.gender} onChange={(e) => setF('gender', e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    {GENDERS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">City</label>
                  <select value={form.cityId} onChange={(e) => setF('cityId', e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    <option value="">Select city…</option>
                    {(meta?.cities || []).map((c) => <option key={c.id} value={c.id}>{c.name}, {c.state}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Blood group</label>
                  <select value={form.bloodGroup} onChange={(e) => setF('bloodGroup', e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b || 'Unknown'}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Emergency contact</label>
                  <input value={form.emergencyContact} onChange={(e) => setF('emergencyContact', e.target.value.replace(/[^0-9+]/g, '').slice(0, 14))} placeholder="10-digit mobile" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">ABHA ID (optional)</label>
                  <input value={form.abhaId} onChange={(e) => setF('abhaId', e.target.value)} placeholder="e.g. 91-XXXX-XXXX-XXXX" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Existing conditions <span className="normal-case tracking-normal font-bold text-slate-400">(comma separated)</span></label>
                  <input value={form.conditions} onChange={(e) => setF('conditions', e.target.value)} placeholder="e.g. Type 2 Diabetes, Hypertension" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Allergies <span className="normal-case tracking-normal font-bold text-slate-400">(comma separated)</span></label>
                  <input value={form.allergies} onChange={(e) => setF('allergies', e.target.value)} placeholder="e.g. Penicillin, Dust" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Current medications <span className="normal-case tracking-normal font-bold text-slate-400">(comma separated)</span></label>
                  <input value={form.medications} onChange={(e) => setF('medications', e.target.value)} placeholder="e.g. Metformin 500mg, Amlodipine 5mg" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={busy === 'save'} className="px-5 h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60">
                  <span className="material-symbols-outlined text-[18px]">{busy === 'save' ? 'progress_activity' : 'save'}</span>{busy === 'save' ? 'Saving…' : 'Save profile'}
                </button>
                <button type="button" onClick={() => { setForm({ fullName: profile?.fullName || '', age: profile?.age ?? '', gender: profile?.gender || '', cityId: profile?.cityId || '', bloodGroup: profile?.bloodGroup || '', conditions: listToStr(profile?.conditions), allergies: listToStr(profile?.allergies), medications: listToStr(profile?.medications), emergencyContact: profile?.emergencyContact || '', abhaId: profile?.abhaId || '' }); }} className="px-4 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50">Reset</button>
                {profile?.updatedAt && <span className="text-[10.5px] font-bold text-slate-400 ml-auto">Last saved {fmtDateTime(profile.updatedAt)}</span>}
              </div>
              <p className="text-[10px] font-semibold text-slate-400 leading-relaxed">Ye details diagnosis ke liye nahi — sirf aapke plans, estimates aur reminders ko personalise karne ke liye hain. AI journey planner aapke conditions, age aur city ko dhyan me rakh sakta hai.</p>
            </form>

            {/* Privacy controls */}
            <section className="glass-card rounded-2xl p-5">
              <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-1"><span className="material-symbols-outlined text-teal-700">privacy_tip</span> Your data, your control</h2>
              <p className="text-xs font-semibold text-slate-500 mb-4">DPDP-style privacy controls: data export (portability), right to erasure, consent management aur activity log — sab self-service.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
                  <div className="flex items-center gap-2"><span className="material-symbols-outlined text-sky-700">download</span><h3 className="text-sm font-black text-slate-900">Export my data</h3></div>
                  <p className="text-[11px] font-semibold text-slate-600 mt-1 leading-relaxed">Profile, plans, reports, claim checks aur bookings ka poora JSON copy download karein.</p>
                  <button onClick={doExport} disabled={busy === 'export'} className="mt-3 px-4 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-black hover:bg-sky-800 disabled:opacity-60 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">{busy === 'export' ? 'progress_activity' : 'download'}</span>{busy === 'export' ? 'Preparing…' : 'Download JSON'}
                  </button>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
                  <div className="flex items-center gap-2"><span className="material-symbols-outlined text-rose-700">delete_forever</span><h3 className="text-sm font-black text-slate-900">Delete my health data</h3></div>
                  <p className="text-[11px] font-semibold text-slate-600 mt-1 leading-relaxed">Plans, analysed reports, claim checks, bookings aur profile permanently delete ho jayenge. Login account active rahega.</p>
                  {!showDeleteConfirm ? (
                    <button onClick={() => setShowDeleteConfirm(true)} className="mt-3 px-4 py-2.5 rounded-xl bg-white border border-rose-300 text-rose-700 text-xs font-black hover:bg-rose-50 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[17px]">delete_forever</span>Delete my data
                    </button>
                  ) : (
                    <div className="mt-3 rounded-xl bg-white border border-rose-300 p-3">
                      <p className="text-[11px] font-black text-rose-800">Pakka? Ye action undo nahi ho sakta.</p>
                      <div className="flex gap-2 mt-2">
                        <button onClick={doDelete} disabled={dangerBusy} className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-[11px] font-black hover:bg-rose-700 disabled:opacity-60 flex items-center gap-1">
                          {dangerBusy ? <span className="material-symbols-outlined text-[15px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[15px]">delete_forever</span>}Yes, delete everything
                        </button>
                        <button onClick={() => setShowDeleteConfirm(false)} disabled={dangerBusy} className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-semibold text-slate-600">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2"><span className="material-symbols-outlined text-teal-700 text-[18px]">encrypted</span><span><b className="text-slate-800">Encrypted transport</b><br />HTTPS + JWT auth; password hash (bcrypt) kabhi expose nahi hota.</span></div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2"><span className="material-symbols-outlined text-teal-700 text-[18px]">visibility_off</span><span><b className="text-slate-800">Minimal data</b><br />Reports aur bills me sirf zaroori text; sample data synthetic hai.</span></div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2"><span className="material-symbols-outlined text-teal-700 text-[18px]">receipt_long</span><span><b className="text-slate-800">Audit trail</b><br />Har consent, export, delete aur profile change log hota hai.</span></div>
              </div>
            </section>
          </div>

          {/* Activity */}
          <aside className="xl:col-span-4">
            <div className="glass-card rounded-2xl p-5 xl:sticky xl:top-24">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">history</span> My activity</h2>
                <button onClick={() => getMyActivity().then((a) => setActivity(a || [])).catch(() => {})} className="text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">refresh</span>Refresh</button>
              </div>
              <p className="text-[10.5px] font-semibold text-slate-500 mb-3">Aapke account par hui latest privacy-relevant activities (audit log).</p>
              {activity.length === 0 && <p className="text-xs font-semibold text-slate-500 py-4 text-center">Koi activity record nahi mili.</p>}
              <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {activity.map((a) => {
                  const m = ACTION_META[a.action] || { icon: 'circle', cls: 'text-slate-600 bg-slate-100 border-slate-200', label: a.action };
                  return (
                    <li key={a._id} className="ml-4 relative">
                      <span className={`absolute -left-[29px] top-0.5 w-5 h-5 rounded-full border flex items-center justify-center ${m.cls}`}><span className="material-symbols-outlined text-[12px]">{m.icon}</span></span>
                      <p className="text-[11.5px] font-black text-slate-800 leading-snug">{m.label}</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-0.5">{fmtDateTime(a.createdAt)}{a.entity ? ` · ${a.entity}` : ''}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
