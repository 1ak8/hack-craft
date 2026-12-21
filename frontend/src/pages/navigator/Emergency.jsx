import { useEffect, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import { getEmergency, getMeta } from '../../services/navigator';
import { CATEGORY_STYLE } from '../../components/navigator/ui';

const DEFAULT_HELPLINES = [
  { name: 'National Emergency (Ambulance / Police / Fire)', number: '112' },
  { name: 'Ambulance', number: '108' },
  { name: 'National Health Helpline', number: '104' },
  { name: 'Mental Health Helpline (Tele-MANAS)', number: '14416' },
  { name: 'Women Helpline', number: '1091' },
  { name: 'Child Helpline', number: '1098' },
];

const HELPLINE_STYLE = [
  { cls: 'bg-rose-600 text-white border-rose-600', icon: 'emergency', btn: 'bg-white text-rose-700' },
  { cls: 'bg-amber-50 text-amber-900 border-amber-200', icon: 'ambulance', btn: 'bg-rose-600 text-white' },
  { cls: 'bg-teal-50 text-teal-900 border-teal-200', icon: 'health_and_safety', btn: 'bg-teal-700 text-white' },
  { cls: 'bg-violet-50 text-violet-900 border-violet-200', icon: 'psychology', btn: 'bg-violet-700 text-white' },
  { cls: 'bg-pink-50 text-pink-900 border-pink-200', icon: 'woman', btn: 'bg-pink-700 text-white' },
  { cls: 'bg-sky-50 text-sky-900 border-sky-200', icon: 'child_care', btn: 'bg-sky-700 text-white' },
];

export default function Emergency() {
  const [meta, setMeta] = useState(null);
  const [cityId, setCityId] = useState('');
  const [origin, setOrigin] = useState(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');

  const [facilities, setFacilities] = useState([]);
  const [helplines, setHelplines] = useState(DEFAULT_HELPLINES);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState(null);

  const load = async (params) => {
    setLoading(true); setErr('');
    try {
      const res = await getEmergency(params);
      setFacilities(res.data || []);
      if (res.helplines?.length) setHelplines(res.helplines);
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not load emergency facilities. Please try again.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    getMeta().then((m) => setMeta(m)).catch(() => {});
    load({ limit: 8 });
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) { setGeoMsg('Geolocation is not supported by this browser. Please pick a city instead.'); return; }
    setGeoBusy(true); setGeoMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const o = { lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) };
        setOrigin(o); setCityId(''); setGeoBusy(false);
        setGeoMsg('Live location detected — nearest 24×7 emergency facilities dikha rahe hain.');
        load({ lat: o.lat, lng: o.lng, limit: 10 });
      },
      (e) => {
        setGeoBusy(false);
        setGeoMsg(e.code === 1 ? 'Location permission denied. Aap niche se apna city choose kar sakte hain.' : 'Location detect nahi ho paayi. Please pick a city instead.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const onCityChange = (id) => {
    setCityId(id); setOrigin(null); setGeoMsg('');
    load(id ? { cityId: id, limit: 10 } : { limit: 8 });
  };

  const refresh = () => {
    if (origin) load({ lat: origin.lat, lng: origin.lng, limit: 10 });
    else load(cityId ? { cityId, limit: 10 } : { limit: 8 });
  };

  const sel = selected ? facilities.find((f) => f.id === selected) : null;

  return (
    <PageShell
      title="Emergency Help"
      subtitle="Medical emergency me turant madad paayein — 24×7 emergency facilities, nearest hospital, ambulance number aur helplines, ek tap par call."
      icon="emergency"
      actions={
        <a href="tel:108" className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-black hover:bg-rose-700 flex items-center gap-2 shadow-md shadow-rose-600/25 animate-pulse">
          <span className="material-symbols-outlined text-[20px]">call</span> Call 108 Ambulance
        </a>
      }
    >
      {/* Big 108 callout */}
      <div className="rounded-3xl bg-gradient-to-br from-rose-700 via-rose-600 to-orange-500 text-white p-5 sm:p-6 mb-5 shadow-glass">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[32px]">ambulance</span>
          </div>
          <div className="flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-100">Life-threatening situation? Call now</p>
            <h2 className="font-heading font-black text-2xl sm:text-3xl leading-tight mt-0.5">Ambulance <span className="font-brand">108</span> · All-in-one Emergency <span className="font-brand">112</span></h2>
            <p className="text-rose-50/90 text-xs font-semibold mt-1">Saans lene me dikkat, seene me dard, behoshi, bahut zyada bleeding, stroke ke lakshan ya accident — turant call karein aur patient ko hilaayein mat (agar spine injury ho sakti hai).</p>
          </div>
          <div className="flex sm:flex-col gap-2 shrink-0">
            <a href="tel:108" className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-white text-rose-700 text-sm font-black text-center hover:bg-rose-50 flex items-center justify-center gap-1.5"><span className="material-symbols-outlined text-[19px]">call</span>108</a>
            <a href="tel:112" className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-rose-900/40 border border-white/30 text-white text-sm font-black text-center hover:bg-rose-900/60 flex items-center justify-center gap-1.5"><span className="material-symbols-outlined text-[19px]">call</span>112</a>
          </div>
        </div>
      </div>

      {/* Helplines */}
      <section className="mb-6">
        <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-rose-600">support_agent</span> Helpline numbers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {helplines.map((h, i) => {
            const st = HELPLINE_STYLE[i % HELPLINE_STYLE.length];
            return (
              <div key={h.number} className={`rounded-2xl border p-4 flex items-center gap-3 ${st.cls}`}>
                <span className="material-symbols-outlined text-[26px] shrink-0">{st.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-black leading-snug">{h.name}</p>
                  <p className="font-heading font-black text-2xl leading-none mt-1 tracking-wide">{h.number}</p>
                </div>
                <a href={`tel:${h.number}`} className={`px-3.5 py-2.5 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 hover:opacity-90 ${st.btn}`}>
                  <span className="material-symbols-outlined text-[17px]">call</span> Call
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Facilities */}
      <section>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">local_hospital</span> Nearest 24×7 emergency facilities</h2>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Distance, beds, ICU aur services ke saath — call ya directions ek tap par. Synthetic reference dataset.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={cityId} onChange={(e) => onCityChange(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
              <option value="">{origin ? 'Using live location' : 'All cities'}</option>
              {(meta?.cities || []).map((c) => <option key={c.id} value={c.id}>{c.name}, {c.state}</option>)}
            </select>
            <button onClick={useMyLocation} disabled={geoBusy} className="h-10 px-4 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 disabled:opacity-60 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px]">{geoBusy ? 'progress_activity' : 'my_location'}</span>{geoBusy ? 'Locating…' : origin ? 'Location active' : 'Use my location'}
            </button>
          </div>
        </div>

        {geoMsg && (
          <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-bold text-sky-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-[17px]">info</span>{geoMsg}
          </div>
        )}
        {err && <ErrorBox message={err} onRetry={refresh} />}
        {loading && <div className="glass-card rounded-2xl p-6"><Spinner label="Finding nearest emergency facilities…" /></div>}

        {!loading && !err && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {facilities.map((f) => {
              const cat = CATEGORY_STYLE[f.category] || CATEGORY_STYLE.private;
              return (
                <article key={f.id} className="glass-card rounded-2xl p-4 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${cat.cls}`}>{f.categoryName}</span>
                      {f.emergency && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black flex items-center gap-0.5"><span className="material-symbols-outlined text-[12px]">emergency</span>24×7</span>}
                    </div>
                    {f.distanceKm != null && <span className="shrink-0 px-2.5 py-1 rounded-full bg-teal-700 text-white text-[11px] font-black flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px]">near_me</span>{f.distanceKm} km</span>}
                  </div>
                  <h3 className="font-heading font-black text-[15px] text-slate-900 mt-2 leading-snug">{f.name}</h3>
                  <p className="text-[11px] font-bold text-slate-500 mt-1 flex items-start gap-1"><span className="material-symbols-outlined text-[14px] mt-0.5">location_on</span><span>{f.address} · {f.city}</span></p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px] font-bold text-slate-600">
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[15px] text-teal-700">bed</span>{f.beds} beds</span>
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[15px] text-rose-600">monitor_heart</span>{f.icuBeds} ICU</span>
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[15px] text-amber-600">star</span>{f.rating}</span>
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[15px] text-teal-700">schedule</span>{f.timings}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {(f.services || []).slice(0, 4).map((s) => <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">{s}</span>)}
                    {(f.services || []).length > 4 && <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">+{f.services.length - 4}</span>}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-100">
                    <a href={`tel:${f.phone}`} className="flex-1 min-w-[110px] h-10 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700 flex items-center justify-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px]">call</span> Call now
                    </a>
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}`} target="_blank" rel="noreferrer" className="flex-1 min-w-[110px] h-10 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center justify-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px]">directions</span> Directions
                    </a>
                    <button onClick={() => setSelected(f.id)} className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-teal-800 text-xs font-black hover:bg-teal-50 flex items-center justify-center gap-1">
                      <span className="material-symbols-outlined text-[18px]">info</span>
                    </button>
                  </div>
                </article>
              );
            })}
            {facilities.length === 0 && (
              <div className="glass-card rounded-2xl p-8 text-center md:col-span-2 xl:col-span-3">
                <span className="material-symbols-outlined text-slate-400 text-[38px]">local_hospital</span>
                <p className="text-sm font-black text-slate-700 mt-1">No emergency facility found for this selection</p>
                <p className="text-xs text-slate-500 font-medium mt-1">Try "All cities" ya apna live location use karein. Emergency me turant 108 dial karein.</p>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-semibold text-amber-900 leading-relaxed flex items-start gap-2">
        <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">warning</span>
        <span>Ye page sirf navigation help ke liye hai. Emergency me pehle 108 / 112 call karein — facility ki bed availability phone par confirm karein. Synthetic dataset me distances aapke live location se calculate hote hain (straight-line), real road distance nahi.</span>
      </div>

      {/* Detail modal */}
      {sel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSelected(null)}>
          <div className="bg-white w-full sm:max-w-xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-glass overflow-hidden flex flex-col animate-fadeIn" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-br from-rose-700 to-rose-500 text-white p-5 relative">
              <button onClick={() => setSelected(null)} className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center"><span className="material-symbols-outlined text-[20px]">close</span></button>
              <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">{sel.categoryName}{sel.emergency ? ' · 24×7 Emergency' : ''}</span>
              <h2 className="font-heading font-black text-xl mt-2 pr-10 leading-tight">{sel.name}</h2>
              <p className="text-rose-50/90 text-xs font-bold mt-1">{sel.address}, {sel.city}, {sel.state}</p>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-2.5">
                {[{ l: 'Distance', v: sel.distanceKm != null ? `${sel.distanceKm} km` : '—', i: 'near_me' }, { l: 'Beds / ICU', v: `${sel.beds} / ${sel.icuBeds}`, i: 'bed' }, { l: 'Phone', v: sel.phone, i: 'call' }].map((x) => (
                  <div key={x.l} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[14px] text-rose-600">{x.i}</span>{x.l}</p>
                    <p className="font-heading font-black text-sm text-slate-900 mt-0.5 break-words">{x.v}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Emergency services</p>
                <div className="flex flex-wrap gap-1.5">{(sel.services || []).map((s) => <span key={s} className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">{s}</span>)}</div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <a href={`tel:${sel.phone}`} className="h-11 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700 flex items-center justify-center gap-1.5"><span className="material-symbols-outlined text-[18px]">call</span>Call facility</a>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${sel.lat},${sel.lng}`} target="_blank" rel="noreferrer" className="h-11 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 flex items-center justify-center gap-1.5"><span className="material-symbols-outlined text-[18px]">directions</span>Get directions</a>
              </div>
              <p className="text-[10px] font-semibold text-slate-400">Timings: {sel.timings} · Accreditation: {sel.accreditation || '—'} · Services synthetic dataset se hain — call karke confirm karein.</p>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
