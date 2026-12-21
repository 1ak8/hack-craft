import { useRef, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import { verifyClaim } from '../../services/navigator';
import { VERDICT } from '../../components/navigator/ui';

const SAMPLES = [
  {
    id: 'scam-ad',
    label: 'Suspicious ad (scam)',
    icon: 'campaign',
    text: 'MIRACLE CURE ALERT! Baba Ji ka 100% guaranteed cure for all diseases — diabetes, cancer, thyroid sab bimariyon ka ilaaj only ₹999! No surgery needed, bina operation sirf 7 din me permanent cure. Limited seats, sirf aaj book karo, advance payment karein. Cash only, no bill. Warna der se ilaaj khatam!',
  },
  {
    id: 'genuine-bill',
    label: 'Normal itemised hospital bill',
    icon: 'receipt_long',
    text: 'City Care Multispeciality Hospital, Sitapur. GSTIN: 09AABCC1234F1Z5 | Reg. No. UP/HOSP/2019/4521. Patient: Demo Patient, IPD No. 24519, Date: 12-May-2026. Items: Consultation (Dr. R. Sharma, MD) ₹500; CBC + Sugar ₹450; ECG ₹350; Room (General, 2 days @ ₹1,200) ₹2,400; Medicines as per bill ₹1,850; Nursing charges ₹600. Subtotal ₹6,150; GST @5% ₹308; Total payable ₹6,458. Discharge summary and itemised bill provided. For queries contact hospital helpdesk.',
  },
  {
    id: 'mixed-forward',
    label: 'Forwarded WhatsApp advice',
    icon: 'forward',
    text: 'WhatsApp forward: Dr. Sharma says this imported wonder drug is a secret formula that cures all diseases. Guaranteed cure in 3 days, no side effects, only today 80% off! Pay now to confirm your order. Otherwise the disease will become worse and you will die.',
  },
];

const SEV_STYLE = {
  high: { cls: 'bg-rose-50 text-rose-700 border-rose-200', bar: 'bg-rose-500', label: 'High' },
  medium: { cls: 'bg-amber-50 text-amber-800 border-amber-200', bar: 'bg-amber-500', label: 'Medium' },
  low: { cls: 'bg-sky-50 text-sky-700 border-sky-200', bar: 'bg-sky-500', label: 'Low' },
};

function TrustRing({ score, verdict }) {
  const r = 46; const c = 2 * Math.PI * r;
  const color = verdict === 'likely_genuine' ? '#059669' : verdict === 'caution' ? '#d97706' : '#e11d48';
  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
        <circle cx="55" cy="55" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-heading font-black text-3xl leading-none" style={{ color }}>{score}</span>
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 mt-0.5">Trust score</span>
      </div>
    </div>
  );
}

export default function ClaimCheck() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const resultRef = useRef(null);

  const pickSample = (s) => {
    setText(s.text); setErr(''); setResult(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (text.trim().length < 10) { setErr('Kam se kam 10 characters ka claim, message, advice ya bill text paste karein.'); return; }
    setBusy(true); setErr(''); setResult(null);
    try {
      const data = await verifyClaim(text.trim());
      setResult(data);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (e2) {
      setErr(e2?.response?.data?.message || 'Check failed. Please try again.');
    } finally { setBusy(false); }
  };

  const verdict = result ? (VERDICT[result.verdict] || VERDICT.caution) : null;
  const counts = result ? {
    high: result.flags.filter((f) => f.severity === 'high').length,
    medium: result.flags.filter((f) => f.severity === 'medium').length,
    low: result.flags.filter((f) => f.severity === 'low').length,
  } : null;

  return (
    <PageShell
      title="Claim & Bill Check"
      subtitle="Koi bhi health claim, WhatsApp forward, advertisement ya hospital bill paste karein — AI aur rules red flags dhoondh kar reliability batayenge."
      icon="fact_check"
      actions={
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200">
          <span className="material-symbols-outlined text-[13px]">gpp_maybe</span> Misinformation &amp; fraud detection
        </span>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 space-y-4">
          <form onSubmit={submit} className="glass-card rounded-2xl p-5 space-y-3.5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">Try a sample</p>
              <div className="space-y-2">
                {SAMPLES.map((s) => (
                  <button key={s.id} type="button" onClick={() => pickSample(s)} className="w-full text-left px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-all flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-teal-700 text-[20px]">{s.icon}</span>
                    <div>
                      <p className="text-xs font-black text-slate-900 leading-snug">{s.label}</p>
                      <p className="text-[10px] font-semibold text-slate-400 truncate max-w-[260px]">{s.text.slice(0, 60)}…</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Paste claim / message / bill text</label>
              <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. WhatsApp message, clinic advertisement, medical advice, ya hospital bill ka text…" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-y" />
              <div className="flex justify-between mt-1 text-[10px] font-semibold text-slate-400"><span>{text.trim().length} characters</span>{text && <button type="button" onClick={() => { setText(''); setResult(null); setErr(''); }} className="font-black text-slate-500 hover:text-rose-600">Clear</button>}</div>
            </div>
            {err && <ErrorBox message={err} />}
            <button type="submit" disabled={busy} className="w-full h-12 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60 hover:shadow-md transition-all">
              {busy ? <span className="material-symbols-outlined text-[20px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[20px]">fact_check</span>}
              {busy ? 'Checking reliability…' : 'Check reliability'}
            </button>
            <p className="text-[10px] font-semibold text-slate-400 text-center leading-relaxed">Hybrid engine: rule-based red-flag detection + Gemini AI. Ye legal ya medical verification nahi hai.</p>
          </form>
        </section>

        <section className="xl:col-span-7" ref={resultRef}>
          {busy && <div className="glass-card rounded-2xl p-8"><Spinner label="Scanning for red flags…" /></div>}

          {!busy && !result && (
            <div className="glass-card rounded-2xl p-8 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center"><span className="material-symbols-outlined text-rose-600 text-[30px]">gpp_maybe</span></div>
              <h3 className="font-heading font-black text-lg text-slate-900 mt-3">Health info par bharosa karne se pehle check karein</h3>
              <p className="text-xs text-slate-500 font-medium mt-1 max-w-lg mx-auto">SehatSaarthi in red flags ko pakadta hai: 100% cure / guaranteed ilaaj, miracle or instant cure, sirf aaj / advance payment pressure, unregistered practitioner, suspiciously low price, no bill / cash only, all-disease wonder drugs, aur fear appeals.</p>
              <div className="flex flex-wrap justify-center gap-1.5 mt-4">
                {['Guaranteed cure', 'Miracle cure', 'Pressure tactic', 'Unregistered practitioner', 'Too-good price', 'No documentation', 'Wonder drug', 'Fear appeal'].map((t) => <span key={t} className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[10.5px] font-bold text-slate-600">{t}</span>)}
              </div>
            </div>
          )}

          {!busy && result && verdict && (
            <div className="glass-card rounded-2xl overflow-hidden animate-fadeIn">
              <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 border-b border-slate-100">
                <TrustRing score={result.trustScore} verdict={result.verdict} />
                <div className="flex-1 text-center sm:text-left">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-black ${verdict.cls}`}>
                    <span className="material-symbols-outlined text-[18px]">{verdict.icon}</span>{verdict.label}
                  </span>
                  <p className="text-sm font-semibold text-slate-700 leading-relaxed mt-2.5">{result.explanation}</p>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                    <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[10.5px] font-black text-rose-700">{counts.high} high-severity flag{counts.high === 1 ? '' : 's'}</span>
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-black text-amber-800">{counts.medium} medium</span>
                    <span className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[10.5px] font-black text-sky-700">{counts.low} low</span>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-2.5"><span className="material-symbols-outlined text-rose-600">flag</span> Red flags found ({result.flags.length})</h3>
                  {result.flags.length === 0 ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-900 flex items-start gap-2">
                      <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
                      <span>Koi obvious red flag nahi mila. Lekin ye proof nahi hai ki information genuine hai — hamesha qualified doctor se verify karein aur bill / prescription / registration number zaroor maangein.</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {result.flags.map((f, i) => {
                        const sev = SEV_STYLE[f.severity] || SEV_STYLE.medium;
                        return (
                          <div key={i} className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex">
                            <div className={`w-1.5 shrink-0 ${sev.bar}`} />
                            <div className="p-3.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${sev.cls}`}>{sev.label} severity</span>
                                <span className="text-[11px] font-black text-slate-700 capitalize">{String(f.type || '').replace(/_/g, ' ')}</span>
                              </div>
                              {f.quote && <p className="mt-2 text-xs font-bold text-slate-800 bg-slate-50 border-l-2 border-slate-300 px-3 py-1.5 rounded-r-lg italic">“{f.quote}”</p>}
                              {f.explanation && <p className="mt-1.5 text-[11.5px] font-semibold text-slate-600 leading-relaxed">{f.explanation}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-bold text-slate-500">
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-teal-700">memory</span>Method: {result.method || 'rules'}</span>
                  {result.aiModel && <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-violet-700">auto_awesome</span>Model: {result.aiModel}</span>}
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px] text-slate-500">history</span>Saved to your history</span>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-semibold text-amber-900 leading-relaxed flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">info</span>
                  <span>Important: red flags ka na milna genuine hone ka proof nahi hai, aur flag milna legal fraud ka faisla nahi hai. Paisa dene se pehle hospital ki registration, doctor ki degree aur itemised bill zaroor check karein. Shaq ho to 104 / 1915 par report karein.</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
