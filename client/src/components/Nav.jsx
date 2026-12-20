import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";

export default function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="nav">
      <div className="wrap nav__inner">
        <Link to="/" className="brand">
          <span className="brand__mark">◆</span>
          <span>Project</span>
        </Link>

        <nav className="nav__links">
          {user ? (
            <>
              <Link to="/app" className="btn btn--ghost">
                Board
              </Link>
              <button
                className="btn"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn--ghost">
                Log in
              </Link>
              <Link to="/login?mode=signup" className="btn btn--solid">
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
