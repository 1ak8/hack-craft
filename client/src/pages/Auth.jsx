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

  return (
    <main className="auth">
      <div className="card auth__card">
        <div className="kicker">{isSignup ? "Create account" : "Welcome back"}</div>
        <h2>{isSignup ? "Join the demo." : "Sign in."}</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
          {isSignup
            ? "One account, synced live across every tab."
            : "Pick up right where the team left off."}
        </p>

        <form onSubmit={submit}>
          {isSignup && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" value={form.name} onChange={set("name")} placeholder="Lokesh Suryawanshi" autoComplete="name" required />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={form.email} onChange={set("email")} placeholder="you@team.dev" autoComplete="email" required />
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
