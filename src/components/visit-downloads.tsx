import { useState } from "react";
import { downloadVisits, visitsIn, type ExportChild, type ExportPeriod, type ExportVisit } from "@/lib/shis/visit-export";

const WORDS = {
  en: {
    title: "Download visits",
    hint: "Your child's medical room visits, as an Excel sheet or a PDF.",
    periods: { day: "Today", week: "Last 7 days", month: "Last 30 days" },
    count: (n: number) => (n === 1 ? "1 visit" : `${n} visits`),
    excel: "Excel",
    pdf: "PDF",
    group: "Which visits",
  },
  hi: {
    title: "विज़िट डाउनलोड करें",
    hint: "आपके बच्चे की मेडिकल रूम विज़िट, Excel शीट या PDF में। फ़ाइल अंग्रेज़ी में बनती है।",
    periods: { day: "आज", week: "पिछले 7 दिन", month: "पिछले 30 दिन" },
    count: (n: number) => `${n} विज़िट`,
    excel: "Excel",
    pdf: "PDF",
    group: "कौन-सी विज़िट",
  },
} as const;

export function VisitDownloads({ lang, child, visits }: { lang: "en" | "hi"; child: ExportChild; visits: ExportVisit[] }) {
  const [period, setPeriod] = useState<ExportPeriod>("week");
  const t = WORDS[lang];
  const count = visitsIn(visits, period).length;
  return (
    <section className="visit-downloads dm-card" aria-label={t.title}>
      <div className="visit-downloads-text">
        <h3>{t.title}</h3>
        <p>{t.hint}</p>
      </div>
      <div className="visit-downloads-controls">
        <div className="visit-downloads-periods" role="radiogroup" aria-label={t.group}>
          {(["day", "week", "month"] as const).map((key) => (
            <button key={key} type="button" role="radio" aria-checked={period === key} className={period === key ? "is-on" : undefined} onClick={() => setPeriod(key)}>
              {t.periods[key]}
            </button>
          ))}
        </div>
        <span className="visit-downloads-count" aria-live="polite">{t.count(count)}</span>
        <div className="visit-downloads-buttons">
          <button type="button" className="cb-secondary cb-pop" onClick={() => downloadVisits("xlsx", child, visits, period)}>
            ⬇ {t.excel}
          </button>
          <button type="button" className="cb-secondary cb-pop" onClick={() => downloadVisits("pdf", child, visits, period)}>
            ⬇ {t.pdf}
          </button>
        </div>
      </div>
    </section>
  );
}
