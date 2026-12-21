import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import PageShell from '../../components/navigator/PageShell';
import { askChatbot, triageSymptoms, getMeta } from '../../services/navigator';
import { URGENCY } from '../../components/navigator/ui';

const WELCOME = {
  role: 'assistant',
  content: 'Namaste! Main SehatSaarthi AI hoon — aapka healthcare navigator. Symptoms batao, kaunse specialist se milna chahiye bataunga. Ya poochho: kisi ilaaj ka kharcha, hospital kaise dhoondhein, ya plan kaise banayein.\n\nMain diagnosis nahi karta — sirf sahi disha aur agla kadam batata hoon.',
};

const QUICK = [
  { text: 'Seene me dard aur dhakdhak ho rahi hai', icon: 'favorite' },
  { text: 'Ghutne me dard hai, operation ka kharcha kitna aayega?', icon: 'calculate' },
  { text: 'Mujhe achhe cardiologist ke paas jaana hai, kaise dhoondhun?', icon: 'local_hospital' },
  { text: 'Ayushman Bharat scheme me kaunse hospital cover hote hain?', icon: 'health_and_safety' },
];

const HISTORY_TO_PASS = 8;

export default function Assistant() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatErr, setChatErr] = useState('');
  const [meta, setMeta] = useState(null);

  const [symptom, setSymptom] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [triLoading, setTriLoading] = useState(false);
  const [triErr, setTriErr] = useState('');
  const [triage, setTriage] = useState(null);

  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, chatLoading]);
  useEffect(() => { getMeta().then(setMeta).catch(() => {}); }, []);

  const sendChat = async (text) => {
    const q = (text ?? input).trim();
    if (!q || chatLoading) return;
    setChatErr('');
    const history = messages.filter((m) => m !== WELCOME).slice(-HISTORY_TO_PASS).map((m) => ({ role: m.role, content: m.content }));
    const next = [...messages, { role: 'user', content: q }];
    setMessages(next);
    setInput('');
    setChatLoading(true);
    try {
      const res = await askChatbot(q, history);
      const reply = res.reply || res.message || 'Sorry, koi jawab nahi mila.';
      setMessages([...next, { role: 'assistant', content: reply }]);
    } catch (e) {
      setChatErr(e?.response?.data?.message || 'AI assistant is temporarily busy. Please try again.');
    } finally {
      setChatLoading(false);
    }
  };

  const runTriage = async (text) => {
    const s = (text ?? symptom).trim();
    if (s.length < 3) { setTriErr('Please apne lakshan kam se kam 3 akshar me likhein.'); return; }
    setTriErr(''); setTriLoading(true); setTriage(null);
    try {
      const data = await triageSymptoms({ message: s, language: 'Hinglish', age: age || undefined, gender: gender || undefined });
      setTriage(data);
    } catch (e) {
      setTriErr(e?.response?.data?.message || 'Guidance is temporarily unavailable. Please try again.');
    } finally {
      setTriLoading(false);
    }
  };

  const u = triage ? (URGENCY[triage.urgency] || URGENCY.routine) : null;

  return (
    <PageShell
      title="AI Health Assistant"
      subtitle="Symptom se specialist tak — general guidance, urgency aur agle kadam. Yeh diagnosis nahi hai."
      icon="smart_toy"
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Chat */}
        <section className="lg:col-span-3 glass-card rounded-2xl flex flex-col h-[640px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between bg-white/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-700 to-emerald-500 text-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">smart_toy</span>
              </div>
              <div>
                <p className="text-sm font-black text-slate-900 leading-tight">SehatSaarthi AI</p>
                <p className="text-[10px] font-bold text-emerald-600 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online · Hindi / English / Hinglish</p>
              </div>
            </div>
            <button onClick={() => { setMessages([WELCOME]); setChatErr(''); }} className="text-[11px] font-black text-slate-500 hover:text-teal-700 flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100">
              <span className="material-symbols-outlined text-[16px]">restart_alt</span> New chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-slate-50/40">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap font-medium ${
                  m.role === 'user' ? 'bg-teal-700 text-white rounded-br-md shadow-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-2xs'
                }`}>
                  {m.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-slate-500">
                  <span className="material-symbols-outlined text-teal-600 text-[18px] animate-spin">progress_activity</span> Soch raha hoon…
                </div>
              </div>
            )}
            {chatErr && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{chatErr}</div>}
            <div ref={endRef} />
          </div>

          {messages.length <= 1 && (
            <div className="px-4 pt-3 flex flex-wrap gap-2 bg-white/60 border-t border-slate-100">
              {QUICK.map((q) => (
                <button key={q.text} onClick={() => sendChat(q.text)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-black hover:bg-teal-100 transition-all">
                  <span className="material-symbols-outlined text-[15px]">{q.icon}</span>{q.text}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); sendChat(); }} className="p-3.5 bg-white/70 border-t border-slate-200/80 flex items-center gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Apna sawaal ya symptom likhein…" className="flex-1 h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400" />
            <button type="submit" disabled={chatLoading || !input.trim()} className="h-11 px-4 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 hover:shadow-md transition-all">
              <span className="material-symbols-outlined text-[19px]">send</span> Send
            </button>
          </form>
        </section>

        {/* Triage panel */}
        <section className="lg:col-span-2 flex flex-col gap-5">
          <div className="glass-card rounded-2xl p-5">
            <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-teal-700">stethoscope</span> Specialist Guidance
            </h2>
            <p className="text-xs text-slate-500 font-semibold mt-1">Apne lakshan likhein — hum batayenge kaunse specialist se milna chahiye aur kitni jaldi.</p>

            <textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} rows={3} placeholder="e.g. 2 din se seene me dard aur dhakdhak ho rahi hai, thoda saans bhi phoolti hai" className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400 resize-none" />
            <div className="grid grid-cols-2 gap-2 mt-2">
              <input value={age} onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="Age (optional)" className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                <option value="">Gender (optional)</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            {triErr && <p className="mt-2 text-xs font-bold text-rose-700">{triErr}</p>}
            <button onClick={() => runTriage()} disabled={triLoading} className="mt-3 w-full h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60 hover:shadow-md transition-all">
              {triLoading ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">auto_awesome</span>}
              {triLoading ? 'Analysing symptoms…' : 'Get Specialist Guidance'}
            </button>
            <p className="mt-2 text-[10px] text-slate-400 font-semibold leading-relaxed">AI general guidance deta hai — yeh diagnosis nahi hai aur doctor ki salah ka replacement nahi hai.</p>
          </div>

          {triage && (
            <div className="glass-card rounded-2xl p-5 animate-fadeIn">
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${u.cls}`}>
                  <span className="material-symbols-outlined text-[14px]">{u.icon}</span>{u.label}
                </span>
                <span className="text-[10px] font-black text-slate-400 uppercase">{triage.engine === 'gemini' ? 'Gemini AI' : 'Rule engine'}</span>
              </div>

              {triage.urgency === 'emergency' && (
                <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-black text-rose-800 flex items-start gap-2">
                  <span className="material-symbols-outlined text-[20px]">emergency</span>
                  <div>
                    {triage.recommendedAction}
                    <div className="flex gap-2 mt-2">
                      <a href="tel:108" className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-black">Call 108</a>
                      <Link to="/patient/emergency" className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 text-[11px] font-black">Emergency Finder</Link>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 rounded-2xl bg-teal-50 border border-teal-200 p-3.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-teal-700">Recommended specialty</p>
                <p className="font-heading font-black text-xl text-teal-900 mt-0.5">{triage.specialty}</p>
                <p className="text-[10px] font-bold text-teal-700 mt-0.5">Confidence ~{Math.round((triage.specialtyConfidence || 0) * 100)}%</p>
              </div>

              <p className="text-sm font-medium text-slate-700 leading-relaxed mt-3.5 whitespace-pre-wrap">{triage.summary}</p>

              {triage.possibleAreas?.length > 0 && (
                <div className="mt-3.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Areas to discuss with the doctor</p>
                  <div className="flex flex-wrap gap-1.5">{triage.possibleAreas.map((a, i) => <span key={i} className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">{a}</span>)}</div>
                </div>
              )}

              {triage.suggestedTests?.length > 0 && (
                <div className="mt-3.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Tests a doctor may consider</p>
                  <ul className="space-y-1">{triage.suggestedTests.map((t, i) => <li key={i} className="text-xs font-bold text-slate-700 flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px] text-sky-600">science</span>{t}</li>)}</ul>
                </div>
              )}

              {triage.redFlags?.length > 0 && (
                <div className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-rose-700 mb-1.5">Go to hospital immediately if…</p>
                  <ul className="space-y-1">{triage.redFlags.map((t, i) => <li key={i} className="text-xs font-bold text-rose-800 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] mt-0.5">warning</span>{t}</li>)}</ul>
                </div>
              )}

              {triage.questionsToAsk?.length > 0 && (
                <div className="mt-3.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Questions to ask the doctor</p>
                  <ul className="space-y-1">{triage.questionsToAsk.map((t, i) => <li key={i} className="text-xs font-semibold text-slate-600 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] text-teal-600 mt-0.5">help</span>{t}</li>)}</ul>
                </div>
              )}

              {triage.urgency !== 'emergency' && (
                <div className="flex flex-wrap gap-2 mt-4">
                  <button onClick={() => navigate(`/patient/find-care?specialty=${encodeURIComponent(triage.specialty)}`)} className="flex-1 min-w-[140px] px-3 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 flex items-center justify-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">local_hospital</span> Find {triage.specialty} care
                  </button>
                  <button onClick={() => navigate(`/patient/estimator?specialty=${encodeURIComponent(triage.specialty)}`)} className="flex-1 min-w-[140px] px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50 flex items-center justify-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">calculate</span> Estimate cost
                  </button>
                </div>
              )}
              <p className="mt-3 text-[10px] text-slate-400 font-semibold leading-relaxed">{triage.disclaimer}</p>
            </div>
          )}

          {!triage && meta && (
            <div className="glass-card rounded-2xl p-5">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">Specialties available in Find Care</p>
              <div className="flex flex-wrap gap-1.5">
                {meta.specialties.slice(0, 14).map((s) => (
                  <Link key={s} to={`/patient/find-care?specialty=${encodeURIComponent(s)}`} className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-600 hover:border-teal-300 hover:text-teal-800">{s}</Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
