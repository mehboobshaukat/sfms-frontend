import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { authApi } from "../../api/auth";
import { apiErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import Button from "../ui/Button";
import { AuthAlert, Field, decodeGoogleCredential } from "./AuthShell";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const GIS_SRC = "https://accounts.google.com/gsi/client";

/** False when VITE_GOOGLE_CLIENT_ID is missing: pages then show the email option only. */
export const GOOGLE_ENABLED = Boolean(CLIENT_ID);

let gisPromise = null;
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = () => { gisPromise = null; reject(new Error("Google sign-in could not be loaded.")); };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

const randomNonce = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

/**
 * The "Continue with Google" button only. Google proves who the person is; the backend verifies the
 * ID token (signature, audience, expiry, verified e-mail, nonce) and then issues SFMS's own session.
 *
 * The page decides what to show for each outcome:
 *   authenticated     -> handled here (session started), then onSuccess()
 *   link_required     -> onLinkRequired({ ticket, emailHint })   an SFMS account already uses this e-mail
 *   profile_required  -> onProfileRequired({ ticket, email, first_name, last_name, picture })   no SFMS account yet
 *   any failure       -> onError(message)
 */
export default function GoogleAuth({ onSuccess, onProfileRequired, onLinkRequired, onError, label = "continue_with" }) {
  const { finishLogin } = useAuth();
  const buttonRef = useRef(null);
  const nonceRef = useRef(randomNonce());
  const handlers = useRef({});
  handlers.current = { onSuccess, onProfileRequired, onLinkRequired, onError };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const report = (message) => {
    setError(message);
    handlers.current.onError?.(message);
  };

  const run = async (credential) => {
    setBusy(true);
    report("");
    try {
      const result = await authApi.googleLogin(credential, nonceRef.current);
      if (result.status === "authenticated") {
        await finishLogin();
        toast.success("Signed in with Google.");
        handlers.current.onSuccess?.();
      } else if (result.status === "link_required") {
        handlers.current.onLinkRequired?.({ ticket: result.ticket, emailHint: result.email_hint || "" });
      } else if (result.status === "profile_required") {
        const info = decodeGoogleCredential(credential);
        handlers.current.onProfileRequired?.({
          ticket: result.ticket,
          email: info.email,
          picture: info.picture,
          first_name: result.prefill?.first_name || info.first_name,
          last_name: result.prefill?.last_name || info.last_name,
        });
      }
    } catch (err) {
      report(apiErrorMessage(err, "Google sign-in failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;
    loadGis()
      .then(() => {
        const el = buttonRef.current;
        if (cancelled || !el) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          nonce: nonceRef.current,
          callback: (response) => run(response.credential),
          ux_mode: "popup",
          auto_select: false,
        });
        window.google.accounts.id.renderButton(el, {
          type: "standard", theme: "outline", size: "large", text: label, shape: "pill",
          width: Math.max(200, Math.min(400, el.clientWidth || 320)),
        });
      })
      .catch((err) => !cancelled && report(err.message));
    return () => { cancelled = true; };
  }, [label]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!CLIENT_ID) return null;

  return (
    <div className="au-google">
      {error && !onError && <AuthAlert>{error}</AuthAlert>}
      <div
        ref={buttonRef}
        style={{ display: "flex", justifyContent: "center", minHeight: 44, opacity: busy ? 0.6 : 1, pointerEvents: busy ? "none" : "auto" }}
      />
    </div>
  );
}

/**
 * Shown when an SFMS account already uses the Google e-mail: the person proves it's theirs with the
 * SFMS password once. `onExpired(message)` is called if the ticket ran out, so the page can go back.
 */
export function GoogleLinkForm({ ticket, emailHint, onSuccess, onExpired }) {
  const { finishLogin } = useAuth();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError("");
    try {
      const result = await authApi.googleLink(ticket, password);
      if (result?.status === "authenticated") {
        await finishLogin();
        toast.success("Signed in with Google.");
        onSuccess?.();
      }
    } catch (err) {
      const message = apiErrorMessage(err, "Could not connect your Google account.");
      const code = err?.response?.data?.detail?.code;
      if (code === "ticket_invalid" || code === "ticket_used") onExpired?.(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      {error && <AuthAlert>{error}</AuthAlert>}
      <p className="ac-text">
        An SFMS account already exists for <b>{emailHint}</b>. Enter its password once to connect your Google account.
      </p>
      <Field label="SFMS password" icon="lock" type="password" required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button type="submit" className="w-full" loading={busy}>Connect Google and log in</Button>
    </form>
  );
}
