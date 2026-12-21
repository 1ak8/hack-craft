import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";

export default function Auth() {
  const [params] = useSearchParams();
  const isSignup = params.get("mode") === "signup";
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isSignup) await signup(form);
      else await login({ email: form.email, password: form.password });
      navigate("/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(role) {
    setForm(
      role === "admin"
        ? { name: "", email: "admin@medsaarthi.in", password: "admin123" }
        : { name: "", email: "riya@demo.in", password: "demo123" }
    );
    setError("");
  }

  return (
    <main className="auth">
      <div className="card auth__card">
        <div className="kicker">{isSignup ? "Create account" : "Welcome back"}</div>
        <h2>{isSignup ? "Start your care journey." : "Sign in to MedSaarthi."}</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
          {isSignup
            ? "One account keeps your estimates, comparisons and care plans synced live."
            : "Your estimates, comparisons and care plans are waiting."}
        </p>

        <form onSubmit={submit}>
          {isSignup && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" value={form.name} onChange={set("name")} placeholder="Your full name" autoComplete="name" required />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={form.email} onChange={set("email")} placeholder="you@example.in" autoComplete="email" required />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" value={form.password} onChange={set("password")} placeholder="••••••••" autoComplete={isSignup ? "new-password" : "current-password"} required />
          </div>

          {error && <div className="alert">{error}</div>}

          <button className="btn btn--solid" disabled={busy} style={{ justifyContent: "center", marginTop: 4 }}>
            {busy ? "Working…" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>

        {!isSignup && (
          <div className="demo-creds">
            <span className="kicker">Demo logins</span>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button type="button" className="btn" style={{ flex: 1, justifyContent: "center", padding: "8px 10px", fontSize: 12 }} onClick={() => fillDemo("patient")}>
                Patient demo
              </button>
              <button type="button" className="btn" style={{ flex: 1, justifyContent: "center", padding: "8px 10px", fontSize: 12 }} onClick={() => fillDemo("admin")}>
                Admin demo
              </button>
            </div>
            <p className="mono" style={{ fontSize: 10, color: "var(--muted)", margin: "8px 0 0" }}>
              patient: riya@demo.in / demo123 · admin: admin@medsaarthi.in / admin123
            </p>
          </div>
        )}

        <div className="auth__switch">
          {isSignup ? (
            <>
              Already have an account? <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/login?mode=signup">Create an account</Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
