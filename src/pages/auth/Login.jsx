import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../api/auth";
import { apiErrorMessage } from "../../api/client";
import Button from "../../components/ui/Button";
import Seo from "../../components/Seo";
import GoogleAuth, { GOOGLE_ENABLED, GoogleLinkForm } from "../../components/auth/GoogleAuth";
import AuthShell, {
  AuthAlert, Field, MethodPicker, BackButton, GoogleProfile, forgetGoogleChoice,
} from "../../components/auth/AuthShell";

// view: "choose" -> "email" | "confirm" (Google account has no SFMS account yet)
const COPY = {
  choose: ["Welcome to SFMS", "Choose how you'd like to log in."],
  email: ["Log in with email", "Enter your email and password."],
  confirm: ["No account found", "This Google account isn't registered with SFMS yet."],
  link: ["Connect your Google account", "An SFMS account already uses this email."],
};

export default function Login() {
  const { login, notice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState("choose");
  const [form, setForm] = useState({ email: "", password: "" });
  const [googleProfile, setGoogleProfile] = useState(null);
  const [linkInfo, setLinkInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [error, setError] = useState("");

  const goAfterLogin = () => navigate(location.state?.from?.pathname || "/dashboard", { replace: true });

  const go = (next) => {
    setError("");
    clearNotice();
    setNeedsVerification(false);
    setView(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    clearNotice();
    setNeedsVerification(false);
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success("Welcome back!");
      goAfterLogin();
    } catch (err) {
      const message = apiErrorMessage(err, "Invalid email or password.");
      const unverified = err?.response?.status === 403 && /verify your email/i.test(message);
      setNeedsVerification(unverified);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!form.email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setResending(true);
    try {
      await authApi.resendVerification(form.email.trim());
      toast.success("If this account is awaiting verification, a new verification link has been sent.");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not resend the verification email."));
    } finally {
      setResending(false);
    }
  };

  // GoogleAuth: this Google account has no SFMS account yet -> ask before registering.
  const handleNewGoogleUser = (profile) => { setGoogleProfile(profile); go("confirm"); };
  // GoogleAuth: an SFMS account already uses this email -> confirm with its password.
  const handleLinkRequired = (info) => { setLinkInfo(info); go("link"); };
  const backToChoose = (message) => { go("choose"); if (typeof message === "string" && message) setError(message); };

  const acceptRegistration = () => navigate("/register", { state: { google: googleProfile } });

  const declineRegistration = () => {
    forgetGoogleChoice();
    setGoogleProfile(null);
    go("choose");
  };

  const [title, subtitle] = COPY[view];

  return (
    <>
      <Seo title="Log In" description="Log in to your SFMS account to track income, expenses, loans, budgets, and savings goals." path="/login" />
      <AuthShell
        side="login" icon={view === "confirm" ? "user" : "lock"} title={title} subtitle={subtitle}
        footer={<>Don't have an account? <Link to="/register">Create one</Link></>}
      >
        <div className="ac-view" key={view}>
          {view === "choose" && (
            <>
              {notice && !error && <AuthAlert>{notice}</AuthAlert>}
              {error && <AuthAlert>{error}</AuthAlert>}
              <MethodPicker
                google={GOOGLE_ENABLED ? (
                  <GoogleAuth
                    label="continue_with"
                    onSuccess={goAfterLogin}
                    onProfileRequired={handleNewGoogleUser}
                    onLinkRequired={handleLinkRequired}
                    onError={setError}
                  />
                ) : null}
                onEmail={() => go("email")}
              />
            </>
          )}

          {view === "email" && (
            <form onSubmit={handleSubmit} noValidate>
              <BackButton onClick={() => go("choose")}>Other log in options</BackButton>
              {notice && !error && <AuthAlert>{notice}</AuthAlert>}
              {error && <AuthAlert>{error}</AuthAlert>}
              <Field
                label="Email" icon="mail" type="email" required autoFocus autoComplete="email" placeholder="you@example.com"
                value={form.email}
                onChange={(e) => { setForm({ ...form, email: e.target.value }); setNeedsVerification(false); }}
              />
              <Field
                label="Password" icon="lock" type="password" required autoComplete="current-password" placeholder="Your password"
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <Link to="/forgot-password" className="au-forgot">Forgot password?</Link>
              {needsVerification && (
                <Button type="button" variant="secondary" className="w-full" loading={resending} onClick={handleResendVerification}>
                  Resend verification email
                </Button>
              )}
              <Button type="submit" className="w-full" loading={loading}>Log in</Button>
            </form>
          )}

          {view === "link" && linkInfo && (
            <>
              <BackButton onClick={() => go("choose")}>Other log in options</BackButton>
              <GoogleLinkForm ticket={linkInfo.ticket} emailHint={linkInfo.emailHint} onSuccess={goAfterLogin} onExpired={backToChoose} />
            </>
          )}

          {view === "confirm" && googleProfile && (
            <>
              <GoogleProfile profile={googleProfile} />
              <p className="ac-text">
                We couldn't find an SFMS account linked to this Google account. Would you like to create a new account with it?
              </p>
              <div className="ac-actions">
                <Button type="button" className="w-full" onClick={acceptRegistration}>Yes, create an account</Button>
                <Button type="button" variant="secondary" className="w-full" onClick={declineRegistration}>No, go back</Button>
              </div>
            </>
          )}
        </div>
      </AuthShell>
    </>
  );
}
