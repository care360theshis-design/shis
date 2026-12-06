import { useRouterState } from "@tanstack/react-router";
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

export function PrefsCorner() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ShisTheme>("light");
  const [lang, setLang] = useState<ShisLang>("en");
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const update = () => {
      const parentOpen = Boolean(sessionStorage.getItem("shis-parent-id"));
      const wide = window.matchMedia("(min-width: 640px)").matches;
      setCovered(wide && (path.startsWith("/console") || (path.startsWith("/login") && parentOpen)));
    };
    update();
    const timer = window.setInterval(update, 400);
    return () => window.clearInterval(timer);
  }, [path]);

  useEffect(() => {
    const savedTheme: ShisTheme = localStorage.getItem("shis-theme") === "dark" ? "dark" : "light";
    const savedLang: ShisLang = localStorage.getItem("shis-lang") === "hi" ? "hi" : "en";
    setTheme(savedTheme);
    setLang(savedLang);
    document.documentElement.classList.toggle("lg-site-dark", savedTheme === "dark");
    const onPrefs = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: ShisTheme; lang?: ShisLang }>).detail;
      if (detail?.theme === "dark" || detail?.theme === "light") setTheme(detail.theme);
      if (detail?.lang === "hi" || detail?.lang === "en") setLang(detail.lang);
    };
    window.addEventListener("shis-prefs", onPrefs);
    return () => window.removeEventListener("shis-prefs", onPrefs);
  }, []);

  const hi = lang === "hi";
  if (covered) return null;

  return (
    <div className={`prefs-corner fixed bottom-3 left-3 z-[70] ${open ? "w-44" : "w-auto"}`}>
      {open ? (
        <div className="mb-2 grid gap-2">
          <label className="grid gap-1 text-xs font-semibold">
            {hi ? "रूप" : "Appearance"}
            <select
              value={theme}
              onChange={(event) => {
                const next = event.target.value === "dark" ? "dark" : "light";
                setTheme(next);
                applyPrefs(next, lang);
              }}
              className="rounded-lg border border-[#1e4d3a]/30 bg-white px-2 py-1.5 text-sm text-[#12211c]"
            >
              <option value="light">{hi ? "हल्का" : "Light"}</option>
              <option value="dark">{hi ? "गहरा" : "Dark"}</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            {hi ? "भाषा" : "Language"}
            <select
              value={lang}
              onChange={(event) => {
                const next = event.target.value === "hi" ? "hi" : "en";
                setLang(next);
                applyPrefs(theme, next);
              }}
              className="rounded-lg border border-[#1e4d3a]/30 bg-white px-2 py-1.5 text-sm text-[#12211c]"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={hi ? "सेटिंग" : "Customise"}
        className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
        </svg>
        <svg viewBox="0 0 24 24" className={`size-4 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </div>
  );
}
