import { useRef, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import { verifyClaim } from '../../services/navigator';
import { VERDICT } from '../../components/navigator/ui';

const SAMPLES = [
  {
    id: 'scam-ad',
    label: 'Suspicious ad (scam)',
    icon: 'campaign',
    text: 'MIRACLE CURE ALERT! Baba Ji has a 100% guaranteed cure for all diseases — diabetes, cancer, thyroid, every illness for only ₹999! No surgery needed, just 7 days for a permanent cure. Limited seats, book today only, pay in advance. Cash only, no bill. Or the disease gets worse!',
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
    if (text.trim().length < 10) { setErr('Please paste at least 10 characters of claim, message, advice or bill text.'); return; }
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
      subtitle="Paste any health claim, WhatsApp forward, advertisement or hospital bill — AI and rules will find red flags and tell you how reliable it is."
      icon="fact_check"
      actions={
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200">
          <span className="material-symbols-outlined text-[13px]">gpp_maybe</span> Misinformation &amp; fraud detection
        </span>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="xl:col-span-6 flex flex-col">
          <form onSubmit={submit} className="glass-card rounded-2xl p-5 space-y-4 h-full flex flex-col">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Try a sample</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SAMPLES.map((s) => (
                  <button key={s.id} type="button" onClick={() => pickSample(s)} className="text-left p-2.5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-all flex items-start gap-2">
                    <span className="material-symbols-outlined text-teal-700 text-[19px] shrink-0 mt-0.5">{s.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-snug">{s.label}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 flex flex-col">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Paste claim / message / bill text</label>
              <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. a WhatsApp message, clinic advertisement, medical advice, or hospital bill text…" className="w-full flex-1 min-h-[160px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-y" />
              <div className="flex justify-between mt-1.5 text-xs font-semibold text-slate-400"><span>{text.trim().length} characters</span>{text && <button type="button" onClick={() => { setText(''); setResult(null); setErr(''); }} className="font-bold text-slate-500 hover:text-rose-600">Clear</button>}</div>
            </div>
            {err && <ErrorBox message={err} />}
            <button type="submit" disabled={busy} className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 hover:shadow-md transition-all">
              {busy ? <span className="material-symbols-outlined text-[20px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[20px]">fact_check</span>}
              {busy ? 'Checking reliability…' : 'Check reliability'}
            </button>
            <p className="text-xs font-medium text-slate-400 text-center leading-relaxed">Checked with AI plus red-flag rules. This is not legal or medical verification.</p>
          </form>
        </section>

        <section className="xl:col-span-6 flex flex-col" ref={resultRef}>
          {busy && <div className="glass-card rounded-2xl p-8 h-full flex items-center justify-center"><Spinner label="Scanning for red flags…" /></div>}

          {!busy && !result && (
            <div className="glass-card rounded-2xl p-6 h-full flex flex-col justify-between">
              <div className="text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center"><span className="material-symbols-outlined text-rose-600 text-[26px]">gpp_maybe</span></div>
                <h3 className="font-heading font-black text-lg text-slate-900 mt-3">Check before you trust any health information</h3>
                <p className="text-sm text-slate-600 font-medium mt-1.5 max-w-lg mx-auto">SehatSaarthi scans claims, clinic ads, and bills for common medical fraud &amp; misinformation patterns.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-5">
                {[
                  { t: '100% / Guaranteed cure', d: 'Claims promising guaranteed recovery' },
                  { t: 'Miracle / instant cure', d: 'Unverified overnight healing claims' },
                  { t: 'Pressure tactics', d: 'Today-only offers or advance cash push' },
                  { t: 'Unregistered practitioner', d: 'Missing MCI/NMC or hospital registration' },
                  { t: 'Suspiciously low price', d: 'Bait pricing far below realistic cost' },
                  { t: 'No bill / cash only', d: 'Refusal to issue itemised GST/hospital bills' },
                  { t: 'All-disease wonder drug', d: 'Single pill/tonic curing unrelated diseases' },
                  { t: 'Fear appeals', d: 'Panic-inducing urgency to force payment' },
                ].map((f) => (
                  <div key={f.t} className="rounded-xl bg-white border border-slate-200/80 p-3 flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-rose-600 text-[18px] shrink-0 mt-0.5">flag</span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{f.t}</p>
                      <p className="text-xs font-medium text-slate-500 mt-0.5">{f.d}</p>
                    </div>
                  </div>
                ))}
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
                      <span>No obvious red flag found. But this is not proof that the information is genuine — always verify with a qualified doctor and ask for the bill / prescription / registration number.</span>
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
                  <span>Important: not finding red flags is not proof that something is genuine, and finding a flag is not a ruling of legal fraud. Before paying money, always check the hospital's registration, the doctor's degree and the itemised bill. If you suspect something, report it on 104 / 1915.</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
