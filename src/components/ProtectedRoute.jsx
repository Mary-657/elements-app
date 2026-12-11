import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@clerk/react";

function ProtectedRoute({ children }) {
  const location = useLocation();
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <main className="auth-loading" aria-label="Loading account" />;
  }

  if (!isSignedIn) {
    return (
      <Navigate
        to="/signup"
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
        replace
      />
    );
  }

  return children;
}

export default ProtectedRoute;