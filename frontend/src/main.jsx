import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ensureGoogleTranslate } from './services/googleTranslate';
import './index.css';
import './i18n';

// Google Translate protection (kept very cheap).
// The previous implementation ran a document-wide query + inline style writes on
// EVERY DOM mutation (including style attributes), which made dashboards render
// noticeably slower. The banner is now hidden with pure CSS in index.html, so
// here we only tag icon nodes once per frame at most.
if (typeof window !== 'undefined') {
  let scheduled = false;

  const markIcons = () => {
    scheduled = false;
    const icons = document.querySelectorAll('.material-symbols-outlined:not(.notranslate)');
    for (let i = 0; i < icons.length; i += 1) {
      icons[i].classList.add('notranslate');
      icons[i].setAttribute('translate', 'no');
    }
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(markIcons);
    else setTimeout(markIcons, 16);
  };

  window.addEventListener('DOMContentLoaded', schedule);
  // Route changes / async renders add icons later; observe structure only
  // (no attribute watching, no layout writes) and coalesce to one pass per frame.
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Translate is a progressive enhancement: only fetch it when it is needed.
  const savedLang = localStorage.getItem('sehatsaarthi_lang') || localStorage.getItem('aarogyanet_lang');
  if (savedLang && savedLang !== 'en') {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => ensureGoogleTranslate(), { timeout: 4000 });
    } else {
      setTimeout(ensureGoogleTranslate, 1500);
    }
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
