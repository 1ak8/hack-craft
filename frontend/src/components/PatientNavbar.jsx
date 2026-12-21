import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LanguageSelector from './LanguageSelector';

const PRIMARY = [
  { to: '/patient', label: 'Home', icon: 'dashboard', exact: true },
  { to: '/patient/assistant', label: 'AI Assistant', icon: 'smart_toy' },
  { to: '/patient/estimator', label: 'Cost Estimator', icon: 'calculate' },
  { to: '/patient/find-care', label: 'Find Care', icon: 'local_hospital' },
  { to: '/patient/compare', label: 'Compare', icon: 'compare_arrows' },
  { to: '/patient/plans', label: 'My Plans', icon: 'event_note' },
  { to: '/patient/reports', label: 'Reports', icon: 'lab_profile' },
];

const SECONDARY = [
  { to: '/patient/emergency', label: 'Emergency', icon: 'emergency', cls: 'text-rose-700' },
  { to: '/patient/claim-check', label: 'Claim / Bill Check', icon: 'fact_check', cls: 'text-slate-700' },
  { to: '/patient/profile', label: 'Health Profile', icon: 'person', cls: 'text-slate-700' },
];

export default function PatientNavbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (item) => (item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to));
  const moreActive = SECONDARY.some((s) => location.pathname.startsWith(s.to));

  const navCls = (active) => `px-3 py-2 font-black text-[12.5px] rounded-xl transition-all duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
    active ? 'bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-sm shadow-teal-700/25' : 'text-slate-600 hover:text-teal-950 hover:bg-teal-50/80'
  }`;

  const go = (to) => { setOpen(false); setMoreOpen(false); navigate(to); };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 w-full">
      <div className="w-full px-3 sm:px-4 lg:px-6 xl:px-8 flex items-center gap-2 h-[68px]">
        {/* Brand */}
        <Link to="/patient" className="flex items-center gap-2.5 shrink-0 group" onClick={() => setOpen(false)}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 via-teal-600 to-emerald-500 p-0.5 shadow-md shadow-teal-700/20 flex items-center justify-center shrink-0">
            <img src="/images/logo-transparent.png" alt="SehatSaarthi" className="w-full h-full rounded-[10px] object-cover notranslate bg-white" translate="no" />
          </div>
          <div className="flex flex-col">
            <span className="font-brand font-black text-slate-900 tracking-tight text-[20px] leading-none group-hover:text-teal-700 transition-colors notranslate" translate="no">SehatSaarthi</span>
            <span className="text-[8.5px] uppercase font-black tracking-wider text-teal-800 mt-0.5 hidden sm:block">Smart Healthcare Navigator</span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 flex-1 min-w-0 overflow-x-auto scrollbar-hide px-2 ml-2">
          {PRIMARY.map((item) => (
            <Link key={item.to} to={item.to} className={navCls(isActive(item))}>
              <span className="material-symbols-outlined text-[17px]">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="relative shrink-0">
            <button onClick={() => setMoreOpen((v) => !v)} className={navCls(moreActive || moreOpen)}>
              <span className="material-symbols-outlined text-[17px]">apps</span>
              <span>More</span>
              <span className="material-symbols-outlined text-[15px]">expand_more</span>
            </button>
            {moreOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-glass p-2 z-50 animate-fadeIn">
                  {SECONDARY.map((s) => (
                    <Link key={s.to} to={s.to} onClick={() => setMoreOpen(false)} className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-black hover:bg-slate-50 ${location.pathname.startsWith(s.to) ? 'bg-teal-50 text-teal-800' : s.cls}`}>
                      <span className="material-symbols-outlined text-[18px]">{s.icon}</span>
                      {s.label}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </nav>

        {/* Right controls */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="hidden sm:block"><LanguageSelector /></div>
          <a className="h-9 px-2.5 flex items-center gap-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black rounded-xl hover:bg-rose-100 transition-all" href="tel:108" title="Emergency Ambulance">
            <span className="material-symbols-outlined text-rose-600 text-[17px] animate-pulse">call</span>
            <span className="font-mono">108</span>
          </a>
          <button onClick={() => { if (window.confirm('Sign out of SehatSaarthi?')) logout(); }} className="hidden sm:flex w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 border border-slate-200 items-center justify-center transition-all" title="Sign Out">
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
          <button onClick={() => setOpen((v) => !v)} className="lg:hidden w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center" aria-label="Menu">
            <span className="material-symbols-outlined text-[20px]">{open ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden bg-white border-t border-slate-100 shadow-glass max-h-[calc(100vh-68px)] overflow-y-auto animate-fadeIn">
          <div className="p-4 grid grid-cols-2 gap-2">
            {[...PRIMARY, ...SECONDARY].map((item) => (
              <button key={item.to} onClick={() => go(item.to)} className={`flex items-center gap-2 px-3 py-3 rounded-xl text-xs font-black text-left border ${isActive(item) ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
          <div className="px-4 pb-4 flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-500 truncate">{user?.name} · {user?.role?.replace('_', ' ')}</div>
            <button onClick={() => { if (window.confirm('Sign out?')) logout(); }} className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">logout</span> Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
