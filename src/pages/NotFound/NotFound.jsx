import { Link } from "react-router-dom";
import "./NotFound.css";

function NotFound() {
  return (
    <main className="not-found-page">
      <span className="not-found-brand">ELEMENTS</span>
      <h1>404</h1>
      <h2>Looks like this Element is missing.</h2>
      <p>
        The page may have moved, or the link might be incorrect.
        Let's find something inspiring instead.
      </p>

      <div className="not-found-actions">
        <Link to="/" className="not-found-primary">
          Elements
        </Link>
        <Link to="/search" className="not-found-secondary">
          Search
        </Link>
      </div>
    </main>
  );
}

export default NotFound;