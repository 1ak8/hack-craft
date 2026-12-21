// Lazily loads the Google Translate widget.
// The script used to be a blocking <script> in index.html, which delayed the
// first paint of the whole app by several seconds on slow / restricted networks.
// Now it is only fetched when a non-English language is actually used.

const SCRIPT_ID = 'sehat-google-translate';
const CONTAINER_ID = 'google_translate_element';
let loaderPromise = null;

const mountContainer = () => {
  let el = document.getElementById(CONTAINER_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = CONTAINER_ID;
    el.style.display = 'none';
    document.body.appendChild(el);
  }
  return el;
};

export const isGoogleTranslateReady = () =>
  !!(window.google && window.google.translate && window.google.translate.TranslateElement);

export const ensureGoogleTranslate = () => {
  if (isGoogleTranslateReady()) return Promise.resolve(true);
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    mountContainer();

    window.googleTranslateElementInit = () => {
      try {
        // eslint-disable-next-line no-new
        new window.google.translate.TranslateElement(
          { pageLanguage: 'en', autoDisplay: false },
          CONTAINER_ID
        );
      } catch (e) {
        /* ignore – translation is a progressive enhancement */
      }
      finish(true);
    };

    if (document.getElementById(SCRIPT_ID)) return;

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.onerror = () => finish(false);
    document.head.appendChild(script);

    // Never let a blocked/slow CDN hold the UI hostage.
    setTimeout(() => finish(isGoogleTranslateReady()), 8000);
  });

  return loaderPromise;
};

const waitForCombo = (timeout = 6000) =>
  new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const select = document.querySelector('.goog-te-combo');
      if (select) return resolve(select);
      if (Date.now() - started > timeout) return resolve(null);
      setTimeout(tick, 120);
    };
    tick();
  });

export const applyGoogleLanguage = async (googleCode) => {
  const ok = await ensureGoogleTranslate();
  if (!ok) return false;
  const select = await waitForCombo();
  if (!select) return false;
  if (select.value !== googleCode) {
    select.value = googleCode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return true;
};
