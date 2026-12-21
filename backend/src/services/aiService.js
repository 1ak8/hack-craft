/**
 * Thin Gemini wrapper with automatic model fallback.
 * If the configured model is busy (503) / unavailable (404), it retries the next
 * candidate so a live demo never stalls on a single overloaded model.
 */
const API_KEY = () => process.env.GEMINI_API_KEY;

const CANDIDATE_MODELS = () => {
  const list = [
    'gemini-3-flash-preview',
    process.env.GEMINI_MODEL,
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-3.5-flash',
  ].filter(Boolean);
  return Array.from(new Set(list));
};

let preferredModel = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]);
const TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 14000;

async function callModel(model, payload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY()}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
  } catch (e) {
    const err = new Error(e.name === 'AbortError' ? `Model ${model} timed out` : e.message);
    err.status = 504;
    throw err;
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  const parts = data?.candidates?.[0]?.content?.parts || [];
  let text = '';
  for (const p of parts) if (!p.thought && p.text) text += p.text;
  if (!text.trim()) {
    const err = new Error('Empty AI response');
    err.status = 502;
    throw err;
  }
  return text.trim();
}

/**
 * @param {object} opts
 * @param {string} opts.prompt
 * @param {string} [opts.system]
 * @param {boolean} [opts.json]
 * @param {{mimeType:string,data:string}} [opts.image]
 * @param {number} [opts.temperature]
 * @param {number} [opts.maxOutputTokens]
 * @returns {Promise<{text:string, model:string}>}
 */
async function generate({ prompt, system, json = false, image = null, temperature = 0.4, maxOutputTokens = 1200 }) {
  if (!API_KEY()) {
    const err = new Error('GEMINI_API_KEY is not configured on the server');
    err.code = 'NO_KEY';
    throw err;
  }

  const parts = [{ text: prompt }];
  if (image?.data) {
    parts.push({ inline_data: { mime_type: image.mimeType || 'image/jpeg', data: image.data } });
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      maxOutputTokens,
      ...(json ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };

  const candidates = CANDIDATE_MODELS();
  const ordered = preferredModel ? [preferredModel, ...candidates.filter((m) => m !== preferredModel)] : candidates;
  let lastErr = null;

  for (let round = 0; round < 2; round += 1) {
    for (const model of ordered) {
      const t0 = Date.now();
      try {
        const text = await callModel(model, payload);
        preferredModel = model;
        if (process.env.AI_DEBUG) console.log(`[ai] ${model} ok in ${Date.now() - t0}ms`);
        return { text, model };
      } catch (e) {
        if (process.env.AI_DEBUG) console.log(`[ai] round ${round + 1} ${model} failed in ${Date.now() - t0}ms: ${e.status} ${e.message}`);
        lastErr = e;
        if (!RETRYABLE.has(e.status)) { round = 99; break; }
      }
    }
    if (round < 1) await sleep(500 + round * 400);
  }
  throw lastErr || new Error('AI service unavailable');
}

function parseJson(text) {
  if (!text) return null;
  const cleaned = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(cleaned); } catch { /* try extracting */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* ignore */ }
  }
  return null;
}

module.exports = { generate, parseJson, CANDIDATE_MODELS };
