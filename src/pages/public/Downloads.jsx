import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import Seo from "../../components/Seo";
import logo from "../assets/SFMS_logo_transparent.png";
import { Ic } from "./sfmsUi";
import "./common.css";
import "./Downloads.css";

/* ---------- Download settings: change only these if the release location or file name changes ---------- */
const REPO = "mehboobshaukat/sfms-frontend";
const APK_FILE = "sfms.apk"; // keep this file name the same in every GitHub release
const APK_URL = `https://github.com/${REPO}/releases/latest/download/${APK_FILE}`;
const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
// Fallbacks, shown only if GitHub cannot be reached. Leave "" to hide them in that case.
const FALLBACK = { version: "", size: "", date: "" };

const STEPS = [
  ["Tap Download APK", "The file sfms.apk is saved on your phone. If Chrome says “This type of file can harm your device”, tap OK or Download anyway. Android shows this for every app that is not from the Play Store."],
  ["Open the file", "When the download finishes, tap the notification. You can also open Files, then Downloads, and tap sfms.apk."],
  ["Allow the install", "If Android says your phone is not allowed to install apps from this source, tap Settings, switch on Allow from this source, press Back and tap Install. If Play Protect blocks the app, tap More details, then Install anyway."],
  ["Open SFMS and sign in", "Use the same account you use on the website. Your records are already there."],
];

const FAQS = [
  ["Is it safe?", "Download the app only from this page. The warning Android shows is the same for every app outside the Play Store and is not about SFMS in particular."],
  ["Can I install it on an iPhone?", "No, this file is for Android only. On an iPhone you can use the full SFMS website in Safari."],
  ["How do I update the app?", "Come back to this page, download the file again and install it over the old app. You do not need to uninstall first."],
  ["The download does not start", "Check your internet connection and tap the button again. You can also open the releases page below and tap sfms.apk there."],
];

const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fmtDate = (d) => { const t = new Date(d); return isNaN(t) ? "" : t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };

/* Reads the newest GitHub release once per visit, so version and size are always those of the file the button downloads. */
function useRelease() {
  const [info, setInfo] = useState(FALLBACK);
  useEffect(() => {
    let off = false;
    try { const c = JSON.parse(sessionStorage.getItem("sfms-release") || "null"); if (c) setInfo(c); } catch { /* ignore */ }
    fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        const apk = (j.assets || []).find((a) => a.name === APK_FILE);
        const next = { version: String(j.tag_name || "").replace(/^v/i, ""), size: apk ? fmtSize(apk.size) : "", date: fmtDate(j.published_at) };
        if (off || (!next.version && !next.size)) return;
        setInfo(next);
        try { sessionStorage.setItem("sfms-release", JSON.stringify(next)); } catch { /* ignore */ }
      })
      .catch(() => {});
    return () => { off = true; };
  }, []);
  return info;
}

/* "android" | "ios" | "desktop". Starts as android so no notice flashes for the main audience. */
function useDevice() {
  const [device, setDevice] = useState("android");
  useEffect(() => {
    const ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) setDevice("ios");
    else if (/Android/i.test(ua)) setDevice("android");
    else setDevice("desktop");
  }, []);
  return device;
}

const DlIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14" /></svg>
);

export default function Downloads() {
  const device = useDevice();
  const { version, size, date } = useRelease();
  const facts = [["Version", version], ["Size", size], ["Updated", date], ["Works on", "Android"]].filter(([, v]) => v);

  return (
    <div className="sfms-home pg-downloads">
      <Seo
        title="Download the SFMS Android app"
        description="Download the SFMS Android app to manage your accounts, transactions, loans, budgets and savings goals from your phone."
        path="/downloads"
        jsonLd={{ "@context": "https://schema.org", "@type": "MobileApplication", name: "SFMS", operatingSystem: "ANDROID", applicationCategory: "FinanceApplication", downloadUrl: APK_URL }}
      />

      <section className="hero sm"><div className="wrap hcenter">
        <span className="tag">SFMS for Android</span>
        <h1>Get the <span className="grad">SFMS app.</span></h1>
        <p className="lead">Use your SFMS account on your phone. Add transactions, check balances and follow your budgets and goals.</p>

        <div className="dl-box">
          <div className="dl-head">
            <img src={logo} alt="" />
            <div><b>SFMS</b><small>Self Finance Management System</small></div>
          </div>
          <dl className="dl-facts">
            {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <a className="btn pri lg dl-btn" href={APK_URL} download={APK_FILE} rel="noopener noreferrer"
            onClick={() => toast.success("Download started. Check your Downloads folder.")}>
            <DlIcon /> Download APK{size ? ` (${size})` : ""}
          </a>
          {device === "ios" && <p className="dl-note warn" role="note"><Ic n="alert" s={18} /><span>This file is for Android phones. On an iPhone, please use the SFMS website in Safari.</span></p>}
          {device === "desktop" && <p className="dl-note" role="note"><Ic n="phone" s={18} /><span>Open this page on your Android phone to install the app.</span></p>}
        </div>

        <div className="dl-play" role="note">
          <Ic n="alert" s={22} />
          <div>
            <b>Not on Google Play yet</b>
            <p>SFMS is not registered on the Google Play Store yet. Because of this, your phone may show a warning and offer an <strong>Install anyway</strong> option. Please allow it by tapping <strong>Install anyway</strong> (look under More details if you do not see it). Install the app only from this page.</p>
          </div>
        </div>
      </div></section>

      <section className="sec"><div className="wrap dl-narrow">
        <div className="sh c"><h2>How to install</h2><p>It takes about a minute. Your phone will ask for a couple of confirmations.</p></div>
        <ol className="dl-steps">
          {STEPS.map(([t, d], i) => (
            <li key={t}><span className="n">{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></li>
          ))}
        </ol>
      </div></section>

      <section className="sec dl-help"><div className="wrap dl-narrow">
        <div className="sh c"><h2>Common questions</h2></div>
        <div className="dl-faq">
          {FAQS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <p className="dl-alt">Prefer GitHub? <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">Open the releases page</a> · <Link to="/contact">Need help? Contact us</Link></p>
      </div></section>
    </div>
  );
}
