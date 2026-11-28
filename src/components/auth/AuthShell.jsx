import React from "react";
import { Link } from "react-router-dom";
import GridBackdrop from "../ui/GridBackdrop";
import { Ic } from "../../pages/public/sfmsUi";
import "./AuthShell.css";

const SIDE = {
  login: { eyebrow: "Welcome back", title: "Pick up right where you left off.", points: ["Balances, budgets and goals at a glance", "Review AI drafts before anything is posted", "Undo mistakes within 30 days"] },
  register: { eyebrow: "Free to start", title: "Your whole financial picture, in one place.", points: ["Accounts, loans, credit purchases and budgets together", "Amounts shown in your own currency", "No credit card required"] },
  recover: { eyebrow: "Account help", title: "Back in, safely.", points: ["Links are sent only to your email", "Your records stay private to your account", "Sign-in locks briefly after repeated failed attempts"] },
};

/** Shared layout for the login / register / password-recovery screens: brand panel on the left, form card on the right. */
export default function AuthShell({ side = "login", icon = "lock", title, subtitle, footer, wide = false, children }) {
  const S = SIDE[side] || SIDE.login;
  return (
    <section className="sfms-auth">
      <aside className="au-side">
        <GridBackdrop tone={0.8} />
        <div className="au-top">
          <span className="au-eyebrow">{S.eyebrow}</span>
          <h2>{S.title}</h2>
          <ul className="au-points">{S.points.map((t) => <li key={t}><Ic n="check" s={16} />{t}</li>)}</ul>
        </div>
        <div className="au-float" aria-hidden="true">
          <div className="au-mini a">
            <div className="au-mh"><b>Transaction review</b><em>Awaiting approval</em></div>
            <div className="au-mr"><span>Salary received</span><b className="g">+ PKR 45,000</b></div>
            <div className="au-mr"><span>Groceries</span><b>− PKR 2,500</b></div>
          </div>
          <div className="au-mini b">
            <div className="au-mh"><b>Europe Trip</b><em className="ok">40%</em></div>
            <div className="au-bar"><i /></div>
          </div>
          <small>Illustrative sample</small>
        </div>
      </aside>

      <div className="au-main">
        <div className={"au-card" + (wide ? " wide" : "")}>
          <div className="au-head">
            <span className="au-ico"><Ic n={icon} s={22} /></span>
            <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          </div>
          {children}
        </div>
        {footer && <p className="au-foot">{footer}</p>}
        <p className="au-priv"><Ic n="shield" s={14} /> Your data stays private to your account.</p>
      </div>
    </section>
  );
}

export const AuthLink = ({ to, children }) => <Link to={to} className="au-link">{children}</Link>;

export function AuthAlert({ children }) {
  return <div className="au-alert" role="alert"><Ic n="alert" s={18} /><span>{children}</span></div>;
}

/** Labelled field with a leading icon and, for passwords, a show/hide toggle. */
export function Field({ label, icon, hint, required, type = "text", className = "", ...props }) {
  const [show, setShow] = React.useState(false);
  const isPw = type === "password";
  return (
    <label className={"au-f " + className}>
      <span className="au-lab">{label}{required && <i> *</i>}</span>
      <span className="au-in">
        {icon && <Ic n={icon} s={18} />}
        <input type={isPw && show ? "text" : type} required={required} {...props} className={isPw ? "au-pw" : undefined} />
        {isPw && (
          <button type="button" className="au-eye" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>
            <Ic n={show ? "eyeoff" : "eye"} s={18} />
          </button>
        )}
      </span>
      {hint && <span className="au-hint">{hint}</span>}
    </label>
  );
}


/* ---------- Choose-a-method step (Google vs email) ---------- */

const MailIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" />
  </svg>
);

const BackIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m15 18-6-6 6-6" />
  </svg>
);

/** First step of every auth screen. `google` is the <GoogleAuth /> element. */
export function MethodPicker({ google, emailLabel = "Continue with email", onEmail }) {
  return (
    <div className="ac-picker">
      {google && (
        <>
          <div className="ac-google">{google}</div>
          <div className="ac-or" role="separator" aria-label="or"><span>or</span></div>
        </>
      )}
      <button type="button" className="ac-email" onClick={onEmail}>
        <MailIcon />
        <span>{emailLabel}</span>
      </button>
    </div>
  );
}

export function BackButton({ onClick, children }) {
  return (
    <button type="button" className="ac-back" onClick={onClick}>
      <BackIcon />
      <span>{children}</span>
    </button>
  );
}

/** Shows which Google account is being used. */
export function GoogleProfile({ profile }) {
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
  const initial = (name || profile.email || "G").charAt(0).toUpperCase();
  return (
    <div className="ac-profile">
      {profile.picture
        ? <img src={profile.picture} alt="" referrerPolicy="no-referrer" />
        : <span className="ac-av" aria-hidden="true">{initial}</span>}
      <div className="ac-profile-t">
        {name && <b>{name}</b>}
        <small>{profile.email}</small>
      </div>
    </div>
  );
}

/** Reads name, email and photo from the Google ID token. Display only: the backend still verifies the token. */
export function decodeGoogleCredential(credential) {
  const empty = { email: "", first_name: "", last_name: "", picture: "" };
  try {
    const b64 = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(b64).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
    );
    const p = JSON.parse(json);
    return { email: p.email || "", first_name: p.given_name || "", last_name: p.family_name || "", picture: p.picture || "" };
  } catch {
    return empty;
  }
}

/** Stops Google from silently re-selecting the same account after the user says "no". */
export function forgetGoogleChoice() {
  try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch { /* ignore */ }
}
