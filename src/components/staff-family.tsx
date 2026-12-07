import { useEffect, useState } from "react";
import { CounselDesk } from "@/components/counsel-booking";
import {
  addMessageToFile,
  cancelCamp,
  loadCamps,
  loadFamilyInbox,
  markMessageSeen,
  postCamp,
  type CampKind,
  type StaffCamp,
  type StaffMessage,
} from "@/lib/shis/desk";

type Lang = "en" | "hi";

const KIND_LABEL: Record<string, { en: string; hi: string }> = {
  fever: { en: "Fever", hi: "बुखार" },
  allergy: { en: "Allergy", hi: "एलर्जी" },
  injury: { en: "Injury", hi: "चोट" },
  treatment: { en: "Ongoing treatment", hi: "चल रहा इलाज" },
  other: { en: "Other concern", hi: "अन्य चिंता" },
  update: { en: "Health info update", hi: "स्वास्थ्य जानकारी अपडेट" },
};
const CAMP_KINDS: { id: CampKind; en: string; hi: string }[] = [
  { id: "eye", en: "Eye camp", hi: "आँख शिविर" },
  { id: "dental", en: "Dental camp", hi: "दाँत शिविर" },
  { id: "vaccination", en: "Vaccination drive", hi: "टीकाकरण अभियान" },
  { id: "checkup", en: "Check-up camp", hi: "जाँच शिविर" },
  { id: "counsellor", en: "Counsellor session", hi: "काउंसलर सत्र" },
  { id: "other", en: "Other", hi: "अन्य" },
];

const T = {
  en: {
    inbox: "Concerns and health updates from parents",
    inboxLead: "Parents send these from the Consent tab. Mark each one seen, and add new diagnoses or medicines to the file after checking.",
    none: "Nothing from parents in the last 14 days.",
    reply: "Reply to the parent (optional)",
    seen: "Mark seen",
    addFile: "Add to file",
    call: "Call",
    waiting: "Waiting",
    seenBy: "Seen by",
    added: "Added to file",
    allergyNow: "Allergy now on file",
    diagnosis: "New diagnosis",
    medicine: "New medicine",
    camps: "Health camps and consent",
    campsLead: "Parents of the classes you choose get a notice on their phone (if they turned alerts on) and answer yes or no in their portal.",
    title: "Camp name",
    titleHint: "Eye check-up by Dr. … ",
    kind: "Type",
    date: "Date",
    classes: "Classes (blank for the whole school)",
    classesHint: "8A, 8B or 9",
    details: "Details for parents",
    consent: "Ask parents for consent",
    post: "Post and notify parents",
    posted: (n: number) => `Posted. ${n} parent phone${n === 1 ? "" : "s"} notified.`,
    noCamps: "No camps yet.",
    yes: "Yes",
    no: "No",
    pending: "No answer",
    cancel: "Cancel camp",
    cancelled: "Cancelled",
    whole: "Whole school",
    info: "Information only",
    answers: "Answers",
  },
  hi: {
    inbox: "अभिभावकों की चिंताएँ और स्वास्थ्य अपडेट",
    inboxLead: "अभिभावक इन्हें सहमति टैब से भेजते हैं। हर एक को देखा हुआ चिह्नित करें, और जाँच के बाद नई बीमारी या दवा फ़ाइल में जोड़ें।",
    none: "पिछले 14 दिनों में अभिभावकों से कुछ नहीं।",
    reply: "अभिभावक को उत्तर (वैकल्पिक)",
    seen: "देखा हुआ",
    addFile: "फ़ाइल में जोड़ें",
    call: "कॉल",
    waiting: "प्रतीक्षा",
    seenBy: "देखा:",
    added: "फ़ाइल में जोड़ा",
    allergyNow: "अब फ़ाइल में एलर्जी",
    diagnosis: "नई बीमारी",
    medicine: "नई दवा",
    camps: "स्वास्थ्य शिविर और सहमति",
    campsLead: "चुनी गई कक्षाओं के अभिभावकों को फ़ोन पर सूचना मिलती है (अगर अलर्ट चालू हैं) और वे पोर्टल में हाँ या ना कहते हैं।",
    title: "शिविर का नाम",
    titleHint: "डॉ. … द्वारा आँखों की जाँच",
    kind: "प्रकार",
    date: "तारीख",
    classes: "कक्षाएँ (पूरे स्कूल के लिए खाली छोड़ें)",
    classesHint: "8A, 8B या 9",
    details: "अभिभावकों के लिए विवरण",
    consent: "अभिभावकों से सहमति लें",
    post: "पोस्ट करें और सूचित करें",
    posted: (n: number) => `पोस्ट हुआ। ${n} अभिभावक फ़ोन पर सूचना गई।`,
    noCamps: "अभी कोई शिविर नहीं।",
    yes: "हाँ",
    no: "ना",
    pending: "उत्तर नहीं",
    cancel: "शिविर रद्द करें",
    cancelled: "रद्द",
    whole: "पूरा स्कूल",
    info: "केवल जानकारी",
    answers: "उत्तर",
  },
};

const when = (value: string | null, lang: Lang) =>
  value ? new Date(value).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const by = () => (typeof window === "undefined" ? "Medical room" : sessionStorage.getItem("shis-staff-name") || "Medical room");

function MessageCard({ row, lang, done }: { row: StaffMessage; lang: Lang; done: () => void }) {
  const t = T[lang];
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : "Not saved.");
  const needsFile = row.kind === "update" && row.status === "open" && Boolean(row.diagnosis || row.medicine);
  return (
    <li className={`family-message is-${row.status}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {KIND_LABEL[row.kind]?.[lang] || row.kind} · {row.name} <span className="text-xs font-normal opacity-70">({row.classKey} · {row.studentSchoolId})</span>
        </p>
        <p className="text-xs opacity-70">{when(row.createdAt, lang)}</p>
      </div>
      {row.temperature != null ? <p className="text-sm">{row.temperature}°F</p> : null}
      {row.allergy ? <p className="text-sm">{t.allergyNow}: {row.allergy}</p> : null}
      {row.diagnosis ? <p className="text-sm">{t.diagnosis}: {row.diagnosis}</p> : null}
      {row.medicine ? <p className="text-sm">{t.medicine}: {row.medicine}</p> : null}
      {row.details ? <p className="text-sm whitespace-pre-line">{row.details}</p> : null}
      {row.status === "open" ? (
        <div className="grid gap-2">
          <input value={reply} onChange={(event) => setReply(event.target.value)} placeholder={t.reply} className="family-input" maxLength={400} />
          <div className="flex flex-wrap gap-2">
            {needsFile ? (
              <button type="button" className="consent-yes px-3" onClick={() => void addMessageToFile({ data: { id: row.id, by: by() } }).then(() => (reply ? markMessageSeen({ data: { id: row.id, reply, by: by() } }) : null)).then(done).catch(fail)}>
                {t.addFile}
              </button>
            ) : null}
            <button type="button" className={needsFile ? "consent-off px-3" : "consent-yes px-3"} onClick={() => void markMessageSeen({ data: { id: row.id, reply, by: by() } }).then(done).catch(fail)}>
              ✓ {t.seen}
            </button>
            {row.phone ? <a href={`tel:${row.phone}`} className="care-link">📞 {t.call}</a> : null}
          </div>
        </div>
      ) : (
        <p className={`consent-state is-yes`}>
          {row.status === "added" ? t.added : `${t.seenBy} ${row.seenBy}`} · {when(row.seenAt, lang)}
          {row.reply ? ` · “${row.reply}”` : ""}
        </p>
      )}
      {error ? <p role="alert" className="care-error">{error}</p> : null}
    </li>
  );
}

export function ParentsDesk({ lang, onCount }: { lang: Lang; onCount?: (open: number) => void }) {
  const t = T[lang];
  const [messages, setMessages] = useState<StaffMessage[] | null>(null);
  const [camps, setCamps] = useState<StaffCamp[] | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<CampKind>("eye");
  const [campOn, setCampOn] = useState("");
  const [classes, setClasses] = useState("");
  const [details, setDetails] = useState("");
  const [needsConsent, setNeedsConsent] = useState(true);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    void loadFamilyInbox({ data: { at: Date.now() } })
      .then((body) => {
        setMessages(body.messages);
        onCount?.(body.open);
      })
      .catch((err: Error) => setError(err.message));
    void loadCamps({ data: { at: Date.now() } })
      .then((body) => setCamps(body.camps))
      .catch((err: Error) => setError(err.message));
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
    // load is stable enough for a 30-second refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-4">
      <div className="lg-glass rounded-[1.4rem] p-4">
        <h2 className="text-base font-semibold">{t.inbox}</h2>
        <p className="mb-3 text-sm opacity-80">{t.inboxLead}</p>
        {messages === null ? <div className="skeleton-line" /> : messages.length ? (
          <ul className="grid gap-2">
            {messages.map((row) => (
              <MessageCard key={`${row.id}-${row.status}`} row={row} lang={lang} done={load} />
            ))}
          </ul>
        ) : (
          <p className="empty-state">{t.none}</p>
        )}
      </div>

      <div className="lg-glass rounded-[1.4rem] p-4">
        <h2 className="text-base font-semibold">{t.camps}</h2>
        <p className="mb-3 text-sm opacity-80">{t.campsLead}</p>
        <form
          className="care-form"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setNote("");
            setError("");
            void postCamp({ data: { title, kind, campOn, classes, details, needsConsent, by: by() } })
              .then((result) => {
                setNote(t.posted(result.phones));
                setTitle("");
                setDetails("");
                setClasses("");
                load();
              })
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <label className="checkup-wide">
            {t.title}
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t.titleHint} maxLength={120} required />
          </label>
          <label>
            {t.kind}
            <select value={kind} onChange={(event) => setKind(event.target.value as CampKind)}>
              {CAMP_KINDS.map((item) => (
                <option key={item.id} value={item.id}>{item[lang]}</option>
              ))}
            </select>
          </label>
          <label>
            {t.date}
            <input type="date" value={campOn} min={today} onChange={(event) => setCampOn(event.target.value)} required />
          </label>
          <label>
            {t.classes}
            <input value={classes} onChange={(event) => setClasses(event.target.value.toUpperCase())} placeholder={t.classesHint} maxLength={80} />
          </label>
          <label className="checkup-wide">
            {t.details}
            <textarea rows={2} value={details} onChange={(event) => setDetails(event.target.value)} maxLength={800} className="family-input" />
          </label>
          <label className="checkup-wide consent-check">
            <input type="checkbox" checked={needsConsent} onChange={(event) => setNeedsConsent(event.target.checked)} />
            {t.consent}
          </label>
          <button type="submit" disabled={busy}>{t.post}</button>
        </form>
        {note ? <p role="status" className="care-note mt-2">✓ {note}</p> : null}
        {error ? <p role="alert" className="care-error mt-2">{error}</p> : null}

        <ul className="mt-4 grid gap-2">
          {camps === null ? <li className="skeleton-line" /> : camps.length === 0 ? <li className="empty-state">{t.noCamps}</li> : null}
          {(camps ?? []).map((camp) => (
            <li key={camp.id} className={`camp-item${camp.cancelled ? " is-cancelled" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {camp.title} <span className="text-xs font-normal opacity-70">· {CAMP_KINDS.find((item) => item.id === camp.kind)?.[lang]} · {camp.classes || t.whole}</span>
                </p>
                <p className="text-sm">{new Date(camp.campOn).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" })}{camp.cancelled ? ` · ${t.cancelled}` : ""}</p>
              </div>
              {camp.details ? <p className="text-sm whitespace-pre-line opacity-85">{camp.details}</p> : null}
              {camp.needsConsent ? (
                <div className="flex flex-wrap gap-2 text-sm">
                  <span className="consent-state is-yes">{t.yes}: {camp.yes}</span>
                  <span className="consent-state is-no">{t.no}: {camp.no}</span>
                  <span className="consent-state is-waiting">{t.pending}: {camp.waiting}</span>
                </div>
              ) : (
                <p className="text-xs opacity-75">{t.info}</p>
              )}
              {camp.answers.length ? (
                <details className="corner-more">
                  <summary>{t.answers} ({camp.answers.length})</summary>
                  <ul className="grid gap-1">
                    {camp.answers.map((row) => (
                      <li key={row.studentSchoolId} className="text-sm">
                        {row.answer === "yes" ? "✓" : "✕"} {row.name} ({row.classKey}){row.note ? ` · ${row.note}` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              {!camp.cancelled && camp.campOn >= today ? (
                <button type="button" className="justify-self-start text-xs underline" onClick={() => void cancelCamp({ data: { id: camp.id } }).then(load).catch((err: Error) => setError(err.message))}>
                  {t.cancel}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <CounselDesk lang={lang} />
    </div>
  );
}
