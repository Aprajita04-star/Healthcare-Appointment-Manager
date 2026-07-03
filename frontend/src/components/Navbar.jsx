import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const home = user?.role === "admin" ? "/admin" : user?.role === "doctor" ? "/doctor" : "/patient";

  return (
    <div className="navbar">
      <Link to={user ? home : "/"} className="brand">
        Clinic Care
      </Link>
      <nav>
        {user ? (
          <>
            <span className="muted">
              {user.name} ({user.role})
            </span>
            <button onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </nav>
    </div>
  );
}
