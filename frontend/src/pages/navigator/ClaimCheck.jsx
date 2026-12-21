import { useEffect, useRef, useState } from 'react';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import {
  verifyClaim, auditBill, dismissBillFinding, importBillToPlan, getPlans, getMeta, inr,
} from '../../services/navigator';
import { VERDICT } from '../../components/navigator/ui';

const BILL_SAMPLE_LINES = [
  { description: 'Specialist Consultation', category: 'consultation', qty: 2, unitPrice: 450, discount: 50, tax: 20, printedTotal: 970 },
  { description: 'Complete Blood Count (CBC)', category: 'diagnostic', qty: 1, unitPrice: 350, discount: 0, tax: 0, printedTotal: 350 },
  { description: 'Complete Blood Count (CBC)', category: 'diagnostic', qty: 1, unitPrice: 350, discount: 0, tax: 0, printedTotal: 350 },
  { description: 'Surgeon Fee (OT Charges)', category: 'procedure', qty: 1, unitPrice: 12000, discount: 0, tax: 0, printedTotal: 12000 },
  { description: 'Sterile Surgical Kit & Consumables', category: 'medicine', qty: 1, unitPrice: 28000, discount: 0, tax: 0, printedTotal: 28000 },
];

const ORIGIN_BADGE = {
  calculation: { label: 'Calculation', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  matching_rule: { label: 'Matching rule', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  tariff_comparison: { label: 'Tariff comparison', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  trained_model: { label: 'Trained model (MAD)', cls: 'bg-violet-50 text-violet-800 border-violet-200' },
};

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
  const [mode, setMode] = useState('bill'); // 'bill' | 'claim'
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const resultRef = useRef(null);

  // ML2 Itemized Bill Audit state
  const [meta, setMeta] = useState(null);
  const [plans, setPlans] = useState([]);
  const [billTitle, setBillTitle] = useState('Hospital Discharge Bill');
  const [billCity, setBillCity] = useState('bhopal');
  const [billCat, setBillCat] = useState('private');
  const [hasPackage, setHasPackage] = useState(true);
  const [declaredTotal, setDeclaredTotal] = useState('');
  const [lines, setLines] = useState(BILL_SAMPLE_LINES);
  const [rawPaste, setRawPaste] = useState('');
  const [auditBusy, setAuditBusy] = useState(false);
  const [auditErr, setAuditErr] = useState('');
  const [auditResult, setAuditResult] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  useEffect(() => {
    getMeta().then(setMeta).catch(() => {});
    getPlans().then((r) => {
      const rows = r.data || [];
      setPlans(rows);
      if (rows.length) setSelectedPlanId(rows[0]._id);
    }).catch(() => {});
  }, []);

  const updateLine = (idx, key, val) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, [key]: val } : l)));
  };
  const addRow = () => setLines((prev) => [...prev, { description: '', category: 'other', qty: 1, unitPrice: 0, discount: 0, tax: 0, printedTotal: 0 }]);
  const removeRow = (idx) => setLines((prev) => prev.filter((_, i) => i !== idx));

  const runBillAudit = async (e) => {
    e.preventDefault();
    setAuditBusy(true); setAuditErr(''); setAuditResult(null); setImportMsg('');
    try {
      const payload = rawPaste.trim() && lines.every((l) => !l.description.trim())
        ? { title: billTitle, rawText: rawPaste, hospitalCategory: billCat, cityId: billCity, hasPackage, declaredTotal: declaredTotal ? Number(declaredTotal) : null }
        : { title: billTitle, lines: lines.filter((l) => l.description.trim()), hospitalCategory: billCat, cityId: billCity, hasPackage, declaredTotal: declaredTotal ? Number(declaredTotal) : null };
      const res = await auditBill(payload);
      setAuditResult(res);
    } catch (e2) {
      setAuditErr(e2?.response?.data?.message || 'Bill audit failed');
    } finally { setAuditBusy(false); }
  };

  const toggleDismiss = async (f) => {
    if (!auditResult?._id || !f._id) return;
    try {
      const updated = await dismissBillFinding(auditResult._id, f._id, !f.dismissed);
      setAuditResult(updated);
    } catch { /* ignore */ }
  };

  const doImportToPlan = async () => {
    if (!auditResult?._id || !selectedPlanId) return;
    setImportBusy(true); setImportMsg(''); setAuditErr('');
    try {
      const res = await importBillToPlan(auditResult._id, selectedPlanId);
      setImportMsg(`Imported ${res.importedCount} confirmed bill line(s) into "${res.plan.title}".`);
    } catch (e2) {
      setAuditErr(e2?.response?.data?.message || 'Import failed');
    } finally { setImportBusy(false); }
  };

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
      title="Bill Auditor & Claim Check"
      subtitle="Audit itemised hospital bills for arithmetic mismatches, repeated charges, package overlap & unusual tariffs — or check ads/forwards for fraud flags."
      icon="fact_check"
      actions={
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setMode('bill')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${mode === 'bill' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            Itemised Bill Audit (ML2)
          </button>
          <button
            type="button"
            onClick={() => setMode('claim')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${mode === 'claim' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            Claim / Ad Scanner
          </button>
        </div>
      }
    >
      {mode === 'bill' ? (
        <div className="space-y-6">
          <form onSubmit={runBillAudit} className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-teal-700">receipt_long</span>
                Confirm bill lines before auditing
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setLines(BILL_SAMPLE_LINES); setRawPaste(''); setHasPackage(true); setDeclaredTotal('41670'); setAuditResult(null); }}
                  className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold hover:bg-teal-100"
                >
                  Load sample bill (with anomalies)
                </button>
                <button
                  type="button"
                  onClick={() => { setLines([]); setDeclaredTotal(''); setAuditResult(null); }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
                >
                  Clear rows
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Bill label</label>
                <input value={billTitle} onChange={(e) => setBillTitle(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">City</label>
                <select value={billCity} onChange={(e) => setBillCity(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold">
                  {(meta?.cities || [{ id: 'bhopal', name: 'Bhopal' }, { id: 'sitapur', name: 'Sitapur' }]).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Hospital type</label>
                <select value={billCat} onChange={(e) => setBillCat(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold">
                  {(meta?.hospitalCategories || [{ id: 'private', name: 'Private' }, { id: 'govt', name: 'Government' }]).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Declared Total (₹)</label>
                <input type="number" min={0} value={declaredTotal} onChange={(e) => setDeclaredTotal(e.target.value)} placeholder="Optional" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold" />
              </div>
            </div>

            {lines.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
                <table className="w-full min-w-[760px] text-left">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-2 py-2.5">Category</th>
                      <th className="px-2 py-2.5 w-20">Qty</th>
                      <th className="px-2 py-2.5 w-28">Unit (₹)</th>
                      <th className="px-2 py-2.5 w-24">Disc (₹)</th>
                      <th className="px-2 py-2.5 w-24">Tax (₹)</th>
                      <th className="px-2 py-2.5 w-28">Printed (₹)</th>
                      <th className="px-2 py-2.5 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {lines.map((l, idx) => (
                      <tr key={idx}>
                        <td className="p-2"><input value={l.description} onChange={(e) => updateLine(idx, 'description', e.target.value)} placeholder="Service or item name" className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm font-semibold" /></td>
                        <td className="p-2">
                          <select value={l.category} onChange={(e) => updateLine(idx, 'category', e.target.value)} className="h-9 px-2 rounded-lg border border-slate-200 text-xs font-bold">
                            {['consultation', 'diagnostic', 'procedure', 'stay', 'medicine', 'followup', 'other'].map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="p-2"><input type="number" min={0} value={l.qty} onChange={(e) => updateLine(idx, 'qty', Number(e.target.value))} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-sm font-semibold text-right" /></td>
                        <td className="p-2"><input type="number" min={0} value={l.unitPrice} onChange={(e) => updateLine(idx, 'unitPrice', Number(e.target.value))} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-sm font-semibold text-right" /></td>
                        <td className="p-2"><input type="number" min={0} value={l.discount} onChange={(e) => updateLine(idx, 'discount', Number(e.target.value))} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-sm font-semibold text-right" /></td>
                        <td className="p-2"><input type="number" min={0} value={l.tax} onChange={(e) => updateLine(idx, 'tax', Number(e.target.value))} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-sm font-semibold text-right" /></td>
                        <td className="p-2"><input type="number" min={0} value={l.printedTotal} onChange={(e) => updateLine(idx, 'printedTotal', Number(e.target.value))} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-sm font-bold text-right" /></td>
                        <td className="p-2 text-center"><button type="button" onClick={() => removeRow(idx)} className="text-slate-400 hover:text-rose-600"><span className="material-symbols-outlined text-[18px]">delete</span></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Or paste bill rows (e.g. Consultation - 2 x 450 - disc 50 + tax 20 = 970)</label>
                <textarea rows={5} value={rawPaste} onChange={(e) => setRawPaste(e.target.value)} placeholder="Consultation - 2 x 450 - disc 50 + tax 20 = 970&#10;CBC Test | 1 | 350 | 350" className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={addRow} className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[17px]">add</span> Add row
                </button>
                <label className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={hasPackage} onChange={(e) => setHasPackage(e.target.checked)} className="w-4 h-4 accent-teal-700 rounded" />
                  Inpatient package bill (checks package overlap)
                </label>
              </div>
              <button type="submit" disabled={auditBusy} className="px-6 h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60">
                <span className="material-symbols-outlined text-[19px]">{auditBusy ? 'progress_activity' : 'fact_check'}</span>
                {auditBusy ? 'Auditing bill…' : 'Run Bill Audit'}
              </button>
            </div>
            {auditErr && <ErrorBox message={auditErr} />}
            {importMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800">{importMsg}</div>}
          </form>

          {auditResult && (
            <div className="space-y-5 animate-fadeIn">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold text-slate-500">Reconciled (Expected)</p><p className="font-heading font-black text-2xl text-teal-800 mt-1">{inr(auditResult.computedSubtotal)}</p></div>
                <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold text-slate-500">Printed Sum</p><p className="font-heading font-black text-2xl text-slate-900 mt-1">{inr(auditResult.printedSubtotal)}</p></div>
                <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold text-slate-500">Active Flags</p><p className={`font-heading font-black text-2xl mt-1 ${auditResult.findings.filter((f) => !f.dismissed).length ? 'text-amber-700' : 'text-emerald-700'}`}>{auditResult.findings.filter((f) => !f.dismissed).length}</p></div>
                <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                  <p className="text-xs font-bold text-slate-500">Checks completed</p>
                  <p className="text-xs font-semibold text-slate-700 mt-1">{auditResult.checksRun.length} run · {auditResult.checksSkipped?.length || 0} skipped</p>
                </div>
              </div>

              {/* Findings */}
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-black text-lg text-slate-900">Charges worth reviewing</h3>
                  {auditResult._id && plans.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)} className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold">
                        {plans.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
                      </select>
                      <button type="button" onClick={doImportToPlan} disabled={importBusy || !!auditResult.importedToPlanId} className="h-9 px-3.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 disabled:opacity-50">
                        {auditResult.importedToPlanId ? 'Already Imported' : importBusy ? 'Importing…' : 'Import Confirmed to Plan'}
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm font-medium text-slate-600">{auditResult.neutralNotice}</p>

                {auditResult.findings.length > 0 && (
                  <div className="space-y-3">
                    {auditResult.findings.map((f, idx) => {
                      const orig = ORIGIN_BADGE[f.origin] || ORIGIN_BADGE.matching_rule;
                      return (
                        <div key={f._id || idx} className={`rounded-2xl border p-4 bg-white ${f.dismissed ? 'opacity-55 border-slate-200' : 'border-amber-200'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${orig.cls}`}>{orig.label}</span>
                              <span className="text-sm font-black text-slate-900">{f.itemLabel || f.type}</span>
                            </div>
                            {auditResult._id && f._id && (
                              <button type="button" onClick={() => toggleDismiss(f)} className="text-xs font-bold text-slate-500 hover:text-teal-700 underline">
                                {f.dismissed ? 'Restore flag' : 'Dismiss flag'}
                              </button>
                            )}
                          </div>
                          <p className="text-sm font-medium text-slate-700 mt-2">{f.reason}</p>
                          {f.staffQuestion && (
                            <p className="mt-2 text-xs sm:text-sm font-semibold text-teal-900 bg-teal-50/70 border border-teal-200 rounded-xl px-3 py-2">
                              <span className="font-bold">Ask billing desk:</span> “{f.staffQuestion}”
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-medium text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  <span><b>Checks run:</b> {auditResult.checksRun.join(', ')}</span>
                  {auditResult.checksSkipped?.length > 0 && (
                    <span><b>Skipped:</b> {auditResult.checksSkipped.map((s) => `${s.check} (${s.reason})`).join('; ')}</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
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
      )}
    </PageShell>
  );
}
