import React from "react";
import { useLocation } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/react";
import defaultPins from "../../data/pins";
import "./Auth.css";

const clerkAppearance = {
  elements: {
    rootBox: {
      width: "100%",
      margin: "0 auto",
    },
    card: {
      width: "100%",
      boxShadow: "none",
      background: "transparent",
      border: "none",
      padding: "0",
    },
    header: {
      display: "none",
    },
    headerTitle: {
      color: "#191919",
      fontSize: "21px",
      fontWeight: "650",
      letterSpacing: "-0.5px",
    },
    headerSubtitle: {
      color: "#777777",
      fontSize: "13px",
    },
    socialButtonsBlockButton: {
      minHeight: "42px",
      borderRadius: "999px",
      borderColor: "#d8d6d1",
      background: "rgba(255, 255, 255, 0.72)",
      color: "#20241f",
      fontSize: "12px",
      fontWeight: "600",
      boxShadow: "none",
      transition: "background 160ms ease, border-color 160ms ease",
    },
    formFieldLabel: {
      color: "#343a34",
      fontSize: "13px",
      fontWeight: "600",
    },
    formFieldInput: {
      minHeight: "42px",
      borderRadius: "999px",
      borderColor: "#e2e0dc",
      background: "rgba(255, 255, 255, 0.76)",
      color: "#20241f",
      fontSize: "14px",
      boxShadow: "none",
    },
    formButtonPrimary: {
      minHeight: "44px",
      background: "#183b2c",
      color: "#ffffff",
      borderRadius: "999px",
      fontSize: "13px",
      fontWeight: "600",
      boxShadow: "none",
      transition: "background 160ms ease",
    },
    dividerLine: {
      background: "#e7e9e5",
    },
    dividerText: {
      color: "#8a9089",
      fontSize: "12px",
    },
    footer: {
      background: "transparent",
    },
    footerActionLink: {
      color: "#285b42",
      fontWeight: "600",
    },
    formFieldAction: {
      color: "#285b42",
    },
  },
};

function Auth() {
  const location = useLocation();
  const isSignUp = location.pathname.replace(/\/$/, "") === "/signup";
  const appUrl = `${window.location.origin}${import.meta.env.BASE_URL}`;
  const destination =
    typeof location.state?.from === "string"
      ? `${appUrl}${location.state.from.replace(/^\//, "")}`
      : appUrl;

  return (
    <main className="auth-page">
      <div className="auth-gallery" aria-hidden="true">
        {defaultPins.slice(0, 8).map((pin, index) => (
          <div
            className={`auth-gallery-photo auth-gallery-photo-${index + 1}`}
            key={pin.id}
          >
            <img src={pin.image} alt="" />
          </div>
        ))}
      </div>

      <section className="auth-card">
        <div className="auth-card-content">
          <div className="auth-identity">
            <div className="auth-element-row" aria-hidden="true">
              <span className="auth-element-icon auth-element-earth">◉</span>
              <span className="auth-element-icon auth-element-fire">♨</span>
              <span className="auth-element-icon auth-element-water">≋</span>
              <span className="auth-element-icon auth-element-air">〰</span>
            </div>
            <span className="auth-brand-name">ELEMENTS</span>
          </div>

          <div className="auth-form-content">
            <header className="auth-heading">
              <span className="auth-eyebrow">
                {isSignUp ? "YOUR CREATIVE SPACE" : "GOOD TO SEE YOU"}
              </span>
              <h1>
                {isSignUp ? "Make room for inspiration." : "Welcome back."}
              </h1>
              <p>
                {isSignUp
                  ? "Create an account to save the ideas you love."
                  : "Sign in to pick up where your inspiration left off."}
              </p>
            </header>

            <div className="clerk-auth">
              {isSignUp ? (
                <SignUp
                  routing="hash"
                  signInUrl={`${import.meta.env.BASE_URL}login/`}
                  forceRedirectUrl={destination}
                  appearance={clerkAppearance}
                />
              ) : (
                <SignIn
                  routing="hash"
                  signUpUrl={`${import.meta.env.BASE_URL}signup/`}
                  forceRedirectUrl={destination}
                  appearance={clerkAppearance}
                />
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Auth;