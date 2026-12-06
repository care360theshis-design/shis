import { useEffect, useState } from "react";

export type ShisTheme = "light" | "dark";
export type ShisLang = "en" | "hi";

export function applyPrefs(theme: ShisTheme, lang: ShisLang) {
  localStorage.setItem("shis-theme", theme);
  localStorage.setItem("shis-lang", lang);
  document.documentElement.classList.toggle("lg-site-dark", theme === "dark");
  document.documentElement.lang = lang === "hi" ? "hi" : "en";
  window.dispatchEvent(new CustomEvent("shis-prefs", { detail: { theme, lang } }));
}

export function applyCursor(plain: boolean) {
  localStorage.setItem("shis-pointer", plain ? "plain" : "glass");
  document.documentElement.classList.toggle("plain-cursor", plain);
  window.dispatchEvent(new CustomEvent("shis-prefs", { detail: { cursor: plain ? "plain" : "glass" } }));
}

/** Applies the saved look once, on every page, even before a menu is opened. */
export function PrefsApply() {
  useEffect(() => {
    const dark = localStorage.getItem("shis-theme") === "dark";
    document.documentElement.classList.toggle("lg-site-dark", dark);
    document.documentElement.lang = localStorage.getItem("shis-lang") === "hi" ? "hi" : "en";
    document.documentElement.classList.toggle("plain-cursor", localStorage.getItem("shis-pointer") === "plain");
  }, []);
  return null;
}

/** The Customise menu. It sits inside a side list or header, never floating over the page. */
export function PrefsMenu({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<ShisTheme>("light");
  const [lang, setLang] = useState<ShisLang>("en");
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    setPlain(localStorage.getItem("shis-pointer") === "plain");
    setTheme(localStorage.getItem("shis-theme") === "dark" ? "dark" : "light");
    setLang(localStorage.getItem("shis-lang") === "hi" ? "hi" : "en");
    const onPrefs = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: ShisTheme; lang?: ShisLang }>).detail;
      if (detail?.theme === "dark" || detail?.theme === "light") setTheme(detail.theme);
      const c = (detail as { cursor?: string } | undefined)?.cursor;
      if (c === "plain" || c === "glass") setPlain(c === "plain");
      if (detail?.lang === "hi" || detail?.lang === "en") setLang(detail.lang);
    };
    window.addEventListener("shis-prefs", onPrefs);
    return () => window.removeEventListener("shis-prefs", onPrefs);
  }, []);

  const hi = lang === "hi";
  return (
    <details className={`prefs-menu ${className}`}>
      <summary aria-label={hi ? "सेटिंग" : "Customise"}>
        <svg viewBox="0 0 24 24" className="nav-ico" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
        </svg>
        <span className="shis-rail-label">{hi ? "सेटिंग" : "Customise"}</span>
      </summary>
      <div className="prefs-panel">
        <label>
          {hi ? "रूप" : "Appearance"}
          <select
            value={theme}
            onChange={(event) => {
              const next = event.target.value === "dark" ? "dark" : "light";
              setTheme(next);
              applyPrefs(next, lang);
            }}
          >
            <option value="light">{hi ? "हल्का" : "Light"}</option>
            <option value="dark">{hi ? "गहरा" : "Dark"}</option>
          </select>
        </label>
        <label>
          {hi ? "भाषा" : "Language"}
          <select
            value={lang}
            onChange={(event) => {
              const next = event.target.value === "hi" ? "hi" : "en";
              setLang(next);
              applyPrefs(theme, next);
            }}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
        <label>
          {hi ? "माउस" : "Mouse pointer"}
          <select value={plain ? "plain" : "glass"} onChange={(event) => { const next = event.target.value === "plain"; setPlain(next); applyCursor(next); }}>
            <option value="glass">{hi ? "ग्लास (नया)" : "Glass (new)"}</option>
            <option value="plain">{hi ? "सामान्य (पुराना)" : "Classic (old)"}</option>
          </select>
        </label>
      </div>
    </details>
  );
}

/** Mouse pointer choice for the staff and parent sidebars. */
export function CursorChoice({ hindi = false }: { hindi?: boolean }) {
  const [plain, setPlain] = useState(false);
  useEffect(() => setPlain(localStorage.getItem("shis-pointer") === "plain"), []);
  const pick = (next: boolean) => { setPlain(next); applyCursor(next); };
  return (
    <div className="cursor-choice grid gap-1 text-xs">
      <p className="font-semibold">{hindi ? "माउस" : "Mouse pointer"}</p>
      <div className="grid grid-cols-2 gap-1">
        <button type="button" aria-pressed={!plain} onClick={() => pick(false)} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${!plain ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70 text-slate-600"}`}>{hindi ? "ग्लास" : "Glass"}</button>
        <button type="button" aria-pressed={plain} onClick={() => pick(true)} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${plain ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70 text-slate-600"}`}>{hindi ? "पुराना" : "Classic"}</button>
      </div>
    </div>
  );
}
