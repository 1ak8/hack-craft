import { Link } from "react-router-dom";
import Console from "../components/Console";
import { useAuth } from "../lib/auth";

const FEATURES = [
  {
    n: "01",
    t: "Realtime by default",
    d: "Socket.io presence and live updates. Open two tabs and watch state sync instantly — no refresh.",
  },
  {
    n: "02",
    t: "Zero-setup data layer",
    d: "Runs on MongoDB in production, and falls back to an in-memory store automatically so the demo never crashes.",
  },
  {
    n: "03",
    t: "Built to be judged",
    d: "Auth, drag-and-drop board, live console and a considered interface. Replace one file to fit your theme.",
  },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <main>
      <section className="hero wrap">
        <div className="hero__grid">
          <div>
            <div className="kicker">Hackathon build · MERN · Realtime</div>
            <h1 className="display" style={{ marginTop: 18 }}>
              Ship the idea.
              <br />
              <em>Keep the wow.</em>
            </h1>
            <p>
              A production-shaped MERN foundation: JWT auth, a live socket layer, a drag-and-drop
              board and a data layer that refuses to fail on stage.
            </p>

            <div className="hero__actions">
              <Link to={user ? "/app" : "/login?mode=signup"} className="btn btn--solid">
                {user ? "Open the board" : "Launch the demo"} →
              </Link>
              <Link to="/login" className="btn">
                Sign in
              </Link>
            </div>

            <div className="ticker">
              <span className="dot" />
              <span className="mono" style={{ fontSize: 12, color: "var(--text-dim)" }}>
                realtime layer online — try the console →
              </span>
            </div>
          </div>

          <Console />
        </div>
      </section>

      <section className="section wrap">
        <div className="kicker">What's inside</div>
        <h2>Three things judges remember.</h2>
        <div className="grid-3">
          {FEATURES.map((f) => (
            <article className="feature" key={f.n}>
              <div className="feature__num">{f.n}</div>
              <h3>{f.t}</h3>
              <p>{f.d}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section wrap">
        <div className="kicker">How it's wired</div>
        <h2>One file changes for your theme.</h2>
        <div className="card" style={{ padding: 24, fontFamily: "var(--font-mono)", fontSize: 13, lineHeight: 2 }}>
          <div><span style={{ color: "var(--muted)" }}>client</span> → React + Vite · Vite proxy to :4000</div>
          <div><span style={{ color: "var(--muted)" }}>server</span> → Express + Socket.io + JWT</div>
          <div><span style={{ color: "var(--muted)" }}>data&nbsp;&nbsp;</span> → MongoDB if <b style={{ color: "var(--accent)" }}>MONGODB_URI</b> set, else in-memory</div>
          <div><span style={{ color: "var(--muted)" }}>domain</span> → <b style={{ color: "var(--accent)" }}>server/src/routes/records.js</b></div>
        </div>
      </section>

      <footer className="wrap footer">
        <span>Built for the hackathon · MERN</span>
        <span className="mono">v1.0</span>
      </footer>
    </main>
  );
}
