import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { inr } from "../lib/format";

const EXAMPLES = [
  "seene me dard aur dhakdhak ho rahi hai",
  "मुझे बुखार और कमजोरी लग रही है",
  "knee pain and swelling for 2 weeks",
  "बच्चे को तेज़ बुखार है",
  "acidity and stomach pain after eating",
  "नींद नहीं आती, घबराहट होती है",
];

const CONF_LABEL = { high: "High match", medium: "Medium match", low: "Low match", none: "No match" };

export default function Assistant() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setBusy(true);
    try {
      const data = await api("/assistant/message", { method: "POST", body: { message: q }, auth: false });
      setMessages((m) => [...m, { role: "bot", data }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "bot", error: err.message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">01 · AI symptom guide</div>
          <h1 className="display">Where should you start?</h1>
          <p className="page__sub">
            Describe how you feel in English, Hindi or Hinglish. MedSaarthi suggests the right specialty and
            explains its reasoning — it does not diagnose.
          </p>
        </div>
      </header>

      <div className="chat card">
        <div className="chat__body">
          {messages.length === 0 && (
            <div className="chat__empty">
              <div className="kicker">Try one of these</div>
              <div className="chips" style={{ marginTop: 12 }}>
                {EXAMPLES.map((e) => (
                  <button className="chip" key={e} onClick={() => send(e)}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === "user" ? (
              <div className="msg msg--user" key={i}>
                <div className="msg__bubble">{m.text}</div>
              </div>
            ) : m.error ? (
              <div className="msg" key={i}>
                <div className="alert">{m.error}</div>
              </div>
            ) : (
              <BotCard key={i} data={m.data} navigate={navigate} />
            )
          )}

          {busy && (
            <div className="msg">
              <div className="msg__bubble msg__bubble--bot mono">analysing symptoms…</div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          className="chat__input"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 3 din se bukhar aur khaansi hai…"
            aria-label="Describe your symptoms"
          />
          <button className="btn btn--solid" disabled={busy || !input.trim()}>
            {busy ? "…" : "Ask →"}
          </button>
        </form>
      </div>

      <p className="fineprint">
        MedSaarthi provides general guidance only, not a medical diagnosis. In an emergency call 108 or go to
        the nearest emergency department. Your message is not stored.
      </p>
    </div>
  );
}

function BotCard({ data, navigate }) {
  const s = data.specialty;
  const ns = data.nextStep;

  return (
    <div className="msg">
      <div className="botcard card">
        {data.emergency?.isEmergency && (
          <div className="emergency">
            <b>⚠ Possible emergency</b>
            <span>
              Your message contains warning signs ({data.emergency.matchedKeywords.join(", ")}). Please call{" "}
              <b>108</b> or go to the nearest 24×7 emergency department now.
            </span>
            <button className="btn btn--solid" style={{ padding: "8px 14px", fontSize: 12 }} onClick={() => navigate("/app/hospitals?emergency=1")}>
              Find emergency hospitals →
            </button>
          </div>
        )}

        <div className="botcard__top">
          <div>
            <div className="kicker">Recommended specialty</div>
            <div className="botcard__specialty">
              {s ? (
                <>
                  {s.name}
                  <span>{s.nameHi}</span>
                </>
              ) : (
                "General Physician"
              )}
            </div>
          </div>
          <span className={`badge badge--${data.confidence}`}>{CONF_LABEL[data.confidence]}</span>
        </div>

        <p className="botcard__reply">{data.replyEn}</p>
        <p className="botcard__reply botcard__reply--hi">{data.replyHi}</p>

        <div className="botcard__grid">
          <div>
            <div className="kicker">Why this match</div>
            <p className="botcard__why">{data.explanation}</p>
            {data.matchedKeywords.length > 0 && (
              <div className="chips" style={{ marginTop: 8 }}>
                {data.matchedKeywords.map((k) => (
                  <span className="chip chip--static" key={k}>
                    {k}
                  </span>
                ))}
              </div>
            )}
            {data.otherSpecialties.length > 0 && (
              <p className="fineprint" style={{ marginTop: 8 }}>
                Also possible: {data.otherSpecialties.map((o) => o.name).join(", ")}
              </p>
            )}
          </div>

          <div>
            <div className="kicker">Tests usually advised</div>
            <ul className="ticks">
              {(data.suggestedTests.length ? data.suggestedTests : ["Clinical examination"]).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="botcard__next">
          <div>
            <span className="kicker">Typical consultation</span>
            <b>
              {inr(ns.consultEstimate.low)} – {inr(ns.consultEstimate.high)}
            </b>
          </div>
          <div>
            <span className="kicker">Hospitals that can help</span>
            <b>{ns.hospitalsAvailable} in Nashik</b>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {s && (
              <button className="btn" style={{ padding: "9px 14px", fontSize: 13 }} onClick={() => navigate(`/app/hospitals?specialty=${s.id}`)}>
                Find {s.name} →
              </button>
            )}
            <button className="btn" style={{ padding: "9px 14px", fontSize: 13 }} onClick={() => navigate("/app/estimator?treatment=consult_specialist")}>
              Estimate costs
            </button>
          </div>
        </div>

        <p className="fineprint">{data.disclaimer}</p>
      </div>
    </div>
  );
}
