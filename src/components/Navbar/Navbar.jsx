import React from "react";
import { useClerk, useUser } from "@clerk/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import elementsMark from "../../assets/elements-mark.png";
import "./Navbar.css";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();

  const email =
    user?.primaryEmailAddress?.emailAddress ||
    "elementsuser@example.com";

  const userName = user?.fullName || email;

  const emailInitials = email
    .split("@")[0]
    .split(/[._\-+\s]+/) 
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "E";

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/signup", { replace: true });
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  };

  const isActive = (path) => location.pathname === path;

  return (
    <>
      <header className="navbar navbar-home">
        {/* LOGO */}
        <Link to="/" className="navbar-logo" aria-label="Elements home">
          <img
            src={elementsMark}
            alt="Elements"
            className="navbar-logo-image"
          />
        </Link>

        {/* MAIN NAVIGATION */}
        <nav className="navbar-links" aria-label="Primary navigation">
          <Link
            to="/"
            aria-current={isActive("/") ? "page" : undefined}
          >
            Home
          </Link>

          <Link
            to="/search"
            aria-current={isActive("/search") ? "page" : undefined}
          >
            Elements
          </Link>
        </nav>

        {/* SEARCH */}
        <Link to="/search" className="navbar-search">
          <span className="navbar-search-placeholder">
            Search for ideas
          </span>

          <span className="navbar-search-tools" aria-hidden="true">
            <span>
              <svg viewBox="0 0 24 24">
                <path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z" />
                <circle cx="12" cy="13.5" r="3.5" />
              </svg>
            </span>

            <span>
              <svg viewBox="0 0 24 24">
                <rect x="9" y="3" width="6" height="12" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21m-4 0h8" />
              </svg>
            </span>
          </span>
        </Link>

        {/* USER ACTIONS */}
        <div className="navbar-actions">
          <Link
            to="/create"
            className="navbar-home-action"
            aria-label="Create an Element"
          >
            <span aria-hidden="true">＋</span>
          </Link>

          <Link
            to="/boards"
            className="navbar-home-action"
            aria-label="Your boards"
          >
            <span aria-hidden="true">▤</span>
          </Link>

          <Link
            to="/profile"
            className="navbar-home-profile"
            aria-label="Your profile"
          >
            {isLoaded ? emailInitials : "E"}
          </Link>

          <button
            type="button"
            className="navbar-home-signout"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </div>
      </header>

      {/* SIDE NAVIGATION */}
      <aside className="home-sidebar" aria-label="Main navigation">
        <Link
          to="/"
          className={`home-sidebar-link${isActive("/") ? " active" : ""}`}
          aria-label="Home"
        >
          <span aria-hidden="true">⌂</span>
        </Link>

        <Link
          to="/search"
          className={`home-sidebar-link${isActive("/search") ? " active" : ""}`}
          aria-label="Elements"
        >
          <span aria-hidden="true">⌕</span>
        </Link>

        <Link
          to="/create"
          className={`home-sidebar-link${isActive("/create") ? " active" : ""}`}
          aria-label="Create an Element"
        >
          <span aria-hidden="true">＋</span>
        </Link>

        <Link
          to="/boards"
          className={`home-sidebar-link${location.pathname.startsWith("/boards") ? " active" : ""}`}
          aria-label="Boards"
        >
          <span aria-hidden="true">▤</span>
        </Link>

        <Link
          to="/profile"
          className={`home-sidebar-link${isActive("/profile") ? " active" : ""}`}
          aria-label="Profile"
        >
          <span aria-hidden="true">☻</span>
        </Link>

        <Link
          to="/profile"
          className="home-sidebar-link home-sidebar-settings"
          aria-label="Account"
        >
          <span aria-hidden="true">⚙</span>
        </Link>
      </aside>
    </>
  );
};

export default Navbar;