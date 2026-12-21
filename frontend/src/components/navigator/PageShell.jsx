import PatientNavbar from '../PatientNavbar';

/**
 * Shared shell for all navigator (patient) pages — keeps the existing
 * SehatSaarthi glass/teal visual language.
 */
export default function PageShell({ children, title, subtitle, icon, actions }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <PatientNavbar />
      <main className="pt-[68px]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-6">
          {(title || actions) && (
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div className="flex items-start gap-3">
                {icon && (
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white flex items-center justify-center shadow-md shadow-teal-700/20 shrink-0">
                    <span className="material-symbols-outlined text-[24px]">{icon}</span>
                  </div>
                )}
                <div>
                  <h1 className="font-heading font-black text-2xl sm:text-3xl text-slate-900 leading-tight">{title}</h1>
                  {subtitle && <p className="text-sm text-slate-500 font-medium mt-1 max-w-3xl">{subtitle}</p>}
                </div>
              </div>
              {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
            </div>
          )}
          {children}
          <footer className="mt-10 mb-4 text-center text-[11px] text-slate-400 font-semibold leading-relaxed">
            <p>SehatSaarthi · Smart Healthcare Navigator &amp; Medical Cost Optimization · All cost figures are indicative estimates from a synthetic reference dataset — not a hospital quote or medical advice.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

export function IndicativeBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 ${className}`}>
      <span className="material-symbols-outlined text-[13px]">info</span> Indicative only
    </span>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-slate-500">
      <span className="material-symbols-outlined text-teal-700 text-[28px] animate-spin">progress_activity</span>
      <span className="text-xs font-black uppercase tracking-wider">{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 font-semibold flex items-start gap-2">
      <span className="material-symbols-outlined text-[20px] text-rose-600">error</span>
      <div className="flex-1">{message}</div>
      {onRetry && <button onClick={onRetry} className="text-xs font-black underline shrink-0">Retry</button>}
    </div>
  );
}
