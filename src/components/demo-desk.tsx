import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { openDemo, STAFF_TOKEN_KEY } from "@/lib/shis/desk";

export const DEMO_KEY = "shis-staff-demo";

/** Opens the staff desk read-only, for teachers reviewing SHIS. Names are hidden and nothing is saved. */
export function DemoDeskButton({ className = "", label }: { className?: string; label?: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hindi = typeof document !== "undefined" && document.documentElement.lang === "hi";

  async function open() {
    setBusy(true);
    setError("");
    try {
      const result = (await openDemo()) as { ok?: boolean; token?: string };
      if (!result.token) throw new Error("no token");
      sessionStorage.setItem(STAFF_TOKEN_KEY, result.token);
      sessionStorage.setItem("shis-staff", "open");
      sessionStorage.setItem("shis-staff-name", "Demo");
      sessionStorage.setItem(DEMO_KEY, "1");
      sessionStorage.removeItem("shis-parent-id");
      sessionStorage.removeItem("shis-parent-code");
      window.dispatchEvent(new Event("shis-session"));
      void navigate({ to: "/console" });
    } catch {
      setError(hindi ? "डेमो अभी नहीं खुला। फिर कोशिश करें।" : "The demo did not open. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => void open()} disabled={busy} className={className}>
        {busy ? (hindi ? "खुल रहा है…" : "Opening…") : label || (hindi ? "स्टाफ डेस्क का डेमो देखें" : "Try the staff desk demo")}
      </button>
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{error}</p> : null}
    </>
  );
}

/** Shown across the top of the console while the demo is open. */
export function DemoBanner() {
  const demo = typeof sessionStorage !== "undefined" && sessionStorage.getItem(DEMO_KEY) === "1";
  if (!demo) return null;
  const hindi = typeof document !== "undefined" && document.documentElement.lang === "hi";
  return (
    <p role="status" className="demo-banner">
      {hindi
        ? "डेमो डेस्क · नाम, फ़ोन और फ़ोटो छिपे हैं, और कुछ भी सहेजा नहीं जाता। बाहर निकलने के लिए Sign out चुनें।"
        : "Demo desk · Names, phones and photos are hidden, and nothing is saved. Choose Sign out to leave."}
    </p>
  );
}
