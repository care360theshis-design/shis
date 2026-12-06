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

/** Applies the saved look once, on every page, even before a menu is opened. */
export function PrefsApply() {
  useEffect(() => {
    const dark = localStorage.getItem("shis-theme") === "dark";
    document.documentElement.classList.toggle("lg-site-dark", dark);
    document.documentElement.lang = localStorage.getItem("shis-lang") === "hi" ? "hi" : "en";
  }, []);
  return null;
}

/** The Customise menu. It sits inside a side list or header, never floating over the page. */
export function PrefsMenu({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<ShisTheme>("light");
  const [lang, setLang] = useState<ShisLang>("en");

  useEffect(() => {
    setTheme(localStorage.getItem("shis-theme") === "dark" ? "dark" : "light");
    setLang(localStorage.getItem("shis-lang") === "hi" ? "hi" : "en");
    const onPrefs = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: ShisTheme; lang?: ShisLang }>).detail;
      if (detail?.theme === "dark" || detail?.theme === "light") setTheme(detail.theme);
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
      </div>
    </details>
  );
}
