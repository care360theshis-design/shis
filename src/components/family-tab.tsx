import { useState } from "react";
import { parentConcern, parentConsent, parentHealthUpdate, type ConcernKind, type FamilyInbox, type ParentCamp, type ParentMessage } from "@/lib/shis/desk";

type Lang = "en" | "hi";

const CAMP_ICON: Record<string, string> = { eye: "👁️", dental: "🦷", vaccination: "💉", checkup: "🩺", counsellor: "💬", other: "📋" };

const T = {
  en: {
    campsTitle: "Health camps and consent",
    campsLead: "Eye, dental and vaccination camps, check-ups and counsellor sessions for your child's class. Say yes or no for each.",
    noCamps: "No camp has been announced for your child's class.",
    yes: "I give consent",
    no: "I do not consent",
    gave: "You gave consent",
    refused: "You did not consent",
    change: "Change",
    waiting: "Waiting for your answer",
    noConsent: "For information. No consent needed.",
    cancelled: "Cancelled",
    noteHint: "Note for the nurse (optional)",
    medicineTitle: "Medicine in school",
    medicineLead: "May the medical room give your child basic medicine, such as paracetamol for fever, when needed?",
    mayGive: "May be given",
    doNotGive: "Do not give",
    notSet: "Not answered yet",
    concernTitle: "Raise a health concern",
    concernLead: "Tell the nurse before school: a fever, an allergy, an injury, or treatment your child is on. A person reads it.",
    kinds: { fever: "Fever", allergy: "Allergy", injury: "Injury", treatment: "Ongoing treatment", other: "Other" } as Record<string, string>,
    temp: "Temperature °F (optional)",
    details: "What should the nurse know?",
    detailsHint: "For example: had 100.5°F last night, gave paracetamol at 7 am.",
    send: "Send to the nurse",
    sent: "Sent. The nurse will see it.",
    updateTitle: "Update health information",
    updateLead: "A change in allergy goes on the file now. A new diagnosis or medicine is added by the nurse after checking.",
    allergy: "Allergy",
    diagnosis: "New diagnosis",
    diagnosisHint: "For example: asthma, diagnosed March 2026",
    medicine: "New medicine",
    medicineHint: "Name, dose and timing",
    note: "Anything else (optional)",
    save: "Send update",
    updated: "Sent. The nurse will add it to the file.",
    allergySaved: "Allergy saved on the file.",
    messagesTitle: "Your messages",
    noMessages: "No messages yet.",
    status: { open: "Waiting for the nurse", seen: "Seen by the nurse", added: "Added to the file" } as Record<string, string>,
    reply: "Nurse's reply",
    update: "Health update",
  },
  hi: {
    campsTitle: "स्वास्थ्य शिविर और सहमति",
    campsLead: "आपके बच्चे की कक्षा के लिए आँख, दाँत, टीकाकरण शिविर, जाँच और काउंसलर सत्र। हर एक के लिए हाँ या ना कहें।",
    noCamps: "आपके बच्चे की कक्षा के लिए कोई शिविर घोषित नहीं हुआ है।",
    yes: "मैं सहमति देता/देती हूँ",
    no: "मैं सहमति नहीं देता/देती",
    gave: "आपने सहमति दी",
    refused: "आपने सहमति नहीं दी",
    change: "बदलें",
    waiting: "आपके उत्तर की प्रतीक्षा",
    noConsent: "जानकारी के लिए। सहमति की ज़रूरत नहीं।",
    cancelled: "रद्द",
    noteHint: "नर्स के लिए नोट (वैकल्पिक)",
    medicineTitle: "स्कूल में दवा",
    medicineLead: "क्या ज़रूरत पड़ने पर मेडिकल रूम आपके बच्चे को सामान्य दवा, जैसे बुखार में पैरासिटामोल, दे सकता है?",
    mayGive: "दी जा सकती है",
    doNotGive: "न दें",
    notSet: "अभी उत्तर नहीं",
    concernTitle: "स्वास्थ्य संबंधी चिंता बताएँ",
    concernLead: "स्कूल से पहले नर्स को बताएँ: बुखार, एलर्जी, चोट, या चल रहा इलाज। इसे एक व्यक्ति पढ़ता है।",
    kinds: { fever: "बुखार", allergy: "एलर्जी", injury: "चोट", treatment: "चल रहा इलाज", other: "अन्य" } as Record<string, string>,
    temp: "तापमान °F (वैकल्पिक)",
    details: "नर्स को क्या जानना चाहिए?",
    detailsHint: "जैसे: कल रात 100.5°F था, सुबह 7 बजे पैरासिटामोल दी।",
    send: "नर्स को भेजें",
    sent: "भेज दिया। नर्स इसे देखेंगी।",
    updateTitle: "स्वास्थ्य जानकारी अपडेट करें",
    updateLead: "एलर्जी में बदलाव तुरंत फ़ाइल में जाता है। नई बीमारी या दवा नर्स जाँच कर जोड़ती हैं।",
    allergy: "एलर्जी",
    diagnosis: "नई बीमारी (निदान)",
    diagnosisHint: "जैसे: अस्थमा, मार्च 2026 में पता चला",
    medicine: "नई दवा",
    medicineHint: "नाम, मात्रा और समय",
    note: "और कुछ (वैकल्पिक)",
    save: "अपडेट भेजें",
    updated: "भेज दिया। नर्स इसे फ़ाइल में जोड़ेंगी।",
    allergySaved: "एलर्जी फ़ाइल में सहेजी गई।",
    messagesTitle: "आपके संदेश",
    noMessages: "अभी कोई संदेश नहीं।",
    status: { open: "नर्स की प्रतीक्षा", seen: "नर्स ने देखा", added: "फ़ाइल में जोड़ा गया" } as Record<string, string>,
    reply: "नर्स का उत्तर",
    update: "स्वास्थ्य अपडेट",
  },
};

const fmt = (value: string | null, lang: Lang, time = false) =>
  value
    ? new Date(value).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", time ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" })
    : "";

function CampRow({ camp, lang, answer }: { camp: ParentCamp; lang: Lang; answer: (campId: string, value: "yes" | "no", note: string) => Promise<unknown> }) {
  const t = T[lang];
  const [editing, setEditing] = useState(!camp.answer);
  const [note, setNote] = useState(camp.answerNote);
  const [busy, setBusy] = useState(false);
  const send = (value: "yes" | "no") => {
    setBusy(true);
    void answer(camp.id, value, note)
      .then(() => setEditing(false))
      .finally(() => setBusy(false));
  };
  return (
    <li className={`camp-item${camp.cancelled ? " is-cancelled" : ""}`}>
      <div className="flex items-start gap-3">
        <span className="corner-icon" aria-hidden="true">{CAMP_ICON[camp.kind] || "📋"}</span>
        <div className="min-w-0">
          <p className="font-semibold">{camp.title}</p>
          <p className="text-sm">{fmt(camp.campOn, lang)}{camp.cancelled ? ` · ${t.cancelled}` : ""}</p>
          {camp.details ? <p className="text-sm whitespace-pre-line opacity-85">{camp.details}</p> : null}
        </div>
      </div>
      {camp.cancelled ? null : !camp.needsConsent ? (
        <p className="text-xs opacity-75">{t.noConsent}</p>
      ) : editing ? (
        <div className="grid gap-2">
          {!camp.answer ? <p className="consent-state is-waiting">{t.waiting}</p> : null}
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t.noteHint} className="family-input" maxLength={300} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => send("yes")} className="consent-yes">✓ {t.yes}</button>
            <button type="button" disabled={busy} onClick={() => send("no")} className="consent-no">✕ {t.no}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className={`consent-state ${camp.answer === "yes" ? "is-yes" : "is-no"}`}>{camp.answer === "yes" ? `✓ ${t.gave}` : `✕ ${t.refused}`}</p>
          <button type="button" className="text-xs underline" onClick={() => setEditing(true)}>{t.change}</button>
        </div>
      )}
    </li>
  );
}

function MessageRow({ row, lang }: { row: ParentMessage; lang: Lang }) {
  const t = T[lang];
  const title = row.kind === "update" ? t.update : t.kinds[row.kind] || row.kind;
  return (
    <li className={`family-message is-${row.status}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{title}</p>
        <p className="text-xs opacity-70">{fmt(row.createdAt, lang, true)}</p>
      </div>
      {row.temperature != null ? <p className="text-sm">{row.temperature}°F</p> : null}
      {row.allergy ? <p className="text-sm">{t.allergy}: {row.allergy}</p> : null}
      {row.diagnosis ? <p className="text-sm">{t.diagnosis}: {row.diagnosis}</p> : null}
      {row.medicine ? <p className="text-sm">{t.medicine}: {row.medicine}</p> : null}
      {row.details ? <p className="text-sm whitespace-pre-line">{row.details}</p> : null}
      <p className={`consent-state is-${row.status === "open" ? "waiting" : "yes"}`}>{t.status[row.status]}</p>
      {row.reply ? <p className="text-sm"><strong>{t.reply}:</strong> {row.reply}</p> : null}
    </li>
  );
}

export function FamilyTab({
  part,
  lang,
  studentId,
  code,
  family,
  allergy,
  medicinePermission,
  onMedicine,
  onChanged,
}: {
  part: "consent" | "nurse";
  lang: Lang;
  studentId: string;
  code: string;
  family: FamilyInbox | null;
  allergy: string;
  medicinePermission: string;
  onMedicine: (permission: "allow" | "do_not_give") => Promise<unknown>;
  onChanged: () => void;
}) {
  const t = T[lang];
  const [kind, setKind] = useState<ConcernKind>("fever");
  const [temperature, setTemperature] = useState("");
  const [details, setDetails] = useState("");
  const [allergyDraft, setAllergyDraft] = useState(allergy);
  const [diagnosis, setDiagnosis] = useState("");
  const [medicine, setMedicine] = useState("");
  const [updateNote, setUpdateNote] = useState("");
  const [concernNote, setConcernNote] = useState("");
  const [updateDone, setUpdateDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : "Not sent.");

  const answer = (campId: string, value: "yes" | "no", note: string) =>
    parentConsent({ data: { student: studentId, code, campId, answer: value, note } })
      .then(onChanged)
      .catch((err) => {
        fail(err);
        throw err;
      });

  const camps = family?.camps ?? [];
  const messages = family?.messages ?? [];

  return (
    <div className="family-grid">
      {part === "consent" ? (
      <>
      <section className="dm-card care-box family-wide">
        <h3 className="care-title">🗓️ {t.campsTitle}</h3>
        <p className="text-sm">{t.campsLead}</p>
        {camps.length ? (
          <ul className="grid gap-2">
            {camps.map((camp) => (
              <CampRow key={`${camp.id}-${camp.answer}`} camp={camp} lang={lang} answer={answer} />
            ))}
          </ul>
        ) : (
          <p className="empty-state">{t.noCamps}</p>
        )}
      </section>

      <section className="dm-card care-box family-wide">
          <h3 className="care-title">💊 {t.medicineTitle}</h3>
          <p className="text-sm">{t.medicineLead}</p>
          <p className={`consent-state ${medicinePermission === "allow" ? "is-yes" : medicinePermission === "do_not_give" ? "is-no" : "is-waiting"}`}>
            {medicinePermission === "allow" ? `✓ ${t.mayGive}` : medicinePermission === "do_not_give" ? `✕ ${t.doNotGive}` : t.notSet}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void onMedicine("allow").catch(fail)} className={medicinePermission === "allow" ? "consent-yes" : "consent-off"}>{t.mayGive}</button>
            <button type="button" onClick={() => void onMedicine("do_not_give").catch(fail)} className={medicinePermission === "do_not_give" ? "consent-no" : "consent-off"}>{t.doNotGive}</button>
          </div>
      </section>
      </>
      ) : (
      <>

      <section className="dm-card care-box">
        <h3 className="care-title">🩹 {t.concernTitle}</h3>
        <p className="text-sm">{t.concernLead}</p>
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            setConcernNote("");
            void parentConcern({ data: { student: studentId, code, kind, details, temperature: kind === "fever" ? temperature : "" } })
              .then(() => {
                setDetails("");
                setTemperature("");
                setConcernNote(t.sent);
                onChanged();
              })
              .catch(fail)
              .finally(() => setBusy(false));
          }}
        >
          <div className="helper-chips" role="radiogroup" aria-label={t.concernTitle}>
            {(["fever", "allergy", "injury", "treatment", "other"] as ConcernKind[]).map((value) => (
              <button key={value} type="button" role="radio" aria-checked={kind === value} onClick={() => setKind(value)} className={kind === value ? "is-on" : ""}>
                {t.kinds[value]}
              </button>
            ))}
          </div>
          {kind === "fever" ? (
            <label className="family-label">
              {t.temp}
              <input inputMode="decimal" value={temperature} onChange={(event) => setTemperature(event.target.value.replace(/[^0-9.]/g, "").slice(0, 5))} className="family-input" placeholder="100.4" />
            </label>
          ) : null}
          <label className="family-label">
            {t.details}
            <textarea rows={3} value={details} onChange={(event) => setDetails(event.target.value)} placeholder={t.detailsHint} className="family-input" maxLength={600} />
          </label>
          <button type="submit" disabled={busy} className="family-send">{t.send}</button>
          {concernNote ? <p role="status" className="care-note">{concernNote}</p> : null}
        </form>
      </section>

      <section className="dm-card care-box">
        <h3 className="care-title">📝 {t.updateTitle}</h3>
        <p className="text-sm">{t.updateLead}</p>
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            setUpdateDone("");
            void parentHealthUpdate({ data: { student: studentId, code, allergy: allergyDraft, diagnosis, medicine, details: updateNote } })
              .then((result) => {
                setDiagnosis("");
                setMedicine("");
                setUpdateNote("");
                setUpdateDone(diagnosis || medicine ? t.updated : t.allergySaved);
                onChanged();
                return result;
              })
              .catch(fail)
              .finally(() => setBusy(false));
          }}
        >
          <label className="family-label">
            {t.allergy}
            <input value={allergyDraft} onChange={(event) => setAllergyDraft(event.target.value)} className="family-input" maxLength={200} />
          </label>
          <label className="family-label">
            {t.diagnosis}
            <input value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} placeholder={t.diagnosisHint} className="family-input" maxLength={300} />
          </label>
          <label className="family-label">
            {t.medicine}
            <input value={medicine} onChange={(event) => setMedicine(event.target.value)} placeholder={t.medicineHint} className="family-input" maxLength={300} />
          </label>
          <label className="family-label">
            {t.note}
            <input value={updateNote} onChange={(event) => setUpdateNote(event.target.value)} className="family-input" maxLength={600} />
          </label>
          <button type="submit" disabled={busy} className="family-send">{t.save}</button>
          {updateDone ? <p role="status" className="care-note">{updateDone}</p> : null}
        </form>
      </section>

      <section className="dm-card care-box family-wide">
        <h3 className="care-title">✉️ {t.messagesTitle}</h3>
        {messages.length ? (
          <ul className="grid gap-2">
            {messages.map((row) => (
              <MessageRow key={row.id} row={row} lang={lang} />
            ))}
          </ul>
        ) : (
          <p className="empty-state">{t.noMessages}</p>
        )}
      </section>
      </>
      )}

      {error ? <p role="alert" className="care-error family-wide">{error}</p> : null}
    </div>
  );
}
