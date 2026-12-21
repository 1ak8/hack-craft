export const URGENCY = {
  emergency: { label: 'Emergency', cls: 'bg-rose-100 text-rose-700 border-rose-200', icon: 'emergency' },
  urgent: { label: 'Urgent', cls: 'bg-amber-100 text-amber-800 border-amber-200', icon: 'priority_high' },
  routine: { label: 'Routine', cls: 'bg-teal-50 text-teal-800 border-teal-200', icon: 'event_available' },
  self_care: { label: 'Self care', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'self_improvement' },
};

export const FINDING_STATUS = {
  normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  low: 'bg-amber-50 text-amber-800 border-amber-200',
  borderline: 'bg-orange-50 text-orange-700 border-orange-200',
  unknown: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const VERDICT = {
  likely_genuine: { label: 'Likely genuine', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: 'verified' },
  caution: { label: 'Use caution', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warning' },
  likely_unreliable: { label: 'Likely unreliable', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: 'gpp_bad' },
};

export const CATEGORY_STYLE = {
  govt: { label: 'Government', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', color: '#059669' },
  trust: { label: 'Trust', cls: 'bg-sky-50 text-sky-800 border-sky-200', color: '#0284c7' },
  private: { label: 'Private', cls: 'bg-teal-50 text-teal-800 border-teal-200', color: '#0d9488' },
  premium: { label: 'Premium', cls: 'bg-violet-50 text-violet-800 border-violet-200', color: '#7c3aed' },
};

export const PLAN_CATEGORY = {
  consultation: { label: 'Consultation', icon: 'stethoscope' },
  diagnostic: { label: 'Diagnostic', icon: 'science' },
  procedure: { label: 'Procedure', icon: 'healing' },
  medicine: { label: 'Medicine', icon: 'medication' },
  stay: { label: 'Room & Stay', icon: 'bed' },
  followup: { label: 'Follow-up', icon: 'event_repeat' },
  other: { label: 'Other', icon: 'receipt_long' },
};

export const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="24" fill="#ccfbf1"/><text x="60" y="72" font-size="42" text-anchor="middle" fill="#0f766e" font-family="Arial" font-weight="700">SS</text></svg>`
);
