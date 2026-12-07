import { useEffect, useState } from "react";
import {
  bookCounsellor,
  loadCounselBookings,
  loadCounselSlots,
  setCounselStatus,
  type CounselBooking,
  type CounselSlip,
  type Counsellor,
} from "@/lib/shis/desk";
import { buildFormPdf, counselSlipForm, slotLabel } from "@/lib/shis/health-forms";

type Lang = "en" | "hi";

const FALLBACK: Counsellor[] = [
  { id: "debolina", name: "Ms Debolina", from: 6, to: 8 },
  { id: "mehul", name: "Ms Mehul", from: 9, to: 10 },
  { id: "prachi", name: "Ms Prachi", from: 11, to: 12 },
];
const FALLBACK_SLOTS = ["08:40", "09:20", "10:00", "11:20", "12:00", "12:40"];

const T = {
  en: {
    kicker: "School counsellors",
    title: "Talk to a counsellor",
    lead: "Each counsellor looks after certain classes. Book a time online, then print the slip, sign the consent and send it with your child.",
    classes: (a: number, b: number) => `Classes ${a} to ${b}`,
    book: "Book an appointment",
    student: "Student's full name",
    studentHint: "In English letters",
    klass: "Class",
    choose: "Choose",
    section: "Section",
    sectionHint: "A",
    counsellor: "Counsellor",
    date: "Date",
    weekday: "Monday to Friday, from tomorrow up to 30 days ahead.",
    weekend: "The counsellors meet students Monday to Friday. Please choose a weekday.",
    time: "Time",
    taken: "Taken",
    parent: "Parent or guardian's name",
    phone: "Phone",
    note: "Anything the counsellor should know (optional)",
    submit: "Book and get the slip",
    booking: "Booking…",
    private: "Only the medical room and the counsellors see bookings. What your child says stays private.",
    done: "Booked",
    doneLead: "Print the slip, sign the consent, and your child brings it to the counsellor's room at the time shown.",
    save: "Download slip (PDF)",
    print: "Open to print",
    another: "Book another",
    ref: "Reference",
    urgent: "If your child may be in danger right now, call 112. Tele-MANAS (free, 24 hours): 14416.",
  },
  hi: {
    kicker: "स्कूल काउंसलर",
    title: "काउंसलर से बात करें",
    lead: "हर काउंसलर कुछ कक्षाओं को देखती हैं। ऑनलाइन समय बुक करें, फिर पर्ची प्रिंट करें, सहमति पर हस्ताक्षर करें और बच्चे के साथ भेजें।",
    classes: (a: number, b: number) => `कक्षा ${a} से ${b}`,
    book: "अपॉइंटमेंट बुक करें",
    student: "छात्र का पूरा नाम",
    studentHint: "अंग्रेज़ी अक्षरों में",
    klass: "कक्षा",
    choose: "चुनें",
    section: "सेक्शन",
    sectionHint: "A",
    counsellor: "काउंसलर",
    date: "तारीख",
    weekday: "सोमवार से शुक्रवार, कल से 30 दिन तक।",
    weekend: "काउंसलर सोमवार से शुक्रवार मिलती हैं। कृपया कोई कार्यदिवस चुनें।",
    time: "समय",
    taken: "भरा हुआ",
    parent: "अभिभावक का नाम",
    phone: "फ़ोन",
    note: "काउंसलर को कुछ बताना हो (वैकल्पिक)",
    submit: "बुक करें और पर्ची लें",
    booking: "बुक हो रहा है…",
    private: "बुकिंग केवल मेडिकल रूम और काउंसलर देखती हैं। बच्चे की बातें निजी रहती हैं।",
    done: "बुक हो गया",
    doneLead: "पर्ची प्रिंट करें, सहमति पर हस्ताक्षर करें, और बच्चा तय समय पर इसे काउंसलर के कमरे में लाए। पर्ची अंग्रेज़ी में है।",
    save: "पर्ची डाउनलोड करें (PDF)",
    print: "प्रिंट के लिए खोलें",
    another: "एक और बुक करें",
    ref: "संदर्भ",
    urgent: "अगर बच्चा अभी खतरे में हो सकता है, तो 112 पर कॉल करें। टेली-मानस (मुफ़्त, 24 घंटे): 14416।",
  },
};

const isoDay = (offset: number) => {
  const date = new Date(Date.now() + 5.5 * 3600 * 1000 + offset * 86400000);
  return date.toISOString().slice(0, 10);
};
const isWeekend = (value: string) => {
  const day = new Date(`${value}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
};
const prettyDate = (value: string, lang: Lang) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short" });

function openSlip(slip: CounselSlip, mode: "save" | "print") {
  const url = URL.createObjectURL(buildFormPdf(counselSlipForm(slip)));
  if (mode === "save") {
    const link = document.createElement("a");
    link.href = url;
    link.download = `SHIS-counsellor-slip-${slip.ref}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } else {
    const opened = window.open(url, "_blank");
    if (!opened) window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

/** Public: the three counsellors and the booking form, on the Mental health page. */
export function CounselBookingCard({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [counsellors, setCounsellors] = useState<Counsellor[]>(FALLBACK);
  const [slots, setSlots] = useState<string[]>(FALLBACK_SLOTS);
  const [taken, setTaken] = useState<string[]>([]);
  const [studentName, setStudentName] = useState("");
  const [classNumber, setClassNumber] = useState("");
  const [section, setSection] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [parentName, setParentName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slip, setSlip] = useState<CounselSlip | null>(null);

  const counsellor = counsellors.find((item) => Number(classNumber) >= item.from && Number(classNumber) <= item.to) ?? null;
  const weekend = Boolean(date) && isWeekend(date);

  useEffect(() => {
    let alive = true;
    loadCounselSlots({ data: { counsellor: counsellor?.id ?? "", date: weekend ? "" : date } })
      .then((body) => {
        if (!alive) return;
        setCounsellors(body.counsellors);
        setSlots(body.slots);
        setTaken(body.taken);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [counsellor?.id, date, weekend]);

  useEffect(() => {
    if (taken.includes(slot)) setSlot("");
  }, [taken, slot]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!slot) {
      setError(lang === "hi" ? "समय चुनें।" : "Choose a time.");
      return;
    }
    setBusy(true);
    setError("");
    void bookCounsellor({ data: { studentName, classNumber, section, date, slot, parentName, phone, note } })
      .then((result) => setSlip(result))
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false));
  };

  return (
    <article className="cb-panel counsel-card p-6" data-tone="health">
      <p className="warm-label tone-kicker">{t.kicker}</p>
      <h2 className="mt-1 text-xl font-semibold">{t.title}</h2>
      <p className="mt-1 text-sm text-[#3d5c4a]">{t.lead}</p>

      <ul className="counsel-people">
        {counsellors.map((item) => (
          <li key={item.id} data-active={counsellor?.id === item.id ? "" : undefined}>
            <span className="counsel-initial" aria-hidden="true">{item.name.replace(/^Ms\.?\s*/, "").charAt(0)}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{item.name}</span>
              <span className="block text-sm text-[#3d5c4a]">{t.classes(item.from, item.to)}</span>
            </span>
          </li>
        ))}
      </ul>

      {slip ? (
        <div className="counsel-done" role="status">
          <p className="font-semibold">✓ {t.done}: {slip.counsellor}, {prettyDate(slip.date, lang)}, {slotLabel(slip.slot)}</p>
          <p className="text-sm">
            {slip.studentName} · {lang === "hi" ? "कक्षा" : "Class"} {slip.classNumber}
            {slip.section} · {t.ref} <strong>{slip.ref}</strong>
          </p>
          <p className="mt-1 text-sm text-[#3d5c4a]">{t.doneLead}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="cb-primary cb-pop" onClick={() => openSlip(slip, "save")}>⬇ {t.save}</button>
            <button type="button" className="cb-secondary cb-pop" onClick={() => openSlip(slip, "print")}>🖨 {t.print}</button>
            <button
              type="button"
              className="text-sm underline"
              onClick={() => {
                setSlip(null);
                setSlot("");
                setStudentName("");
                setNote("");
              }}
            >
              {t.another}
            </button>
          </div>
        </div>
      ) : (
        <form className="care-form counsel-form" onSubmit={submit}>
          <p className="checkup-wide corner-h">{t.book}</p>
          <label className="checkup-wide">
            {t.student}
            <input value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder={t.studentHint} maxLength={80} autoComplete="off" required />
          </label>
          <label>
            {t.klass}
            <select value={classNumber} onChange={(event) => setClassNumber(event.target.value)} required>
              <option value="">{t.choose}</option>
              {[6, 7, 8, 9, 10, 11, 12].map((n) => (
                <option key={n} value={String(n)}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            {t.section}
            <input value={section} onChange={(event) => setSection(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} placeholder={t.sectionHint} maxLength={2} required />
          </label>
          <label className="checkup-wide">
            {t.counsellor}
            <input value={counsellor ? counsellor.name : "—"} readOnly tabIndex={-1} />
          </label>
          <label className="checkup-wide">
            {t.date}
            <input type="date" value={date} min={isoDay(1)} max={isoDay(30)} onChange={(event) => setDate(event.target.value)} required />
            <span className={`text-xs ${weekend ? "care-error" : "opacity-75"}`}>{weekend ? t.weekend : t.weekday}</span>
          </label>
          <fieldset className="checkup-wide counsel-slots" disabled={!counsellor || !date || weekend}>
            <legend>{t.time}</legend>
            {slots.map((item) => {
              const full = taken.includes(item);
              return (
                <button key={item} type="button" aria-pressed={slot === item} disabled={full} onClick={() => setSlot(item)} title={full ? t.taken : undefined}>
                  {slotLabel(item)}
                  {full ? <span className="sr-only"> ({t.taken})</span> : null}
                </button>
              );
            })}
          </fieldset>
          <label>
            {t.parent}
            <input value={parentName} onChange={(event) => setParentName(event.target.value)} maxLength={80} autoComplete="name" required />
          </label>
          <label>
            {t.phone}
            <input type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={15} autoComplete="tel" required />
          </label>
          <label className="checkup-wide">
            {t.note}
            <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} maxLength={400} className="family-input" />
          </label>
          <button type="submit" disabled={busy || weekend}>{busy ? t.booking : t.submit}</button>
          {error ? <p role="alert" className="checkup-wide care-error">{error}</p> : null}
          <p className="checkup-wide text-xs opacity-75">🔒 {t.private}</p>
        </form>
      )}
      <p className="counsel-urgent">{t.urgent}</p>
    </article>
  );
}

const S = {
  en: {
    title: "Counsellor appointments",
    lead: "Booked online by parents from the Mental health page. Mark each one done after the session.",
    none: "No appointments in the last 14 days or coming up.",
    done: "Done",
    cancel: "Cancel",
    undo: "Restore",
    cancelled: "Cancelled",
    finished: "Done",
    all: "All counsellors",
  },
  hi: {
    title: "काउंसलर अपॉइंटमेंट",
    lead: "अभिभावक मानसिक स्वास्थ्य पेज से ऑनलाइन बुक करते हैं। सत्र के बाद हर एक को पूरा चिह्नित करें।",
    none: "पिछले 14 दिनों में या आगे कोई अपॉइंटमेंट नहीं।",
    done: "पूरा",
    cancel: "रद्द करें",
    undo: "वापस लाएँ",
    cancelled: "रद्द",
    finished: "पूरा",
    all: "सभी काउंसलर",
  },
};

/** Staff desk: the appointment list, by day. */
export function CounselDesk({ lang }: { lang: Lang }) {
  const t = S[lang];
  const [rows, setRows] = useState<CounselBooking[] | null>(null);
  const [who, setWho] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    void loadCounselBookings({ data: { at: Date.now() } })
      .then((body) => setRows(body.bookings))
      .catch((err: Error) => setError(err.message));
  };
  useEffect(load, []);

  const change = (id: string, status: CounselBooking["status"]) => {
    setError("");
    void setCounselStatus({ data: { id, status } }).then(load).catch((err: Error) => setError(err.message));
  };

  const shown = (rows ?? []).filter((row) => !who || row.counsellor === who);
  const names = [...new Set((rows ?? []).map((row) => row.counsellor))];

  return (
    <div className="lg-glass rounded-[1.4rem] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{t.title}</h2>
        {names.length > 1 ? (
          <select value={who} onChange={(event) => setWho(event.target.value)} className="text-sm">
            <option value="">{t.all}</option>
            {names.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        ) : null}
      </div>
      <p className="mb-3 text-sm opacity-80">{t.lead}</p>
      {error ? <p role="alert" className="care-error mb-2">{error}</p> : null}
      {rows === null ? (
        <div className="skeleton-line" />
      ) : shown.length === 0 ? (
        <p className="empty-state">{t.none}</p>
      ) : (
        <ul className="grid gap-2">
          {shown.map((row) => (
            <li key={row.id} className={`camp-item${row.status !== "booked" ? " is-cancelled" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {row.studentName} <span className="text-xs font-normal opacity-70">· {row.classNumber}{row.section} · {row.counsellor}</span>
                </p>
                <p className="text-sm">
                  {prettyDate(row.date, lang)}, {slotLabel(row.slot)}
                  {row.status === "cancelled" ? ` · ${t.cancelled}` : row.status === "done" ? ` · ${t.finished}` : ""}
                </p>
              </div>
              <p className="text-sm opacity-85">
                {row.parentName}
                {row.phone ? (
                  <>
                    {" · "}
                    <a className="underline" href={`tel:${row.phone}`}>{row.phone}</a>
                  </>
                ) : null}
                {" · "}#{row.ref}
              </p>
              {row.note ? <p className="text-sm whitespace-pre-line opacity-85">{row.note}</p> : null}
              <div className="flex flex-wrap gap-3 text-xs">
                {row.status === "booked" ? (
                  <>
                    <button type="button" className="underline" onClick={() => change(row.id, "done")}>{t.done}</button>
                    <button type="button" className="underline" onClick={() => change(row.id, "cancelled")}>{t.cancel}</button>
                  </>
                ) : (
                  <button type="button" className="underline" onClick={() => change(row.id, "booked")}>{t.undo}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
