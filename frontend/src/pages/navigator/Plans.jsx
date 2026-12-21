import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PageShell, { IndicativeBadge, Spinner, ErrorBox } from '../../components/navigator/PageShell';
import BudgetRiskCard from '../../components/navigator/BudgetRiskCard';
import {
  getMeta, getPlans, getPlan, createPlan, updatePlan, deletePlan, generateJourney,
  inr, inrShort, fmtDate, daysFromNow,
} from '../../services/navigator';
import { PLAN_CATEGORY } from '../../components/navigator/ui';

const STATUS_STYLE = {
  planned: 'bg-slate-100 text-slate-600 border-slate-200',
  done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  skipped: 'bg-amber-50 text-amber-800 border-amber-200',
};
const PLAN_STATUS = {
  active: 'bg-teal-50 text-teal-800 border-teal-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};
const ITEM_CATEGORIES = ['consultation', 'diagnostic', 'procedure', 'stay', 'medicine', 'followup', 'other'];

const emptyCreate = {
  title: '', treatmentId: 'cataract', cityId: 'sitapur', hospitalCategory: 'private', roomCategory: 'general',
  age: 40, comorbidities: 0, targetDate: '', budget: '', notes: '',
};

export default function Plans() {
  const location = useLocation();
  const navigate = useNavigate();

  const [meta, setMeta] = useState(null);
  const [plans, setPlans] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [selectedId, setSelectedId] = useState(location.state?.planId || null);
  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planErr, setPlanErr] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  // create modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [createErr, setCreateErr] = useState('');
  const [createBusy, setCreateBusy] = useState(false);

  // add item / reminder forms
  const [newItem, setNewItem] = useState({ label: '', category: 'other', plannedCost: '' });
  const [newReminder, setNewReminder] = useState({ text: '', date: '' });

  const [journeyBusy, setJourneyBusy] = useState(false);
  const [journeyErr, setJourneyErr] = useState('');

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3500); };

  const loadList = async (keepSelection = true) => {
    try {
      const res = await getPlans();
      const rows = res.data || [];
      setPlans(rows);
      setSummary(res.summary || null);
      setErr('');
      if (!keepSelection || !selectedId) {
        const fromState = location.state?.planId;
        if (fromState && rows.some((p) => p._id === fromState)) setSelectedId(fromState);
        else if (rows.length) setSelectedId(rows[0]._id);
        else { setSelectedId(null); setPlan(null); }
      }
    } catch (e) {
      setErr(e?.response?.data?.message || 'Could not load your plans');
    } finally { setLoading(false); }
  };

  useEffect(() => { getMeta().then(setMeta).catch(() => {}); loadList(true); /* eslint-disable-next-line */ }, []);

  useEffect(() => {
    if (!selectedId) { setPlan(null); return; }
    let alive = true;
    setPlanLoading(true); setPlanErr('');
    getPlan(selectedId).then((p) => { if (alive) { setPlan(p); setPlanLoading(false); } })
      .catch((e) => { if (alive) { setPlanErr(e?.response?.data?.message || 'Could not load plan'); setPlanLoading(false); } });
    return () => { alive = false; };
  }, [selectedId]);

  const grouped = useMemo(() => {
    if (!meta) return {};
    const g = {};
    meta.treatments.forEach((t) => { (g[t.group] = g[t.group] || []).push(t); });
    return g;
  }, [meta]);
  const createTreatment = useMemo(() => meta?.treatments.find((t) => t.id === createForm.treatmentId), [meta, createForm.treatmentId]);

  /* ------------------------------ create ------------------------------ */
  const submitCreate = async (e) => {
    e.preventDefault();
    setCreateErr(''); setCreateBusy(true);
    try {
      const body = {
        treatmentId: createForm.treatmentId, cityId: createForm.cityId, hospitalCategory: createForm.hospitalCategory,
        roomCategory: createForm.roomCategory, age: Number(createForm.age) || 30, comorbidities: Number(createForm.comorbidities) || 0,
        generateFromEstimate: true,
      };
      if (createForm.title.trim()) body.title = createForm.title.trim();
      if (createForm.targetDate) body.targetDate = createForm.targetDate;
      if (createForm.budget) body.budget = Number(createForm.budget);
      if (createForm.notes.trim()) body.notes = createForm.notes.trim();
      const created = await createPlan(body);
      setShowCreate(false); setCreateForm(emptyCreate);
      setSelectedId(created._id);
      setPlan(created);
      await loadList(false);
      setSelectedId(created._id);
      flash('Healthcare plan created — items added from the estimate.');
    } catch (e2) {
      setCreateErr(e2?.response?.data?.message || 'Could not create plan');
    } finally { setCreateBusy(false); }
  };

  /* ------------------------------ update helpers ---------------------- */
  const patchPlan = async (body, okMsg) => {
    if (!plan) return;
    setBusy('patch');
    try {
      const updated = await updatePlan(plan._id, body);
      setPlan(updated);
      setPlans((rows) => rows.map((p) => (p._id === updated._id ? { ...p, ...updated } : p)));
      if (okMsg) flash(okMsg);
    } catch (e) {
      setPlanErr(e?.response?.data?.message || 'Could not save changes');
    } finally { setBusy(''); }
  };

  const saveItems = (items, okMsg) => patchPlan({ items }, okMsg);
  const setItemField = (idx, key, value) => {
    const items = plan.items.map((it, i) => (i === idx ? { ...it, [key]: value } : it));
    setPlan((p) => ({ ...p, items, totals: computeTotals(items, p.budget) }));
  };
  const commitItem = (idx) => {
    const items = plan.items.map((it, i) => (i === idx ? { ...it, actualCost: Math.max(0, Number(it.actualCost) || 0), plannedCost: Math.max(0, Number(it.plannedCost) || 0) } : it));
    saveItems(items);
  };
  const setStatus = (idx, status) => {
    const items = plan.items.map((it, i) => (i === idx ? { ...it, status } : it));
    setPlan((p) => ({ ...p, items, totals: computeTotals(items, p.budget) }));
    saveItems(items);
  };
  const removeItem = (idx) => saveItems(plan.items.filter((_, i) => i !== idx), 'Item removed');
  const addItem = async (e) => {
    e.preventDefault();
    if (!newItem.label.trim()) return;
    const items = [...plan.items, { label: newItem.label.trim(), category: newItem.category, plannedCost: Math.max(0, Number(newItem.plannedCost) || 0), actualCost: 0, status: 'planned', note: '' }];
    setNewItem({ label: '', category: 'other', plannedCost: '' });
    await saveItems(items, 'Item added to plan');
  };

  const toggleReminder = (idx) => {
    const reminders = plan.reminders.map((r, i) => (i === idx ? { ...r, done: !r.done } : r));
    patchPlan({ reminders }, 'Reminder updated');
  };
  const removeReminder = (idx) => patchPlan({ reminders: plan.reminders.filter((_, i) => i !== idx) }, 'Reminder removed');
  const addReminder = async (e) => {
    e.preventDefault();
    if (!newReminder.text.trim() || !newReminder.date) return;
    const reminders = [...plan.reminders, { text: newReminder.text.trim(), date: newReminder.date, done: false }];
    setNewReminder({ text: '', date: '' });
    await patchPlan({ reminders }, 'Reminder added');
  };

  const runJourney = async () => {
    if (!plan) return;
    setJourneyBusy(true); setJourneyErr('');
    try {
      const res = await generateJourney(plan._id, 'English');
      setPlan(res.data);
      flash(`AI journey plan ready${res.aiModel ? ` (${res.aiModel})` : ''}`);
    } catch (e) {
      setJourneyErr(e?.response?.data?.message || 'AI journey planner is temporarily unavailable. Please try again.');
    } finally { setJourneyBusy(false); }
  };

  const removePlan = async () => {
    if (!plan) return;
    if (!window.confirm(`Delete plan "${plan.title}"? This will remove its items, reminders and journey.`)) return;
    setBusy('delete');
    try {
      await deletePlan(plan._id);
      const rest = plans.filter((p) => p._id !== plan._id);
      setPlans(rest);
      setPlan(null);
      setSelectedId(rest[0]?._id || null);
      flash('Plan deleted');
      loadList(true);
    } catch (e) {
      setPlanErr(e?.response?.data?.message || 'Could not delete plan');
    } finally { setBusy(''); }
  };

  const journeyTotal = useMemo(() => (plan?.journey || []).reduce((s, j) => s + (Number(j.estCost) || 0), 0), [plan]);

  return (
    <PageShell
      title="My Healthcare Plans"
      subtitle="Create a treatment plan, track budget vs actual spend, set reminders and get a personalised AI care journey."
      icon="event_note"
      actions={
        <>
          <IndicativeBadge />
          <button onClick={() => { setShowCreate(true); setCreateErr(''); }} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[17px]">add</span> New Plan
          </button>
        </>
      }
    >
      {notice && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-black text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <span className="material-symbols-outlined text-[17px]">check_circle</span>{notice}
        </div>
      )}
      {err && <ErrorBox message={err} onRetry={() => loadList(true)} />}

      {loading ? <Spinner label="Loading your plans…" /> : (
        <div className="space-y-5">
          {/* Top KPI strip */}
          {summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Active plans</p><p className="font-heading font-black text-2xl text-teal-800 mt-1">{summary.active}</p></div>
              <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total budget</p><p className="font-heading font-black text-2xl text-slate-900 mt-1">{inrShort(summary.totalBudget)}</p></div>
              <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Spent so far</p><p className="font-heading font-black text-2xl text-emerald-700 mt-1">{inrShort(summary.totalActual)}</p></div>
              <div className="glass-card rounded-2xl p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Overdue reminders</p><p className={`font-heading font-black text-2xl mt-1 ${summary.overdueCount ? 'text-rose-700' : 'text-slate-700'}`}>{summary.overdueCount}</p></div>
            </div>
          )}

          {/* Plan Selector Row */}
          {plans.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <span className="material-symbols-outlined text-slate-400 text-[40px]">add_task</span>
              <p className="text-base font-black text-slate-700 mt-2">No plans yet</p>
              <p className="text-sm text-slate-500 font-medium mt-1">Create a new plan or tap "Add to Healthcare Plan" in the Cost Estimator.</p>
              <button onClick={() => setShowCreate(true)} className="mt-4 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-bold">Create first plan</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {plans.map((p) => {
                const t = p.totals || {};
                const pct = p.budget ? Math.min(100, Math.round(((t.actual || 0) / p.budget) * 100)) : 0;
                const active = p._id === selectedId;
                return (
                  <button key={p._id} onClick={() => setSelectedId(p._id)} className={`w-full text-left rounded-2xl border p-4 transition-all bg-white ${active ? 'border-teal-500 ring-2 ring-teal-500/20 shadow-sm' : 'border-slate-200 hover:border-teal-300'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-900 leading-snug truncate">{p.title}</p>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5 truncate">{p.hospitalName || p.city || 'Facility not selected'}{p.targetDate ? ` · ${fmtDate(p.targetDate)}` : ''}</p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase ${PLAN_STATUS[p.status] || PLAN_STATUS.active}`}>{p.status}</span>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500" style={{ width: `${pct}%` }} /></div>
                    <div className="flex justify-between mt-1.5 text-xs font-bold text-slate-600"><span>Spent {inr(t.actual || 0)} / {inr(p.budget || 0)}</span><span>{pct}%</span></div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Plan Workspace */}
          <section>
            {planLoading && <div className="glass-card rounded-2xl p-6"><Spinner label="Loading plan…" /></div>}
            {planErr && <ErrorBox message={planErr} />}
            {!planLoading && !plan && !planErr && plans.length > 0 && (
              <div className="glass-card rounded-2xl p-10 text-center">
                <span className="material-symbols-outlined text-teal-700 text-[38px]">event_note</span>
                <h3 className="font-heading font-black text-lg text-slate-900 mt-2">Select a plan above</h3>
                <p className="text-sm text-slate-500 font-medium mt-1 max-w-md mx-auto">Every plan includes estimated items, budget tracking, reminders and an AI journey planner.</p>
              </div>
            )}

            {plan && !planLoading && (
              <div className="space-y-5">
                {/* Header */}
                <div className="glass-card rounded-2xl overflow-hidden">
                  <div className="bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/25 text-xs font-bold uppercase">{plan.treatmentName || plan.treatmentId}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/25 text-xs font-bold uppercase">{plan.status}</span>
                          {plan.specialty && <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/25 text-xs font-bold">{plan.specialty}</span>}
                        </div>
                        <h2 className="font-heading font-black text-2xl sm:text-3xl mt-2 leading-tight">{plan.title}</h2>
                        <p className="text-teal-50/90 text-sm font-semibold mt-1">
                          {plan.hospitalName || 'Facility not selected'}{plan.city ? ` · ${plan.city}` : ''}
                          {plan.targetDate ? ` · Target ${fmtDate(plan.targetDate)} (${daysFromNow(plan.targetDate) >= 0 ? `in ${daysFromNow(plan.targetDate)} day(s)` : `${Math.abs(daysFromNow(plan.targetDate))} day(s) ago`})` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={runJourney} disabled={journeyBusy} className="px-4 py-2.5 rounded-xl bg-white text-teal-800 text-sm font-bold hover:bg-teal-50 disabled:opacity-60 flex items-center gap-1.5">
                          {journeyBusy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">auto_awesome</span>}
                          {journeyBusy ? 'Planning journey…' : plan.journey?.length ? 'Regenerate AI Journey' : 'Generate AI Journey'}
                        </button>
                        <button onClick={removePlan} disabled={busy === 'delete'} className="px-3.5 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-sm font-bold flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px]">delete</span> Delete
                        </button>
                      </div>
                    </div>
                    {journeyErr && <p className="mt-2 text-xs font-bold text-rose-100 bg-rose-900/40 rounded-lg px-3 py-1.5">{journeyErr}</p>}
                  </div>

                  {/* budget stats */}
                  {(() => {
                    const t = computeTotals(plan.items, plan.budget);
                    const pct = plan.budget ? Math.min(100, Math.round((t.actual / plan.budget) * 100)) : 0;
                    const plannedPct = plan.budget ? Math.min(100, Math.round((t.planned / plan.budget) * 100)) : 0;
                    const over = t.actual > plan.budget && plan.budget > 0;
                    return (
                      <div className="p-5 bg-white/70">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                          {[
                            { l: 'Budget', v: inr(plan.budget || 0), i: 'savings', c: 'text-slate-900' },
                            { l: 'Planned items', v: inr(t.planned), i: 'list_alt', c: 'text-sky-800' },
                            { l: 'Actual spent', v: inr(t.actual), i: 'payments', c: 'text-emerald-700' },
                            { l: 'Remaining', v: inr(Math.max(0, (plan.budget || t.planned) - t.actual)), i: 'account_balance_wallet', c: over ? 'text-rose-700' : 'text-teal-800' },
                          ].map((x) => (
                            <div key={x.l} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><span className="material-symbols-outlined text-[16px] text-teal-700">{x.i}</span>{x.l}</p>
                              <p className={`font-heading font-black text-xl mt-1 ${x.c}`}>{x.v}</p>
                            </div>
                          ))}
                        </div>
                        <div className="mt-4">
                          <div className="relative h-3 rounded-full bg-slate-100 overflow-hidden">
                            <div className="absolute inset-y-0 left-0 rounded-full bg-sky-200" style={{ width: `${plannedPct}%` }} />
                            <div className={`absolute inset-y-0 left-0 rounded-full ${over ? 'bg-rose-500' : 'bg-gradient-to-r from-teal-600 to-emerald-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <div className="flex flex-wrap justify-between gap-2 mt-2 text-xs font-bold text-slate-600">
                            <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-300 mr-1.5" />Planned {inr(t.planned)} ({plannedPct}% of budget)</span>
                            <span><span className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${over ? 'bg-rose-500' : 'bg-teal-600'}`} />Actual {inr(t.actual)} ({pct}%)</span>
                          </div>
                          {over && (
                            <p className="mt-2 text-xs font-bold text-rose-700 flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">warning</span>You are over budget by {inr(t.actual - plan.budget)} — review your items.</p>
                          )}
                          {plan.estimate && (
                            <p className="mt-2 text-xs font-medium text-slate-500">Indicative estimate at plan creation: {inr(plan.estimate.low)} – {inr(plan.estimate.high)} (mid {inr(plan.estimate.mid)}, {Math.round((plan.estimate.confidence || 0) * 100)}% confidence). Not a hospital quote.</p>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* ML3: Live Budget Overrun & Funding Gap */}
                {plan.treatmentId && (
                  <BudgetRiskCard
                    treatmentId={plan.treatmentId}
                    hospitalId={plan.hospitalId || ''}
                    roomCategory={plan.estimate?.roomCategory || 'general'}
                    initialBudget={plan.budget || 0}
                    confirmedActual={computeTotals(plan.items, plan.budget).actual}
                    onBudgetCommit={async (newBudget) => {
                      try {
                        const updated = await updatePlan(plan._id, { budget: newBudget });
                        setPlan(updated);
                        setPlans((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
                        flash(`Plan budget updated to ${inr(newBudget)}`);
                      } catch { /* ignore */ }
                    }}
                  />
                )}

                {/* Balanced 2-col Workspace: Journey + Reminders (left) | Expense Items (right) */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-5 space-y-5">
                    {/* AI Journey */}
                    <div className="glass-card rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-violet-700">route</span> AI Care Journey Planner</h3>
                        {plan.journey?.length > 0 && (
                          <span className="text-xs font-bold text-slate-500">{plan.journeyGeneratedAt ? `Generated ${fmtDate(plan.journeyGeneratedAt)}` : ''} · est. {inr(journeyTotal)}</span>
                        )}
                      </div>
                      {(!plan.journey || plan.journey.length === 0) ? (
                        <div className="rounded-2xl border border-dashed border-violet-300 bg-violet-50/50 p-5 text-center mt-3">
                          <span className="material-symbols-outlined text-violet-600 text-[32px]">auto_awesome</span>
                          <p className="text-base font-black text-slate-800 mt-1.5">Generate a personalised step-by-step journey</p>
                          <p className="text-sm text-slate-600 font-medium mt-1.5 max-w-xl mx-auto">Based on your treatment, hospital, target date and budget, AI will build steps for preparation, tests, admission, discharge, follow-up and cost tracking.</p>
                          <button onClick={runJourney} disabled={journeyBusy} className="mt-4 px-5 py-2.5 rounded-xl bg-violet-700 text-white text-sm font-bold hover:bg-violet-800 disabled:opacity-60 inline-flex items-center gap-2">
                            {journeyBusy ? <span className="material-symbols-outlined text-[17px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[17px]">auto_awesome</span>}
                            {journeyBusy ? 'Generating journey…' : 'Generate AI Journey Plan'}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-3">
                          {plan.journeySummary && (
                            <div className="rounded-2xl bg-violet-50 border border-violet-200 p-3.5 text-xs sm:text-sm font-semibold text-violet-900 leading-relaxed mb-4">{plan.journeySummary}</div>
                          )}
                          <ol className="relative border-l-2 border-violet-200 ml-3 space-y-4">
                            {plan.journey.map((s, i) => (
                              <li key={i} className="ml-5 relative">
                                <span className="absolute -left-[31px] top-0.5 w-6 h-6 rounded-full bg-violet-700 text-white text-xs font-black flex items-center justify-center ring-4 ring-white">{i + 1}</span>
                                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {s.phase && <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold uppercase tracking-wider">{s.phase}</span>}
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                                      {s.startDay === s.endDay ? `Day ${s.startDay}` : `Day ${s.startDay}–${s.endDay}`}
                                    </span>
                                    {s.estCost > 0 && <span className="ml-auto text-xs font-black text-teal-800">{inr(s.estCost)} <span className="text-[11px] font-semibold text-slate-400 uppercase">indicative</span></span>}
                                  </div>
                                  <p className="text-sm font-black text-slate-900 mt-1.5">{s.title}</p>
                                  {s.detail && <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed mt-0.5">{s.detail}</p>}
                                  {s.tips?.length > 0 && (
                                    <ul className="mt-2 space-y-1">
                                      {s.tips.map((tip, j) => <li key={j} className="text-xs font-semibold text-slate-600 flex items-start gap-1.5"><span className="material-symbols-outlined text-[15px] text-amber-600 mt-0.5">lightbulb</span>{tip}</li>)}
                                    </ul>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                          <p className="mt-3 text-xs font-medium text-slate-400">AI journey is general guidance only — not a diagnosis or prescription. Follow your doctor's advice.</p>
                        </div>
                      )}
                    </div>

                    {/* Reminders */}
                    <div className="glass-card rounded-2xl p-5">
                      <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2 mb-3"><span className="material-symbols-outlined text-amber-600">notifications_active</span> Reminders <span className="text-sm font-bold text-slate-400">({(plan.reminders || []).filter((r) => !r.done).length} pending)</span></h3>
                      <div className="space-y-2.5">
                        {(plan.reminders || []).length === 0 && <p className="text-sm font-medium text-slate-500">No reminders yet. Add reminders for tests, hospital visits and follow-ups.</p>}
                        {(plan.reminders || []).map((r, idx) => (
                          <div key={r._id || idx} className={`flex items-start gap-2.5 rounded-xl border p-3.5 ${r.done ? 'border-slate-200 bg-slate-50 opacity-70' : r.overdue ? 'border-rose-200 bg-rose-50' : r.dueSoon ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
                            <button onClick={() => toggleReminder(idx)} className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${r.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white text-transparent hover:border-teal-500'}`} title={r.done ? 'Mark pending' : 'Mark done'}>
                              <span className="material-symbols-outlined text-[15px]">check</span>
                            </button>
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-bold leading-snug ${r.done ? 'line-through text-slate-500' : 'text-slate-800'}`}>{r.text}</p>
                              <p className={`text-xs font-semibold mt-0.5 ${r.overdue ? 'text-rose-600' : r.dueSoon ? 'text-amber-700' : 'text-slate-500'}`}>
                                {fmtDate(r.date)} · {r.overdue ? 'Overdue' : r.done ? 'Done' : daysFromNow(r.date) === 0 ? 'Today' : `in ${daysFromNow(r.date)} day(s)`}{r.dueSoon && !r.done ? ' · Due soon' : ''}
                              </p>
                            </div>
                            <button onClick={() => removeReminder(idx)} className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[17px]">close</span></button>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={addReminder} className="mt-3 flex flex-col sm:flex-row gap-2">
                        <input value={newReminder.text} onChange={(e) => setNewReminder({ ...newReminder, text: e.target.value })} placeholder="Reminder (e.g. Bring blood reports)" className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                        <input type="date" value={newReminder.date} onChange={(e) => setNewReminder({ ...newReminder, date: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold focus:outline-none" />
                        <button type="submit" disabled={!newReminder.text.trim() || !newReminder.date} className="h-10 px-4 rounded-xl bg-amber-500 text-white text-xs sm:text-sm font-bold hover:bg-amber-600 disabled:opacity-50 flex items-center justify-center gap-1.5">
                          <span className="material-symbols-outlined text-[17px]">add_alert</span> Add
                        </button>
                      </form>
                    </div>

                    {plan.notes && (
                      <div className="glass-card rounded-2xl p-5">
                        <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2 mb-1.5"><span className="material-symbols-outlined text-slate-500">notes</span> Notes</h3>
                        <p className="text-sm font-medium text-slate-600 whitespace-pre-wrap leading-relaxed">{plan.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Expense Items */}
                  <div className="xl:col-span-7 glass-card rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2"><span className="material-symbols-outlined text-teal-700">list_alt</span> Expense items <span className="text-sm font-bold text-slate-500">({plan.items?.length || 0})</span></h3>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Update status &amp; actual cost as you go</span>
                    </div>

                    <div className="space-y-2.5">
                      {(plan.items || []).map((it, idx) => {
                        const cat = PLAN_CATEGORY[it.category] || PLAN_CATEGORY.other;
                        return (
                          <div key={it._id || idx} className={`rounded-2xl border p-3.5 ${it.status === 'done' ? 'border-emerald-200 bg-emerald-50/40' : it.status === 'skipped' ? 'border-amber-200 bg-amber-50/40 opacity-80' : 'border-slate-200 bg-white'}`}>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <span className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[20px]">{cat.icon}</span></span>
                                <div className="min-w-0">
                                  <p className={`text-sm font-bold leading-snug ${it.status === 'skipped' ? 'line-through text-slate-500' : 'text-slate-900'}`}>{it.label}</p>
                                  <p className="text-xs font-medium text-slate-500 mt-0.5">{cat.label} · Planned {inr(it.plannedCost)}{it.note ? ` · ${it.note}` : ''}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                <select value={it.status} onChange={(e) => setStatus(idx, e.target.value)} className={`h-9 px-2.5 rounded-lg border text-xs font-bold focus:outline-none ${STATUS_STYLE[it.status]}`}>
                                  <option value="planned">Planned</option>
                                  <option value="done">Done</option>
                                  <option value="skipped">Skipped</option>
                                </select>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-500">Actual ₹</span>
                                  <input type="number" min={0} value={it.actualCost ?? 0} onChange={(e) => setItemField(idx, 'actualCost', e.target.value)} onBlur={() => commitItem(idx)} className="w-24 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-sm font-bold text-right focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                                </div>
                                <button onClick={() => removeItem(idx)} className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300 flex items-center justify-center" title="Remove item">
                                  <span className="material-symbols-outlined text-[18px]">delete</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {(plan.items || []).length === 0 && <p className="text-sm font-medium text-slate-500 text-center py-6">No items yet — add your first expense item below.</p>}
                    </div>

                    {/* add item */}
                    <form onSubmit={addItem} className="mt-4 rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 p-3.5 flex flex-col sm:flex-row gap-2.5">
                      <input value={newItem.label} onChange={(e) => setNewItem({ ...newItem, label: e.target.value })} placeholder="Add item (e.g. Surgeon consultation)" className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      <select value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })} className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none">
                        {ITEM_CATEGORIES.map((c) => <option key={c} value={c}>{PLAN_CATEGORY[c]?.label || c}</option>)}
                      </select>
                      <input type="number" min={0} value={newItem.plannedCost} onChange={(e) => setNewItem({ ...newItem, plannedCost: e.target.value })} placeholder="Planned ₹" className="w-full sm:w-32 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                      <button type="submit" disabled={busy === 'patch' || !newItem.label.trim()} className="h-10 px-4 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 disabled:opacity-50 flex items-center justify-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]">add</span> Add
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => { if (!createBusy) setShowCreate(false); }}>
          <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl shadow-glass overflow-hidden flex flex-col animate-fadeIn" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-heading font-black text-lg text-slate-900">Create healthcare plan</h3>
                <p className="text-[11px] font-bold text-slate-500">Items, budget and reminders will be created automatically from the estimate.</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>
            {!meta ? <Spinner label="Loading…" /> : (
              <form onSubmit={submitCreate} className="p-5 space-y-3.5 overflow-y-auto">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Treatment / Procedure</label>
                  <select value={createForm.treatmentId} onChange={(e) => setCreateForm({ ...createForm, treatmentId: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                    {Object.entries(grouped).map(([group, list]) => (
                      <optgroup key={group} label={group}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
                    ))}
                  </select>
                  {createTreatment && <p className="mt-1.5 text-[10.5px] font-semibold text-slate-500">{createTreatment.specialty} · base {inr(createTreatment.baseCost)} (private Tier-2 reference) · {createTreatment.stayDays > 0 ? `~${createTreatment.stayDays} day stay` : 'no admission stay'}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">City</label>
                    <select value={createForm.cityId} onChange={(e) => setCreateForm({ ...createForm, cityId: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Facility type</label>
                    <select value={createForm.hospitalCategory} onChange={(e) => setCreateForm({ ...createForm, hospitalCategory: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {meta.hospitalCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Room category</label>
                    <select value={createForm.roomCategory} onChange={(e) => setCreateForm({ ...createForm, roomCategory: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {meta.roomCategories.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Patient age</label>
                    <input type="number" min={0} max={110} value={createForm.age} onChange={(e) => setCreateForm({ ...createForm, age: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Co-morbidities</label>
                    <select value={createForm.comorbidities} onChange={(e) => setCreateForm({ ...createForm, comorbidities: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none">
                      {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Target date</label>
                    <input type="date" value={createForm.targetDate} onChange={(e) => setCreateForm({ ...createForm, targetDate: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Budget ₹ (optional)</label>
                    <input type="number" min={0} value={createForm.budget} onChange={(e) => setCreateForm({ ...createForm, budget: e.target.value })} placeholder="Auto from estimate" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Plan title (optional)</label>
                  <input value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} placeholder={`e.g. ${createTreatment?.name || 'My treatment'} plan`} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Notes (optional)</label>
                  <textarea rows={2} value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })} placeholder="e.g. Second opinion, insurance documents, attendant details…" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-none" />
                </div>
                <p className="text-[10px] font-semibold text-slate-400">Items and budget are generated from an indicative estimate (synthetic dataset) — not a hospital quote. You can edit items later.</p>
                {createErr && <p className="text-xs font-bold text-rose-700">{createErr}</p>}
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => setShowCreate(false)} className="flex-1 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={createBusy} className="flex-[2] h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60">
                    {createBusy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">playlist_add</span>}
                    {createBusy ? 'Creating plan…' : 'Create plan with estimate'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </PageShell>
  );
}

function computeTotals(items = [], budget = 0) {
  const planned = items.reduce((s, i) => s + (Number(i.plannedCost) || 0), 0);
  const actual = items.reduce((s, i) => s + (Number(i.actualCost) || 0), 0);
  return {
    planned, actual, remaining: Math.max(0, (budget || planned) - actual),
    done: items.filter((i) => i.status === 'done').length, total: items.length,
  };
}
