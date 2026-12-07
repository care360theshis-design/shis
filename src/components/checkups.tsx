import { useState } from "react";
import type { Checkup, CheckupInput, Deworming } from "@/lib/shis/desk";

type Lang = "en" | "hi";
type File = { fileName: string; fileType: string; fileData: string };

export const CHECKUP_KINDS = ["Annual health check-up", "Eye check-up", "Dental check-up", "Hearing check-up", "Doctor's report", "Lab report", "Other report"];

const T = {
  en: {
    title: "Check-ups and reports",
    lead: "Seen by you and by the school medical room. Add a doctor's or lab report so the school knows too.",
    leadStaff: "Seen by the medical room and by the child's parents.",
    none: "No check-ups or reports yet.",
    school: "Added by the school",
    parent: "Added by a parent",
    open: "Open report",
    close: "Close",
    download: "Download",
    remove: "Remove",
    add: "Add a check-up or report",
    kind: "Type",
    date: "Date",
    summary: "What was found",
    summaryHint: "For example: vision 6/6 both eyes, no cavities, hearing normal.",
    file: "Report file (PDF or photo, optional)",
    save: "Save",
    saving: "Saving…",
    saved: "Saved. The medical room and the parents can see it.",
    tooBig: "The file is too large. Keep a PDF under 450 KB, or take a photo of the page.",
    badType: "Attach a PDF or a photo.",
    deworm: "Deworming",
    last: "Last tablet",
    never: "Not recorded yet",
    covered: "Done for this round",
    due: "Due this round",
    next: "Next National Deworming Day",
    record: "Record a tablet",
    classAll: "Whole class on this date",
    classKey: "Class (for example 8B)",
    classSaved: (n: number) => `Recorded for ${n} student${n === 1 ? "" : "s"}.`,
    kinds: {} as Record<string, string>,
  },
  hi: {
    title: "जाँच और रिपोर्ट",
    lead: "आप और स्कूल मेडिकल रूम दोनों देखते हैं। डॉक्टर या लैब की रिपोर्ट जोड़ें ताकि स्कूल को भी पता रहे।",
    leadStaff: "मेडिकल रूम और बच्चे के अभिभावक दोनों देखते हैं।",
    none: "अभी कोई जाँच या रिपोर्ट नहीं।",
    school: "स्कूल ने जोड़ा",
    parent: "अभिभावक ने जोड़ा",
    open: "रिपोर्ट खोलें",
    close: "बंद करें",
    download: "डाउनलोड",
    remove: "हटाएँ",
    add: "जाँच या रिपोर्ट जोड़ें",
    kind: "प्रकार",
    date: "तारीख",
    summary: "क्या पाया गया",
    summaryHint: "जैसे: दोनों आँखें 6/6, दाँतों में कैविटी नहीं, सुनना सामान्य।",
    file: "रिपोर्ट फ़ाइल (PDF या फ़ोटो, वैकल्पिक)",
    save: "सहेजें",
    saving: "सहेजा जा रहा है…",
    saved: "सहेजा गया। मेडिकल रूम और अभिभावक इसे देख सकते हैं।",
    tooBig: "फ़ाइल बहुत बड़ी है। PDF 450 KB से छोटी रखें, या पेज की फ़ोटो लें।",
    badType: "PDF या फ़ोटो जोड़ें।",
    deworm: "कृमि मुक्ति (डीवर्मिंग)",
    last: "आख़िरी गोली",
    never: "अभी दर्ज नहीं",
    covered: "इस दौर में हो गई",
    due: "इस दौर में बाकी",
    next: "अगला राष्ट्रीय कृमि मुक्ति दिवस",
    record: "गोली दर्ज करें",
    classAll: "इस तारीख़ पर पूरी कक्षा",
    classKey: "कक्षा (जैसे 8B)",
    classSaved: (n: number) => `${n} विद्यार्थियों के लिए दर्ज।`,
    kinds: {
      "Annual health check-up": "वार्षिक स्वास्थ्य जाँच",
      "Eye check-up": "आँखों की जाँच",
      "Dental check-up": "दाँतों की जाँच",
      "Hearing check-up": "सुनने की जाँच",
      "Doctor's report": "डॉक्टर की रिपोर्ट",
      "Lab report": "लैब रिपोर्ट",
      "Other report": "अन्य रिपोर्ट",
    } as Record<string, string>,
  },
};

const fmt = (value: string | null, lang: Lang) =>
  value ? new Date(value).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const today = () => new Date().toISOString().slice(0, 10);

/** Reads a chosen file as a data URL. Photos are shrunk to keep the upload small. */
async function readFile(file: globalThis.File): Promise<{ fileName: string; fileData: string } | "big" | "type"> {
  if (file.type === "application/pdf") {
    if (file.size > 450 * 1024) return "big";
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { fileName: file.name, fileData: data };
  }
  if (!/^image\//.test(file.type)) return "type";
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    for (const [side, quality] of [[1600, 0.78], [1280, 0.7], [1000, 0.62]] as const) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length < 600000) return { fileName: file.name.replace(/\.\w+$/, "") + ".jpg", fileData: data };
    }
    return "big";
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CheckupsPanel({
  mode,
  lang,
  items,
  deworming,
  onAdd,
  onOpen,
  onRemove,
  onDeworm,
  onRemoveDeworm,
  onDewormClass,
}: {
  mode: "staff" | "parent";
  lang: Lang;
  items: Checkup[];
  deworming?: Deworming | null;
  onAdd: (input: CheckupInput) => Promise<unknown>;
  onOpen: (id: string) => Promise<File>;
  onRemove?: (id: string) => Promise<unknown>;
  onDeworm?: (givenOn: string) => Promise<unknown>;
  onRemoveDeworm?: (id: string) => Promise<unknown>;
  onDewormClass?: (classKey: string, givenOn: string) => Promise<{ added: number }>;
}) {
  const t = T[lang];
  const [kind, setKind] = useState(CHECKUP_KINDS[0]);
  const [checkedOn, setCheckedOn] = useState(today());
  const [summary, setSummary] = useState("");
  const [file, setFile] = useState<{ fileName: string; fileData: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<File | null>(null);
  const [dewormOn, setDewormOn] = useState(today());
  const [classKey, setClassKey] = useState("");
  const kindLabel = (value: string) => t.kinds[value] || value;
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : "Not saved.");
  const done = (message: string) => {
    setError("");
    setNote(message);
  };

  return (
    <div className="checkups">
      <section className="dm-card care-box">
        <h3 className="care-title">{t.title}</h3>
        <p className="text-sm opacity-80">{mode === "parent" ? t.lead : t.leadStaff}</p>
        {items.length === 0 ? <p className="empty-state">{t.none}</p> : null}
        <ul className="checkup-list">
          {items.map((item) => (
            <li key={item.id} className={`checkup-item is-${item.addedBy}`}>
              <div className="min-w-0">
                <p className="font-semibold">
                  {kindLabel(item.kind)} · {fmt(item.checkedOn, lang)}
                </p>
                {item.summary ? <p className="text-sm whitespace-pre-line">{item.summary}</p> : null}
                <p className="text-xs opacity-70">{item.addedBy === "parent" ? t.parent : t.school}{item.addedName && item.addedBy === "staff" ? ` · ${item.addedName}` : ""}</p>
              </div>
              <div className="checkup-actions">
                {item.hasFile ? (
                  <button type="button" className="care-link" onClick={() => void onOpen(item.id).then(setViewing).catch(fail)}>
                    📄 {t.open}
                  </button>
                ) : null}
                {onRemove && (mode === "staff" || item.addedBy === "parent") ? (
                  <button type="button" className="text-xs underline" onClick={() => void onRemove(item.id).then(() => done("✓")).catch(fail)}>
                    {t.remove}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <form
          className="care-form checkup-form"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setNote("");
            setError("");
            void onAdd({ kind, checkedOn, summary, ...(file ?? {}) })
              .then(() => {
                setSummary("");
                setFile(null);
                (event.target as HTMLFormElement).reset();
                done(t.saved);
              })
              .catch(fail)
              .finally(() => setBusy(false));
          }}
        >
          <p className="text-sm font-semibold">{t.add}</p>
          <label className="checkup-wide">
            {t.kind}
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              {CHECKUP_KINDS.map((value) => (
                <option key={value} value={value}>{kindLabel(value)}</option>
              ))}
            </select>
          </label>
          <label>
            {t.date}
            <input type="date" value={checkedOn} max={today()} onChange={(event) => setCheckedOn(event.target.value)} required />
          </label>
          <label className="checkup-wide">
            {t.summary}
            <textarea rows={2} value={summary} onChange={(event) => setSummary(event.target.value)} placeholder={t.summaryHint} />
          </label>
          <label className="checkup-wide">
            {t.file}
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                setError("");
                if (!chosen) {
                  setFile(null);
                  return;
                }
                void readFile(chosen).then((result) => {
                  if (result === "big") {
                    setError(t.tooBig);
                    event.target.value = "";
                  } else if (result === "type") {
                    setError(t.badType);
                    event.target.value = "";
                  } else setFile(result);
                });
              }}
            />
          </label>
          <button type="submit" disabled={busy}>{busy ? t.saving : t.save}</button>
        </form>
        {note ? <p role="status" className="care-note">{note}</p> : null}
        {error ? <p role="alert" className="care-error">{error}</p> : null}
      </section>

      {deworming ? (
        <section className="dm-card care-box">
          <h3 className="care-title">💊 {t.deworm}</h3>
          <p className={`deworm-state ${deworming.coveredThisRound ? "is-done" : "is-due"}`}>
            {deworming.coveredThisRound ? `✓ ${t.covered}` : t.due}
          </p>
          <p className="text-sm">
            <strong>{t.last}:</strong> {deworming.last ? fmt(deworming.last, lang) : t.never}
          </p>
          <p className="text-sm">
            <strong>{t.next}:</strong> {fmt(deworming.nextRound, lang)}
          </p>
          {deworming.rows.length ? (
            <ul className="vaccine-list">
              {deworming.rows.map((row) => (
                <li key={row.id}>
                  <span>{fmt(row.givenOn, lang)}</span>
                  <span className="vaccine-chip">{row.medicine}</span>
                  {onRemoveDeworm ? (
                    <button type="button" className="text-xs underline" onClick={() => void onRemoveDeworm(row.id).then(() => done("✓")).catch(fail)}>
                      {t.remove}
                    </button>
                  ) : <span />}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs opacity-75">{deworming.note}</p>
          {onDeworm ? (
            <form
              className="care-form"
              onSubmit={(event) => {
                event.preventDefault();
                void onDeworm(dewormOn).then(() => done("✓")).catch(fail);
              }}
            >
              <p className="text-sm font-semibold">{t.record}</p>
              <label>
                {t.date}
                <input type="date" value={dewormOn} max={today()} onChange={(event) => setDewormOn(event.target.value)} required />
              </label>
              <button type="submit">{t.save}</button>
            </form>
          ) : null}
          {onDewormClass ? (
            <form
              className="care-form"
              onSubmit={(event) => {
                event.preventDefault();
                void onDewormClass(classKey, dewormOn).then((result) => done(t.classSaved(result.added))).catch(fail);
              }}
            >
              <p className="text-sm font-semibold">{t.classAll}</p>
              <label>
                {t.classKey}
                <input value={classKey} onChange={(event) => setClassKey(event.target.value.toUpperCase().slice(0, 3))} required />
              </label>
              <button type="submit">{t.save}</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {viewing ? (
        <div className="report-viewer" role="dialog" aria-modal="true" aria-label={viewing.fileName}>
          <div className="report-viewer-card">
            <div className="report-viewer-bar">
              <span className="min-w-0 truncate font-semibold">{viewing.fileName}</span>
              <a href={viewing.fileData} download={viewing.fileName} className="care-link">{t.download}</a>
              <button type="button" className="care-link" onClick={() => setViewing(null)}>{t.close}</button>
            </div>
            {viewing.fileType === "application/pdf" ? (
              <iframe title={viewing.fileName} src={viewing.fileData} className="report-frame" />
            ) : (
              <img src={viewing.fileData} alt={viewing.fileName} className="report-image" />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
