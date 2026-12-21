import { useEffect, useRef, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import {
  getDocSamples, getDocuments, analyzeDocument, deleteDocument, fmtDateTime,
} from '../../services/navigator';
import { FINDING_STATUS } from '../../components/navigator/ui';

const KINDS = [
  { id: 'lab_report', label: 'Lab report' },
  { id: 'prescription', label: 'Prescription' },
  { id: 'bill', label: 'Hospital bill' },
  { id: 'discharge', label: 'Discharge summary' },
  { id: 'other', label: 'Other' },
];
const LANGS = ['Hinglish', 'Hindi', 'English'];
const SOURCE_LABEL = {
  sample: { label: 'Synthetic sample', cls: 'bg-violet-50 text-violet-700 border-violet-200', icon: 'science' },
  text: { label: 'Pasted text', cls: 'bg-sky-50 text-sky-700 border-sky-200', icon: 'edit_note' },
  image: { label: 'Photo', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'image' },
};

export default function ReportAnalyzer() {
  const [samples, setSamples] = useState([]);
  const [history, setHistory] = useState([]);
  const [histLoading, setHistLoading] = useState(true);
  const [histErr, setHistErr] = useState('');

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('lab_report');
  const [language, setLanguage] = useState('Hinglish');
  const [text, setText] = useState('');
  const [image, setImage] = useState(null); // { name, dataUrl, mimeType, size }
  const [source, setSource] = useState('text'); // sample | text | image
  const [imageErr, setImageErr] = useState('');

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const [showExtracted, setShowExtracted] = useState(false);
  const fileRef = useRef(null);
  const resultRef = useRef(null);

  const loadHistory = async () => {
    setHistLoading(true); setHistErr('');
    try {
      const rows = await getDocuments();
      setHistory(rows || []);
    } catch (e) {
      setHistErr(e?.response?.data?.message || 'Could not load your analysed documents');
    } finally { setHistLoading(false); }
  };

  useEffect(() => {
    getDocSamples().then((s) => setSamples(s || [])).catch(() => {});
    loadHistory();
  }, []);

  const pickSample = (s) => {
    setTitle(s.title); setKind(s.kind || 'lab_report'); setText(s.text); setSource('sample');
    setImage(null); setImageErr(''); setErr('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const onTextChange = (v) => {
    setText(v);
    if (source === 'sample') setSource('text');
  };

  const onFile = (e) => {
    setImageErr(''); setErr('');
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { setImageErr('Please upload an image file (JPG, PNG, WebP or HEIC).'); return; }
    if (f.size > 5 * 1024 * 1024) { setImageErr('Image is larger than 5 MB. Please upload a smaller / compressed image.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      setImage({ name: f.name, dataUrl: String(reader.result), mimeType: f.type, size: f.size });
      setSource('image');
      if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ''));
    };
    reader.onerror = () => setImageErr('Could not read this image. Please try another file.');
    reader.readAsDataURL(f);
  };

  const clearImage = () => {
    setImage(null); setImageErr(''); setSource('text');
    if (fileRef.current) fileRef.current.value = '';
  };

  const useSampleSource = () => {
    setImage(null); setSource('text'); setImageErr('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (source === 'image' && !image) { setErr('Please choose an image to analyse, or paste text instead.'); return; }
    if (source !== 'image' && text.trim().length < 15) { setErr('Please paste at least 15 characters of report text, load a sample, or upload an image.'); return; }
    setBusy(true); setResult(null); setShowExtracted(false);
    try {
      const body = {
        title: title.trim() || 'Medical document', kind, language,
        source: source === 'image' ? 'image' : source === 'sample' ? 'sample' : 'text',
        text: source === 'image' ? '' : text,
        imageBase64: source === 'image' && image ? image.dataUrl : '',
        mimeType: image?.mimeType || 'image/jpeg',
      };
      const res = await analyzeDocument(body);
      setResult(res.data);
      setShowExtracted(false);
      setHistory((h) => [res.data, ...h.filter((d) => d._id !== res.data._id)]);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (e2) {
      setErr(e2?.response?.data?.message || 'AI report analyser is busy right now. Please try again in a moment.');
    } finally { setBusy(false); }
  };

  const removeDoc = async (id) => {
    if (!window.confirm('Delete this analysed report from your history?')) return;
    try {
      await deleteDocument(id);
      setHistory((h) => h.filter((d) => d._id !== id));
      if (result?._id === id) setResult(null);
    } catch (e) {
      setHistErr(e?.response?.data?.message || 'Could not delete document');
    }
  };

  const openDoc = (d) => {
    setResult(d); setShowExtracted(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  return (
    <PageShell
      title="AI Report Analyser"
      subtitle="Lab report, prescription ya bill ka photo upload karein ya text paste karein — AI simple language me samjhayega, key findings nikalega aur doctor se poochhne wale sawaal degA."
      icon="document_scanner"
      actions={
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-violet-50 text-violet-800 border border-violet-200">
          <span className="material-symbols-outlined text-[13px]">auto_awesome</span> Photo &amp; Text Reader
        </span>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Input */}
        <section className="xl:col-span-5 space-y-4">
          <form onSubmit={submit} className="glass-card rounded-2xl p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">Try a synthetic sample</label>
                <span className="text-[10px] font-bold text-violet-600">Demo data · not a real patient</span>
              </div>
              <div className="space-y-2">
                {samples.map((s) => (
                  <button key={s.id} type="button" onClick={() => pickSample(s)} className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${source === 'sample' && text === s.text ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-500/20' : 'border-slate-200 bg-white hover:border-violet-300'}`}>
                    <span className="material-symbols-outlined text-violet-700 text-[20px]">description</span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 leading-snug">{s.title}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Synthetic sample report</p>
                    </div>
                  </button>
                ))}
                {samples.length === 0 && <p className="text-[11px] font-semibold text-slate-400">Loading samples…</p>}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-slate-200" /><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">or your own document</span><div className="flex-1 h-px bg-slate-200" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Title (optional)</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. CBC report — June" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Document type</label>
                <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                  {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Explain in</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                  {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            {/* Image upload */}
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Upload report photo</label>
              {image ? (
                <div className="rounded-xl border border-teal-300 bg-teal-50 p-3 flex items-center gap-3">
                  <img src={image.dataUrl} alt="Report preview" className="w-16 h-16 rounded-lg object-cover border border-teal-200 bg-white" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black text-slate-900 truncate">{image.name}</p>
                    <p className="text-[10.5px] font-bold text-teal-700">{(image.size / 1024).toFixed(0)} KB · AI is photo ko padhega</p>
                  </div>
                  <button type="button" onClick={clearImage} className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 flex items-center justify-center"><span className="material-symbols-outlined text-[18px]">close</span></button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-teal-400 hover:bg-teal-50/40 px-4 py-5 cursor-pointer transition-colors">
                  <span className="material-symbols-outlined text-teal-700 text-[28px]">add_photo_alternate</span>
                  <span className="text-xs font-black text-slate-700">Click to upload report photo</span>
                  <span className="text-[10px] font-semibold text-slate-400">JPG, PNG or WebP · max 5 MB · clear, well-lit photo works best</span>
                  <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
                </label>
              )}
              {imageErr && <p className="mt-1.5 text-[11px] font-bold text-rose-700">{imageErr}</p>}
            </div>

            {/* Text */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">Or paste report text</label>
                {source === 'sample' && (
                  <button type="button" onClick={useSampleSource} className="text-[10px] font-black text-teal-700 hover:underline">Clear sample</button>
                )}
              </div>
              <textarea rows={5} value={text} onChange={(e) => onTextChange(e.target.value)} placeholder="Paste values from your lab report / prescription / bill here…" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-y" />
              <p className="mt-1 text-[10px] font-semibold text-slate-400">Tip: photo aur text dono ho to AI dono ko padhkar behtar summary dega.</p>
            </div>

            {err && <ErrorBox message={err} />}
            <button type="submit" disabled={busy} className="w-full h-12 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60 hover:shadow-md transition-all">
              {busy ? <span className="material-symbols-outlined text-[20px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[20px]">auto_awesome</span>}
              {busy ? (source === 'image' ? 'Reading image & summarising…' : 'Analysing report…') : 'Analyse & simplify report'}
            </button>
            <p className="text-[10px] font-semibold text-slate-400 text-center leading-relaxed">AI explanation only — no diagnosis, no prescription. Values ko reference range ke hisaab se flag karta hai. Doctor ki salah hamesha zaroori hai.</p>
          </form>
        </section>

        {/* Result + history */}
        <section className="xl:col-span-7 space-y-5">
          <div ref={resultRef} className="scroll-mt-24">
            {busy && (
              <div className="glass-card rounded-2xl p-8">
                <Spinner label={source === 'image' ? 'Report padhi ja rahi hai, simple bhasha mein samjha rahe hain…' : 'Report simplify ki ja rahi hai…'} />
                <p className="text-center text-[11px] font-semibold text-slate-400 -mt-4">Report padhne mein 10–20 second lag sakte hain. Please wait…</p>
              </div>
            )}
            {!busy && !result && (
              <div className="glass-card rounded-2xl p-8 text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center"><span className="material-symbols-outlined text-violet-700 text-[30px]">document_scanner</span></div>
                <h3 className="font-heading font-black text-lg text-slate-900 mt-3">Report ka photo ya text daalein</h3>
                <p className="text-xs text-slate-500 font-medium mt-1 max-w-lg mx-auto">AI aapko simple language me batayega ki report me kya likha hai, kaunsi values normal range se bahar hain, kya risk flags hain aur doctor se kya poochna chahiye.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 text-left">
                  {[
                    { i: 'image', t: 'Photo se padhein', d: 'Report ki photo upload karein, AI text padhkar samjhata hai' },
                    { i: 'translate', t: 'Simple summary', d: 'Hinglish / Hindi / English me' },
                    { i: 'quiz', t: 'Doctor questions', d: 'Consultation ke liye ready' },
                  ].map((x) => (
                    <div key={x.t} className="rounded-xl border border-slate-200 bg-white p-3">
                      <span className="material-symbols-outlined text-teal-700 text-[20px]">{x.i}</span>
                      <p className="text-xs font-black text-slate-800 mt-1">{x.t}</p>
                      <p className="text-[10.5px] font-semibold text-slate-500">{x.d}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!busy && result && (
              <div className="space-y-4 animate-fadeIn">
                <ResultCard doc={result} showExtracted={showExtracted} onToggleExtracted={() => setShowExtracted((v) => !v)} />
              </div>
            )}
          </div>

          {/* History */}
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">history</span> Analysed documents <span className="text-xs font-black text-slate-400">({history.length})</span></h3>
              <button onClick={loadHistory} className="text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">refresh</span>Refresh</button>
            </div>
            {histErr && <ErrorBox message={histErr} onRetry={loadHistory} />}
            {histLoading && <Spinner label="Loading history…" />}
            {!histLoading && history.length === 0 && <p className="text-xs font-semibold text-slate-500 py-3 text-center">Abhi tak koi document analyse nahi kiya. Upar se sample ya apna report try karein.</p>}
            <div className="space-y-2">
              {history.map((d) => {
                const src = SOURCE_LABEL[d.source] || SOURCE_LABEL.text;
                const active = result?._id === d._id;
                const flags = d.summary?.riskFlags?.length || 0;
                return (
                  <div key={d._id} className={`rounded-xl border p-3 flex items-start gap-3 transition-all ${active ? 'border-teal-400 bg-teal-50/50' : 'border-slate-200 bg-white hover:border-teal-300'}`}>
                    <button onClick={() => openDoc(d)} className="flex items-start gap-2.5 flex-1 min-w-0 text-left">
                      <span className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 text-teal-700 flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[19px]">{src.icon}</span></span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{d.title}</p>
                        <p className="text-[10.5px] font-bold text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-black ${src.cls}`}>{src.label}</span>
                          <span>{fmtDateTime(d.createdAt)}</span>
                          {flags > 0 && <span className="text-rose-700 font-black">{flags} risk flag{flags > 1 ? 's' : ''}</span>}
                        </p>
                      </div>
                    </button>
                    <button onClick={() => removeDoc(d._id)} className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0" title="Delete"><span className="material-symbols-outlined text-[17px]">delete</span></button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function ResultCard({ doc, showExtracted, onToggleExtracted }) {
  const s = doc.summary || {};
  const src = SOURCE_LABEL[doc.source] || SOURCE_LABEL.text;
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${src.cls}`}>{src.label}</span>
          <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black uppercase">{String(doc.kind || '').replace('_', ' ')}</span>
          {doc.aiModel && <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">{doc.aiModel}</span>}
        </div>
        <h2 className="font-heading font-black text-xl mt-2 leading-tight">{doc.title}</h2>
        <p className="text-[11px] font-bold text-teal-50/90 mt-1">Analysed {fmtDateTime(doc.createdAt)}</p>
      </div>

      <div className="p-5 space-y-5">
        {/* Plain summary */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-wider text-teal-700 mb-1.5 flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">chat</span> Simple explanation</p>
          <p className="text-sm font-medium text-slate-700 leading-relaxed whitespace-pre-wrap">{s.plainSummary || 'No summary available.'}</p>
        </div>

        {/* Risk flags */}
        {s.riskFlags?.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-wider text-rose-700 mb-2 flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">warning</span> Please note — show these to a doctor soon</p>
            <ul className="space-y-1.5">
              {s.riskFlags.map((f, i) => <li key={i} className="text-xs font-bold text-rose-900 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] text-rose-600 mt-0.5">priority_high</span>{f}</li>)}
            </ul>
          </div>
        )}

        {/* Key findings */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">Key findings <span className="text-slate-400 normal-case tracking-normal font-bold">· status reference range ke hisaab se</span></p>
          {s.keyFindings?.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left">
                <thead><tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500"><th className="px-3.5 py-2.5">Test / Finding</th><th className="px-3.5 py-2.5">Value</th><th className="px-3.5 py-2.5">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {s.keyFindings.map((k, i) => (
                    <tr key={i} className="bg-white">
                      <td className="px-3.5 py-2.5 text-xs font-black text-slate-800">{k.label}</td>
                      <td className="px-3.5 py-2.5 text-xs font-bold text-slate-700">{k.value}</td>
                      <td className="px-3.5 py-2.5"><span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-black capitalize ${FINDING_STATUS[k.status] || FINDING_STATUS.unknown}`}>{k.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-xs font-semibold text-slate-500">Is document me koi structured finding nahi mili.</p>}
        </div>

        {/* Questions */}
        {s.questionsForDoctor?.length > 0 && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-violet-700 mb-2 flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">quiz</span> Questions to ask your doctor</p>
            <ol className="space-y-1.5">
              {s.questionsForDoctor.map((q, i) => (
                <li key={i} className="flex items-start gap-2 text-xs font-semibold text-slate-700">
                  <span className="w-5 h-5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>{q}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Extracted text */}
        {doc.extractedText && (
          <div>
            <button onClick={onToggleExtracted} className="text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1">
              <span className="material-symbols-outlined text-[17px]">{showExtracted ? 'expand_less' : 'expand_more'}</span>
              {showExtracted ? 'Hide' : 'Show'} extracted text {doc.source === 'image' ? '(photo se nikala gaya text)' : ''}
            </button>
            {showExtracted && (
              <pre className="mt-2 rounded-xl bg-slate-900 text-slate-100 p-3.5 text-[11px] font-mono whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">{doc.extractedText}</pre>
            )}
          </div>
        )}

        <p className="text-[10px] font-semibold text-slate-400 leading-relaxed border-t border-slate-100 pt-3">Ye AI-generated explanation hai — koi diagnosis ya ilaaj ki salah nahi. Findings sirf report me printed reference range ke against hain; lab ki apni range alag ho sakti hai. Apne doctor ko report zaroor dikhayein.</p>
      </div>
    </div>
  );
}
