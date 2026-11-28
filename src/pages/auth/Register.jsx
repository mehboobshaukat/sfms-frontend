import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../api/auth";
import { apiErrorMessage } from "../../api/client";
import Button from "../../components/ui/Button";
import { Ic } from "../public/sfmsUi";
import Seo from "../../components/Seo";
import LocationFields from "../../components/location/LocationFields";
import GoogleAuth, { GOOGLE_ENABLED, GoogleLinkForm } from "../../components/auth/GoogleAuth";
import AuthShell, {
  AuthAlert, Field, MethodPicker, BackButton, GoogleProfile, forgetGoogleChoice,
} from "../../components/auth/AuthShell";

const USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{2,49}$/;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PROFILE_IMAGE_MB = 1;
const MAX_PROFILE_IMAGE_BYTES = MAX_PROFILE_IMAGE_MB * 1024 * 1024;

const STRENGTH = ["", "Too weak", "Fair", "Good", "Strong"];
function strengthOf(p) {
  if (!p) return 0;
  let n = 0;
  if (p.length >= 8) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) n++;
  return Math.max(n, 1);
}

// view: "choose" | "email" (full form) | "google" (details only, Google already verified the email)
const COPY = {
  choose: ["Create your account", "Choose how you'd like to get started."],
  email: ["Sign up with email", "Start tracking your finances in a couple of minutes."],
  google: ["Almost there", "Add a few details to finish creating your SFMS account."],
  link: ["Connect your Google account", "An SFMS account already uses this email."],
};

function validate(form, isGoogle) {
  if (!form.first_name.trim() || !form.last_name.trim()) return "First name and last name are required.";
  if (!USERNAME_RE.test(form.username)) {
    return "Username must start with a letter and contain only letters, numbers, and underscores (3-50 characters). No spaces are allowed.";
  }
  if (!form.country || !form.state.trim()) return "Please select your country and enter a state / province.";
  if (isGoogle) return "";
  if (form.password !== form.confirm) return "Passwords do not match.";
  if (form.password.length < 8) return "Password must be at least 8 characters.";
  return "";
}

export default function Register() {
  const { register, finishLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const incoming = location.state?.google || null; // set by Login when the user agrees to register

  const [googleProfile, setGoogleProfile] = useState(incoming);
  const [linkInfo, setLinkInfo] = useState(null);
  const [view, setView] = useState(incoming ? "google" : "choose");
  const [form, setForm] = useState({
    first_name: incoming?.first_name || "",
    last_name: incoming?.last_name || "",
    username: "",
    email: "",
    phone_number: "",
    country: "",
    state: "",
    city: "",
    postal_code: "",
    password: "",
    confirm: "",
  });
  const [profileImage, setProfileImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isGoogle = view === "google";
  const previewUrl = useMemo(() => (profileImage ? URL.createObjectURL(profileImage) : ""), [profileImage]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const level = strengthOf(form.password);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const go = (next) => { setError(""); setView(next); };

  // GoogleAuth: no SFMS account for this Google account -> continue here with details only.
  const handleNewGoogleUser = (profile) => {
    setGoogleProfile(profile);
    setForm((f) => ({ ...f, first_name: f.first_name || profile.first_name, last_name: f.last_name || profile.last_name }));
    go("google");
  };

  // GoogleAuth: an SFMS account already uses this email -> confirm with its password.
  const handleLinkRequired = (info) => { setLinkInfo(info); go("link"); };

  const backToChoose = (message) => {
    forgetGoogleChoice();
    setGoogleProfile(null);
    go("choose");
    if (typeof message === "string" && message) setError(message);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0] || null;
    setError("");
    if (!file) { setProfileImage(null); return; }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      e.target.value = "";
      setProfileImage(null);
      setError("Profile image must be JPEG, PNG, or WebP.");
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      e.target.value = "";
      setProfileImage(null);
      setError(`Profile image must be ${MAX_PROFILE_IMAGE_MB} MB or smaller.`);
      return;
    }
    setProfileImage(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const problem = validate(form, isGoogle);
    if (problem) { setError(problem); return; }

    const details = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      username: form.username,
      phone_number: form.phone_number.trim() || null,
      country: form.country,
      state: form.state.trim(),
      city: form.city.trim() || null,
      postal_code: form.postal_code.trim() || null,
    };

    setLoading(true);
    try {
      if (isGoogle) {
        const result = await authApi.googleComplete({ ticket: googleProfile.ticket, ...details });
        if (result?.status !== "authenticated") throw new Error("Unexpected response");
        await finishLogin();
        toast.success("Account created. Welcome to SFMS!");
        navigate("/dashboard", { replace: true });
        return;
      }

      const payload = { ...details, email: form.email.trim(), password: form.password };
      let requestBody = payload;
      if (profileImage) {
        const multipart = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          if (value !== null && value !== undefined) multipart.append(key, value);
        });
        multipart.append("profile_image", profileImage);
        requestBody = multipart;
      }
      await register(requestBody);
      toast.success("Account created. Please verify your email before logging in.");
      navigate(`/verify-email?email=${encodeURIComponent(form.email.trim())}`, { replace: true });
    } catch (err) {
      const message = apiErrorMessage(err, "Registration failed. Please try again.");
      const code = err?.response?.data?.detail?.code;
      if (isGoogle && (code === "ticket_invalid" || code === "ticket_used")) backToChoose(message);
      else setError(message);
    } finally {
      setLoading(false);
    }
  };

  const [title, subtitle] = COPY[view];

  return (
    <>
      <Seo title="Create Your Account" description="Create a free SFMS account and start tracking income, expenses, loans, budgets, and savings goals in one place." path="/register" />
      <AuthShell
        side="register" icon="user" wide={view === "email"} title={title} subtitle={subtitle}
        footer={<>Already have an account? <Link to="/login">Log in</Link></>}
      >
        <div className="ac-view" key={view}>
          {view === "choose" ? (
            <>
              {error && <AuthAlert>{error}</AuthAlert>}
              <MethodPicker
                google={GOOGLE_ENABLED ? (
                  <GoogleAuth
                    label="continue_with"
                    onSuccess={() => navigate("/dashboard", { replace: true })}
                    onProfileRequired={handleNewGoogleUser}
                    onLinkRequired={handleLinkRequired}
                    onError={setError}
                  />
                ) : null}
                onEmail={() => go("email")}
              />
            </>
          ) : view === "link" && linkInfo ? (
            <>
              <BackButton onClick={() => backToChoose()}>Other sign-up options</BackButton>
              <GoogleLinkForm ticket={linkInfo.ticket} emailHint={linkInfo.emailHint} onSuccess={() => navigate("/dashboard", { replace: true })} onExpired={backToChoose} />
            </>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <BackButton onClick={isGoogle ? () => backToChoose() : () => go("choose")}>Other sign-up options</BackButton>
              {isGoogle && googleProfile && <GoogleProfile profile={googleProfile} />}
              {error && <AuthAlert>{error}</AuthAlert>}

              <div className="au-sec"><i>1</i>About you</div>
              <div className="au-grid">
                <Field label="First name" icon="user" required maxLength={80} autoComplete="given-name" value={form.first_name} onChange={set("first_name")} />
                <Field label="Last name" icon="user" required maxLength={80} autoComplete="family-name" value={form.last_name} onChange={set("last_name")} />
                <div style={isGoogle ? { gridColumn: "1 / -1" } : undefined}>
                  <Field label="Username" icon="at" required minLength={3} maxLength={50} autoComplete="username" hint="3-50 characters. Start with a letter; use only letters, numbers, and underscores." value={form.username} onChange={set("username")} />
                </div>
                {!isGoogle && (
                  <Field label="Email" icon="mail" type="email" required autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} />
                )}
              </div>
              <Field label="Phone number" icon="phone" type="tel" maxLength={30} autoComplete="tel" hint="Optional. You can add or update it later." value={form.phone_number} onChange={set("phone_number")} />

              <div className="au-sec"><i>2</i>Where you are</div>
              <LocationFields
                required
                idPrefix="register-location"
                country={form.country}
                state={form.state}
                city={form.city}
                postalCode={form.postal_code}
                onChange={(updates) => setForm((previous) => ({ ...previous, ...updates }))}
              />
              <p className="au-hint" style={{ margin: "4px 0 18px" }}>Your country sets the currency you will see.</p>

              {!isGoogle && (
                <>
                  <div className="au-sec"><i>3</i>Profile photo <span style={{ fontWeight: 600, textTransform: "none", letterSpacing: 0, color: "#62728f" }}>(optional)</span><em className="ac-soon">Coming soon</em></div>
                  <label className="au-file ac-disabled" aria-disabled="true">
                    <input disabled type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                    <span className="au-thumb">{previewUrl ? <img src={previewUrl} alt="Selected profile" /> : <Ic n="image" s={22} />}</span>
                    <span><b>{profileImage ? profileImage.name : "Choose a photo"}</b><small>JPEG, PNG, or WebP up to {MAX_PROFILE_IMAGE_MB} MB.</small></span>
                  </label>
                  <div style={{ height: 16 }} />

                  <div className="au-sec"><i>4</i>Secure your account</div>
                  <div className="au-grid">
                    <div>
                      <Field label="Password" icon="lock" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set("password")} />
                      {form.password && (
                        <div style={{ margin: "-8px 0 16px" }}>
                          <div className={"au-meter l" + level} aria-hidden="true"><i /><i /><i /><i /></div>
                          <span className="au-meter-t">Strength: {STRENGTH[level]}. Use at least 8 characters.</span>
                        </div>
                      )}
                    </div>
                    <Field label="Confirm password" icon="lock" type="password" required autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full" loading={loading}>Create account</Button>
            </form>
          )}
        </div>
      </AuthShell>
    </>
  );
}
