import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { dewormClass, loadCareRecord, loadCheckupFile, removeCheckup, removeDeworm, removeVaccine, saveCheckup, saveDeworm, saveGrowth, saveVaccine, type CareRecord, type VaccineRow } from "@/lib/shis/desk";
import { CheckupsPanel } from "@/components/checkups";
import { askHealthAi, type AiAnswer } from "@/lib/shis/ask";
import { bmiAtZ } from "../../server/care-logic.js";

type Lang = "en" | "hi";

const W = {
  en: {
    vaccines: "Vaccinations",
    nextDue: "Next due",
    noneDue: "Nothing due from the school-age schedule.",
    given: "Given",
    due: "Due now",
    overdue: "Overdue",
    upcoming: "Upcoming",
    check_card: "Check the vaccination card",
    unknown: "Add date of birth",
    addDose: "Record a dose",
    vaccine: "Vaccine",
    dose: "Dose",
    date: "Date given",
    save: "Save",
    remove: "Remove",
    growth: "Growth check (WHO)",
    height: "Height (cm)",
    weight: "Weight (kg)",
    measured: "Measured on",
    addMeasure: "Add measurement",
    noGrowth: "No measurements yet. Add height and weight to see the WHO chart.",
    needSex: "Set the gender in the student file to compare with the WHO chart.",
    card: "Emergency card",
    cardWhy: "Print this QR for sports day or a trip. Scanning it opens the student's emergency details for signed-in staff only.",
    openCard: "Open card",
    print: "Print card",
    on: "on",
    saved: "Saved.",
  },
  hi: {
    vaccines: "टीकाकरण",
    nextDue: "अगला टीका",
    noneDue: "स्कूल-आयु सूची से कुछ बाकी नहीं।",
    given: "लगा",
    due: "अभी देय",
    overdue: "देरी",
    upcoming: "आगामी",
    check_card: "टीका कार्ड देखें",
    unknown: "जन्म तिथि जोड़ें",
    addDose: "टीका दर्ज करें",
    vaccine: "टीका",
    dose: "खुराक",
    date: "तारीख",
    save: "सहेजें",
    remove: "हटाएँ",
    growth: "विकास जाँच (WHO)",
    height: "लंबाई (cm)",
    weight: "वज़न (kg)",
    measured: "मापने की तारीख",
    addMeasure: "माप जोड़ें",
    noGrowth: "अभी कोई माप नहीं। WHO चार्ट देखने के लिए लंबाई और वज़न जोड़ें।",
    needSex: "WHO चार्ट से मिलाने के लिए छात्र फ़ाइल में लिंग चुनें।",
    card: "आपातकालीन कार्ड",
    cardWhy: "खेल दिवस या यात्रा के लिए यह QR प्रिंट करें। स्कैन करने पर केवल साइन-इन स्टाफ को आपातकालीन जानकारी दिखती है।",
    openCard: "कार्ड खोलें",
    print: "कार्ड प्रिंट करें",
    on: "को",
    saved: "सहेजा गया।",
  },
} as const;

const fmt = (value: string | null, lang: Lang) =>
  value ? new Date(value).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

export function VaccineList({ data, lang, onRemove, given, fold }: { data: CareRecord["vaccines"]; lang: Lang; onRemove?: (id: string) => void; given?: CareRecord["given"]; fold?: boolean }) {
  const t = W[lang];
  const idOf = (row: VaccineRow) => given?.find((g) => g.vaccine === row.vaccine && g.dose === row.dose)?.id;
  return (
    <div className="grid gap-2">
      <p className={`vaccine-next ${data.next ? `is-${data.next.status}` : ""}`}>
        {data.next ? (
          <>
            <strong>{t.nextDue}:</strong> {data.next.label} · {fmt(data.next.dueOn, lang)} · {t[data.next.status as keyof typeof t] || data.next.status}
          </>
        ) : (
          t.noneDue
        )}
      </p>
      <VaccineRows fold={fold} count={data.rows.length} lang={lang}>
      <ul className="vaccine-list">
        {data.rows.map((row) => {
          const id = idOf(row);
          return (
            <li key={`${row.vaccine}-${row.dose}`} className={`is-${row.status}`}>
              <span className="min-w-0">
                {row.label}
                <span className="block text-xs opacity-75">{row.givenOn ? `${t.given} ${fmt(row.givenOn, lang)}` : row.dueOn ? fmt(row.dueOn, lang) : ""}</span>
              </span>
              <span className="vaccine-chip">{t[row.status as keyof typeof t] || row.status}</span>
              {onRemove && id ? (
                <button type="button" className="text-xs underline" onClick={() => onRemove(id)}>
                  {t.remove}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      </VaccineRows>
      <p className="text-xs opacity-75">{data.note}</p>
    </div>
  );
}

/** The full dose list, folded behind "Show all doses" where space is tight. */
function VaccineRows({ fold, count, lang, children }: { fold?: boolean; count: number; lang: Lang; children: React.ReactNode }) {
  if (!fold) return <>{children}</>;
  return (
    <details className="vaccine-fold">
      <summary>{lang === "hi" ? `सभी ${count} खुराक देखें` : `Show all ${count} doses`}</summary>
      {children}
    </details>
  );
}

/** BMI-for-age on the WHO reference lines (-2, median, +1, +2 SD). */
export function GrowthChart({ growth, lang }: { growth: CareRecord["growth"]; lang: Lang }) {
  const t = W[lang];
  const points = growth.points.filter((p) => p.check && p.check.months >= 61 && p.check.months <= 228);
  const sex = growth.sex === "girl" ? "girl" : "boy";
  const range = useMemo(() => {
    const months = points.map((p) => p.check!.months);
    const lo = Math.max(61, Math.min(...months, 228) - 24);
    const hi = Math.min(228, Math.max(...months, 61) + 24);
    return months.length ? [lo, Math.max(hi, lo + 36)] : [61, 228];
  }, [points]);
  if (!growth.sex) return <p className="text-sm">{t.needSex}</p>;
  if (!growth.points.length) return <p className="text-sm">{t.noGrowth}</p>;
  const [m0, m1] = range;
  const lines = [
    { z: 2, cls: "who-obese", label: "+2 SD" },
    { z: 1, cls: "who-over", label: "+1 SD" },
    { z: 0, cls: "who-median", label: lang === "hi" ? "मध्य" : "Median" },
    { z: -2, cls: "who-thin", label: "-2 SD" },
  ];
  const samples: number[] = [];
  for (let m = m0; m <= m1; m += 3) samples.push(m);
  const allY = lines.flatMap((line) => samples.map((m) => bmiAtZ(sex, m, line.z) ?? 0)).concat(points.map((p) => p.check!.bmi));
  const y0 = Math.floor(Math.min(...allY) - 1);
  const y1 = Math.ceil(Math.max(...allY) + 1);
  const width = 560;
  const height = 260;
  const pad = { l: 40, r: 70, t: 12, b: 32 };
  const x = (m: number) => pad.l + ((m - m0) / (m1 - m0)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (height - pad.t - pad.b);
  const years: number[] = [];
  for (let yr = Math.ceil(m0 / 12); yr * 12 <= m1; yr += 1) years.push(yr);
  const last = points[points.length - 1];

  return (
    <figure className="growth-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={lang === "hi" ? "आयु के अनुसार BMI, WHO रेखाओं पर" : "BMI for age on the WHO reference lines"}>
        {years.map((yr) => (
          <g key={yr}>
            <line x1={x(yr * 12)} x2={x(yr * 12)} y1={pad.t} y2={height - pad.b} className="who-grid" />
            <text x={x(yr * 12)} y={height - 8} textAnchor="middle" className="who-axis">
              {yr}
            </text>
          </g>
        ))}
        {[y0, Math.round((y0 + y1) / 2), y1].map((v) => (
          <text key={v} x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="who-axis">
            {v}
          </text>
        ))}
        {lines.map((line) => {
          const d = samples
            .map((m, i) => {
              const v = bmiAtZ(sex, m, line.z);
              return v == null ? "" : `${i ? "L" : "M"}${x(m).toFixed(1)},${y(v).toFixed(1)}`;
            })
            .join(" ");
          const end = bmiAtZ(sex, samples[samples.length - 1], line.z) ?? 0;
          return (
            <g key={line.z}>
              <path d={d} className={line.cls} fill="none" />
              <text x={width - pad.r + 4} y={y(end) + 4} className={`who-label ${line.cls}`}>
                {line.label}
              </text>
            </g>
          );
        })}
        {points.length > 1 ? (
          <path d={points.map((p, i) => `${i ? "L" : "M"}${x(p.check!.months)},${y(p.check!.bmi)}`).join(" ")} className="who-child-line" fill="none" />
        ) : null}
        {points.map((p) => (
          <circle key={p.measuredOn} cx={x(p.check!.months)} cy={y(p.check!.bmi)} r={7} className={`who-point is-${p.check!.band}`}>
            <title>{`${fmt(p.measuredOn, lang)} · BMI ${p.check!.bmi} · z ${p.check!.z}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        {last?.check ? (
          <p className={`growth-band is-${last.check.band}`}>
            BMI {last.check.bmi} ({fmt(last.measuredOn, lang)}) · z {last.check.z ?? "—"} · {last.check.label}
          </p>
        ) : null}
        <p className="text-xs opacity-75">
          {lang === "hi" ? "आयु (वर्ष) बनाम BMI। " : "Age (years) against BMI. "}
          {growth.note}
        </p>
      </figcaption>
    </figure>
  );
}

/** Staff: vaccines, growth and the emergency card QR for one student. */
export function CarePanel({ studentSchoolId, lang }: { studentSchoolId: string; lang: Lang }) {
  const t = W[lang];
  const [record, setRecord] = useState<CareRecord | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [vaccine, setVaccine] = useState("");
  const [dose, setDose] = useState("1");
  const [givenOn, setGivenOn] = useState("");
  const [heightCm, setHeight] = useState("");
  const [weightKg, setWeight] = useState("");
  const [measuredOn, setMeasuredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [qr, setQr] = useState("");
  const cardUrl = typeof window === "undefined" ? `/card/${studentSchoolId}` : `${window.location.origin}/card/${studentSchoolId}`;

  const load = () =>
    void loadCareRecord({ data: { studentSchoolId } })
      .then((body) => {
        setRecord(body);
        setVaccine((current) => current || body.vaccineNames?.[0] || "");
      })
      .catch((err: Error) => setError(err.message || "Not loaded."));

  useEffect(() => {
    setRecord(null);
    load();
    void QRCode.toDataURL(cardUrl, { margin: 1, width: 200, color: { dark: "#7f1d1d", light: "#ffffff" } }).then(setQr);
    // load depends only on the student.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentSchoolId]);

  const done = (message: string) => {
    setError("");
    setNote(message);
    load();
  };
  const fail = (err: unknown) => {
    setNote("");
    setError(err instanceof Error ? err.message : "Not saved.");
  };

  return (
    <div className="care-grid">
      <section className="care-box">
        <h3 className="care-title">{t.vaccines}</h3>
        {record ? <VaccineList data={record.vaccines} lang={lang} given={record.given} onRemove={(id) => void removeVaccine({ data: { id } }).then(() => done(t.saved)).catch(fail)} /> : <div className="skeleton-line" />}
        <form
          className="care-form"
          onSubmit={(event) => {
            event.preventDefault();
            void saveVaccine({ data: { studentSchoolId, vaccine, dose: Number(dose), givenOn } })
              .then(() => done(t.saved))
              .catch(fail);
          }}
        >
          <p className="text-sm font-semibold">{t.addDose}</p>
          <label>
            {t.vaccine}
            <select value={vaccine} onChange={(event) => setVaccine(event.target.value)}>
              {(record?.vaccineNames ?? []).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            {t.dose}
            <input value={dose} onChange={(event) => setDose(event.target.value.replace(/\D/g, "").slice(0, 1))} inputMode="numeric" />
          </label>
          <label>
            {t.date}
            <input type="date" value={givenOn} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setGivenOn(event.target.value)} required />
          </label>
          <button type="submit">{t.save}</button>
        </form>
      </section>

      <section className="care-box">
        <h3 className="care-title">{t.growth}</h3>
        {record ? <GrowthChart growth={record.growth} lang={lang} /> : <div className="skeleton-line" />}
        <form
          className="care-form"
          onSubmit={(event) => {
            event.preventDefault();
            void saveGrowth({ data: { studentSchoolId, heightCm: Number(heightCm), weightKg: Number(weightKg), measuredOn } })
              .then(() => {
                setHeight("");
                setWeight("");
                done(t.saved);
              })
              .catch(fail);
          }}
        >
          <p className="text-sm font-semibold">{t.addMeasure}</p>
          <label>
            {t.height}
            <input value={heightCm} onChange={(event) => setHeight(event.target.value)} inputMode="decimal" required />
          </label>
          <label>
            {t.weight}
            <input value={weightKg} onChange={(event) => setWeight(event.target.value)} inputMode="decimal" required />
          </label>
          <label>
            {t.measured}
            <input type="date" value={measuredOn} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setMeasuredOn(event.target.value)} />
          </label>
          <button type="submit">{t.save}</button>
        </form>
      </section>

      <section className="care-box care-card">
        <h3 className="care-title">{t.card}</h3>
        <p className="text-sm">{t.cardWhy}</p>
        {qr ? <img src={qr} alt={`${t.card} QR · ${studentSchoolId}`} className="care-qr" /> : null}
        <div className="flex flex-wrap gap-2">
          <a href={`/card/${studentSchoolId}`} className="care-link">
            {t.openCard}
          </a>
          <a href={`/card/${studentSchoolId}?print=1`} className="care-link">
            {t.print}
          </a>
        </div>
      </section>
      {record ? (
        <CheckupsPanel
          mode="staff"
          lang={lang}
          items={record.checkups ?? []}
          deworming={record.deworming ?? null}
          onAdd={(input) => saveCheckup({ data: { ...input, studentSchoolId } }).then(load)}
          onOpen={(id) => loadCheckupFile({ data: { id } })}
          onRemove={(id) => removeCheckup({ data: { id } }).then(load)}
          onDeworm={(givenOn) => saveDeworm({ data: { studentSchoolId, givenOn } }).then(load)}
          onRemoveDeworm={(id) => removeDeworm({ data: { id } }).then(load)}
          onDewormClass={(classKey, givenOn) => dewormClass({ data: { classKey, givenOn } }).then((result) => {
            load();
            return result;
          })}
        />
      ) : null}
      {note ? <p role="status" className="care-note">✓ {note}</p> : null}
      {error ? <p role="alert" className="care-error">{error}</p> : null}
    </div>
  );
}

/** The AI helper stays off until VITE_SHIS_AI=on is set in Vercel (it needs AI Gateway credit). */
const AI_ON = import.meta.env.VITE_SHIS_AI === "on";

type Guide = { key: string; words: RegExp; en: { title: string; now: string[]; doctor: string[]; urgent: string[] }; hi: { title: string; now: string[]; doctor: string[]; urgent: string[] } };

const GUIDES: Guide[] = [
  {
    key: "fever",
    words: /fever|temperature|bukhar|बुखार|temp/i,
    en: {
      title: "Fever",
      now: ["Give plenty of fluids and let the child rest in light clothing.", "Paracetamol can help with comfort. Use only the dose on the label or from your doctor, by the child's weight. Never give aspirin to a child.", "A lukewarm (not cold) wet cloth can help. Do not use ice or alcohol rubs."],
      doctor: ["Fever lasts more than 2 days, or keeps coming back.", "Temperature is 104°F (40°C) or higher.", "Ear pain, sore throat, burning when passing urine, or a new rash."],
      urgent: ["A fit (seizure), stiff neck, or severe headache with vomiting.", "Hard to wake, confused, or breathing fast or with difficulty.", "A rash that does not fade when pressed with a glass.", "No urine for 8 hours, or cannot keep any fluid down."],
    },
    hi: {
      title: "बुखार",
      now: ["खूब पानी/तरल दें और बच्चे को हल्के कपड़ों में आराम करने दें।", "पैरासिटामोल आराम दे सकती है। केवल लेबल या डॉक्टर की बताई खुराक, बच्चे के वज़न के अनुसार दें। बच्चे को कभी एस्पिरिन न दें।", "गुनगुने (ठंडे नहीं) गीले कपड़े से पोंछें। बर्फ़ या अल्कोहल न लगाएँ।"],
      doctor: ["बुखार 2 दिन से ज़्यादा रहे या बार-बार आए।", "तापमान 104°F (40°C) या उससे ज़्यादा हो।", "कान दर्द, गले में दर्द, पेशाब में जलन, या नया दाना।"],
      urgent: ["दौरा (फिट), गर्दन में अकड़न, या उल्टी के साथ तेज़ सिरदर्द।", "जगाना मुश्किल, भ्रम, या तेज़/कठिन साँस।", "ऐसा दाना जो गिलास से दबाने पर फीका न हो।", "8 घंटे से पेशाब नहीं, या कोई तरल नहीं टिकता।"],
    },
  },
  {
    key: "vomit",
    words: /vomit|diarr|loose motion|ulti|उल्टी|दस्त|stomach|pet dard|पेट/i,
    en: {
      title: "Vomiting, loose motions or stomach ache",
      now: ["Give small sips of ORS often (a spoonful every few minutes).", "Offer light food once vomiting settles.", "Wash hands well; keep the child home until 48 hours after the last episode."],
      doctor: ["Vomiting for more than a day, or loose motions for more than 2 days.", "Stomach pain that keeps getting worse, or stays on the lower right side."],
      urgent: ["Blood in vomit or stool, or green vomit.", "Very sleepy, sunken eyes, dry mouth, or no urine for 8 hours.", "Severe pain with a hard, swollen stomach."],
    },
    hi: {
      title: "उल्टी, दस्त या पेट दर्द",
      now: ["ORS के छोटे घूँट बार-बार दें (हर कुछ मिनट में एक चम्मच)।", "उल्टी रुकने पर हल्का खाना दें।", "हाथ अच्छी तरह धोएँ; आख़िरी बार के 48 घंटे बाद तक बच्चे को घर रखें।"],
      doctor: ["एक दिन से ज़्यादा उल्टी, या 2 दिन से ज़्यादा दस्त।", "पेट दर्द बढ़ता जाए, या नीचे दाईं ओर बना रहे।"],
      urgent: ["उल्टी या मल में खून, या हरी उल्टी।", "बहुत सुस्ती, धँसी आँखें, सूखा मुँह, या 8 घंटे से पेशाब नहीं।", "सख़्त, फूले पेट के साथ तेज़ दर्द।"],
    },
  },
  {
    key: "head",
    words: /head|sir dard|सिर/i,
    en: {
      title: "Headache",
      now: ["Rest in a quiet, dim room and drink water.", "Paracetamol by the label or doctor's dose can help."],
      doctor: ["Headaches that come often, wake the child, or come with vision changes."],
      urgent: ["After a hit to the head with vomiting, drowsiness or confusion.", "Sudden severe headache, stiff neck with fever, or weakness on one side."],
    },
    hi: {
      title: "सिरदर्द",
      now: ["शांत, कम रोशनी वाले कमरे में आराम कराएँ और पानी दें।", "लेबल या डॉक्टर की खुराक से पैरासिटामोल मदद कर सकती है।"],
      doctor: ["सिरदर्द बार-बार हो, नींद से जगाए, या नज़र में बदलाव हो।"],
      urgent: ["सिर पर चोट के बाद उल्टी, सुस्ती या भ्रम।", "अचानक तेज़ सिरदर्द, बुखार के साथ गर्दन में अकड़न, या एक तरफ़ कमज़ोरी।"],
    },
  },
  {
    key: "nose",
    words: /nose ?bleed|nakseer|नकसीर|नाक/i,
    en: {
      title: "Nosebleed",
      now: ["Sit the child up and lean the head slightly forward (not back).", "Pinch the soft part of the nose firmly for 10 minutes without letting go.", "No blowing or picking the nose for a day."],
      doctor: ["Nosebleeds happen often, or there is easy bruising."],
      urgent: ["Bleeding does not stop after 20 minutes of pressure, or followed a hard blow to the head or face."],
    },
    hi: {
      title: "नकसीर",
      now: ["बच्चे को बैठाएँ और सिर थोड़ा आगे झुकाएँ (पीछे नहीं)।", "नाक के नरम हिस्से को 10 मिनट तक लगातार दबाकर रखें।", "एक दिन नाक न छिनकें और न कुरेदें।"],
      doctor: ["नकसीर बार-बार हो, या आसानी से नील पड़ें।"],
      urgent: ["20 मिनट दबाने पर भी खून न रुके, या सिर/चेहरे पर ज़ोर की चोट के बाद हो।"],
    },
  },
  {
    key: "injury",
    words: /cut|wound|sprain|fracture|fall|chot|चोट|मोच|burn|(?<!खु)जल/i,
    en: {
      title: "Cuts, sprains and burns",
      now: ["Cut: press with a clean cloth until it stops, rinse with clean water, cover.", "Sprain: rest, a cold pack wrapped in cloth for 15 minutes, raise the limb.", "Burn: cool under running tap water for 20 minutes. No ice, toothpaste or butter."],
      doctor: ["A deep or gaping cut, a dirty wound, or tetanus vaccine not up to date.", "Pain or swelling that does not improve in 2 days, or the child cannot use the limb."],
      urgent: ["Bleeding that will not stop, a bone looks out of shape, or a burn larger than the child's palm, or on the face, hands or private parts."],
    },
    hi: {
      title: "कटना, मोच और जलना",
      now: ["कटना: साफ़ कपड़े से दबाएँ जब तक खून रुके, साफ़ पानी से धोएँ, ढकें।", "मोच: आराम, कपड़े में लपेटा ठंडा पैक 15 मिनट, अंग ऊपर रखें।", "जलना: 20 मिनट बहते नल के पानी में ठंडा करें। बर्फ़, टूथपेस्ट या मक्खन नहीं।"],
      doctor: ["गहरा या खुला घाव, गंदा घाव, या टिटनेस का टीका बाकी हो।", "2 दिन में दर्द या सूजन कम न हो, या बच्चा अंग का उपयोग न कर पाए।"],
      urgent: ["खून न रुके, हड्डी टेढ़ी दिखे, या जलन बच्चे की हथेली से बड़ी हो या चेहरे, हाथ या गुप्तांग पर हो।"],
    },
  },
  {
    key: "cough",
    words: /cough|cold|khansi|खाँसी|खांसी|जुकाम|sore throat|gala|गला/i,
    en: {
      title: "Cough, cold or sore throat",
      now: ["Warm fluids and rest. Honey can soothe a cough in children over 1 year.", "Saline drops can help a blocked nose."],
      doctor: ["Cough for more than 2 weeks, fever for more than 2 days, or ear pain."],
      urgent: ["Breathing fast or hard, ribs pulling in, wheezing, lips turning blue, or cannot speak in full sentences."],
    },
    hi: {
      title: "खाँसी, जुकाम या गले में दर्द",
      now: ["गर्म तरल और आराम। 1 साल से बड़े बच्चों में शहद खाँसी में आराम दे सकता है।", "बंद नाक में सेलाइन ड्रॉप मदद कर सकते हैं।"],
      doctor: ["2 हफ़्ते से ज़्यादा खाँसी, 2 दिन से ज़्यादा बुखार, या कान दर्द।"],
      urgent: ["तेज़ या कठिन साँस, पसलियाँ अंदर खिंचें, सीटी जैसी आवाज़, होंठ नीले, या पूरा वाक्य न बोल पाए।"],
    },
  },
  {
    key: "numb",
    words: /numb|tingl|pins and needles|सुन्न|झुनझुनी|\bsunn/i,
    en: { title: "Numbness or tingling", now: ["Often it comes from sitting or sleeping on an arm or leg. Moving and shaking it usually helps within minutes.", "Check for anything tight: shoes, hair bands, a bandage or a cast.", "Make sure the child has eaten and had water."], doctor: ["Numbness or tingling keeps coming back, or lasts more than a day.", "It comes with weakness or pain, or after an injury."], urgent: ["Sudden numbness or weakness on one side of the face or body, trouble speaking, or a drooping face.", "After a fall or a blow to the head or neck.", "With trouble breathing, or swelling of the lips or face."] },
    hi: { title: "सुन्नपन या झुनझुनी", now: ["अक्सर यह हाथ या पैर पर बैठने/सोने से होता है। हिलाने-झटकने से कुछ मिनट में ठीक हो जाता है।", "कुछ कसा तो नहीं — जूते, रबर बैंड, पट्टी या प्लास्टर देखें।", "देखें कि बच्चे ने खाना खाया है और पानी पिया है।"], doctor: ["सुन्नपन या झुनझुनी बार-बार हो, या एक दिन से ज़्यादा रहे।", "इसके साथ कमज़ोरी या दर्द हो, या चोट के बाद हो।"], urgent: ["चेहरे या शरीर के एक तरफ़ अचानक सुन्नपन या कमज़ोरी, बोलने में दिक्कत, या चेहरा लटकना।", "गिरने या सिर/गर्दन पर चोट के बाद।", "साँस में दिक्कत, या होंठ/चेहरे पर सूजन के साथ।"] },
  },
  {
    key: "rash",
    words: /rash|itch|hives|allerg|khujli|खुजली|दाने|एलर्जी|चकत्ते/i,
    en: { title: "Rash, itching or allergy", now: ["Wash the skin gently with water, pat dry, and keep nails short.", "A cool wet cloth and loose cotton clothes ease itching.", "Think of any new food, soap or medicine in the last day."], doctor: ["The rash spreads, blisters, or lasts more than 3 days.", "The rash comes with fever."], urgent: ["Swelling of the lips, tongue or face, trouble breathing or swallowing, or fainting after a food, sting or medicine.", "A rash that does not fade when pressed with a glass."] },
    hi: { title: "दाने, खुजली या एलर्जी", now: ["त्वचा को पानी से धीरे से धोएँ, थपथपाकर सुखाएँ, नाखून छोटे रखें।", "ठंडा गीला कपड़ा और ढीले सूती कपड़े खुजली में आराम देते हैं।", "पिछले दिन कोई नया खाना, साबुन या दवा तो नहीं दी, सोचें।"], doctor: ["दाने फैलें, छाले बनें, या 3 दिन से ज़्यादा रहें।", "दानों के साथ बुखार हो।"], urgent: ["खाना, डंक या दवा के बाद होंठ, जीभ या चेहरे पर सूजन, साँस लेने या निगलने में दिक्कत, या बेहोशी।", "ऐसा दाना जो गिलास से दबाने पर फीका न हो।"] },
  },
  {
    key: "bite",
    words: /bite|\bstings?\b|\bbees?\b|wasp|mosquito|\bdog|snake|scorpion|काट|डंक|कुत्त|साँप|सांप|बिच्छू/i,
    en: { title: "Insect bites, stings and animal bites", now: ["Move away from the insects. Scrape a bee sting out sideways with a card; do not squeeze it.", "Wash with soap and water and hold a cold pack wrapped in cloth for 10 minutes.", "For a dog, cat or monkey bite, wash the wound under running water with soap for 15 minutes."], doctor: ["Any animal bite: see a doctor the same day for rabies vaccine advice.", "Redness or swelling that keeps spreading after 2 days."], urgent: ["Swelling of the face or lips, trouble breathing, or fainting after a sting.", "A snake or scorpion bite: keep the child still and calm and go to hospital now."] },
    hi: { title: "कीड़े का काटना, डंक और जानवर का काटना", now: ["कीड़ों से दूर हटें। मधुमक्खी का डंक कार्ड से बगल की ओर खुरचकर निकालें; दबाएँ नहीं।", "साबुन-पानी से धोएँ और कपड़े में लपेटा ठंडा पैक 10 मिनट रखें।", "कुत्ते, बिल्ली या बंदर के काटने पर घाव को 15 मिनट बहते पानी और साबुन से धोएँ।"], doctor: ["किसी भी जानवर के काटने पर उसी दिन डॉक्टर से रेबीज़ टीके की सलाह लें।", "2 दिन बाद भी लालिमा या सूजन फैलती रहे।"], urgent: ["डंक के बाद चेहरे या होंठ पर सूजन, साँस में दिक्कत, या बेहोशी।", "साँप या बिच्छू का काटना: बच्चे को शांत और स्थिर रखें और तुरंत अस्पताल जाएँ।"] },
  },
  {
    key: "eye",
    words: /\beyes?\b|aankh|आँख|आंख/i,
    en: { title: "Eye injury or something in the eye", now: ["Do not rub. Rinse with clean running water for 10 to 15 minutes, keeping the eye open.", "For a chemical splash, keep rinsing for 20 minutes.", "After a hit to the eye, hold a cold pack wrapped in cloth gently for 10 minutes."], doctor: ["Redness, pain or watering that lasts after rinsing, or sticky discharge.", "Blurred vision that does not clear."], urgent: ["Something stuck in the eye, a cut to the eye, a chemical splash, or sudden loss of vision. Cover the eye lightly and go to hospital."] },
    hi: { title: "आँख में चोट या कुछ चला जाना", now: ["आँख न मलें। आँख खुली रखकर 10–15 मिनट साफ़ बहते पानी से धोएँ।", "केमिकल गिरा हो तो 20 मिनट तक धोते रहें।", "आँख पर चोट लगे तो कपड़े में लपेटा ठंडा पैक 10 मिनट हल्के से रखें।"], doctor: ["धोने के बाद भी लाली, दर्द या पानी आना, या चिपचिपा स्राव।", "धुंधला दिखना जो ठीक न हो।"], urgent: ["आँख में कुछ धँसा हो, आँख कटी हो, केमिकल गिरा हो, या अचानक दिखना बंद हो। आँख हल्के से ढककर अस्पताल जाएँ।"] },
  },
  {
    key: "ear",
    words: /\bears?\b|earache|\bkaan|कान/i,
    en: { title: "Ear pain", now: ["Rest with the head raised. A warm cloth over the ear may ease the pain.", "Do not put oil, ear buds or anything else inside the ear."], doctor: ["Pain for more than 2 days, fever, or fluid coming out of the ear.", "Trouble hearing."], urgent: ["Swelling or redness behind the ear with the ear pushed outwards, or fluid from the ear after a hit to the head."] },
    hi: { title: "कान दर्द", now: ["सिर ऊँचा रखकर आराम कराएँ। कान पर गुनगुना कपड़ा दर्द में आराम दे सकता है।", "कान में तेल, ईयर बड या कुछ भी न डालें।"], doctor: ["2 दिन से ज़्यादा दर्द, बुखार, या कान से पानी/मवाद आना।", "सुनने में दिक्कत।"], urgent: ["कान के पीछे सूजन या लाली और कान बाहर की ओर उभरा हो, या सिर पर चोट के बाद कान से पानी आए।"] },
  },
  {
    key: "tooth",
    words: /tooth|teeth|\bgums?\b|mouth|\bdant|दाँत|दांत|मसूड़|मुँह/i,
    en: { title: "Toothache or mouth injury", now: ["Rinse with warm salt water and floss gently to remove stuck food.", "If a permanent tooth is knocked out, hold it by the top (not the root), keep it in milk, and see a dentist within 1 hour."], doctor: ["Toothache for more than a day, or swelling of the gum or cheek."], urgent: ["Swelling spreading towards the eye or neck, trouble swallowing or breathing, or bleeding that will not stop."] },
    hi: { title: "दाँत दर्द या मुँह की चोट", now: ["गुनगुने नमक-पानी से कुल्ला करें और फँसा खाना धीरे से निकालें।", "पक्का दाँत टूटकर गिर जाए तो उसे ऊपर से पकड़ें (जड़ से नहीं), दूध में रखें, और 1 घंटे के अंदर दंत चिकित्सक को दिखाएँ।"], doctor: ["एक दिन से ज़्यादा दाँत दर्द, या मसूड़े/गाल में सूजन।"], urgent: ["सूजन आँख या गर्दन की ओर फैले, निगलने या साँस में दिक्कत, या खून न रुके।"] },
  },
  {
    key: "faint",
    words: /faint|dizz|chakkar|चक्कर|बेहोश|behosh/i,
    en: { title: "Fainting or dizziness", now: ["Lay the child down and raise the legs. Loosen tight clothing.", "Once awake, give water and something to eat, and help them sit up slowly.", "Check whether a meal was skipped or the child was in the heat for long."], doctor: ["Fainting happens more than once, or happens during exercise."], urgent: ["Does not wake within a minute, has a fit, chest pain or a racing heart, or fainted after a head injury."] },
    hi: { title: "बेहोशी या चक्कर", now: ["बच्चे को लिटाएँ और पैर ऊपर उठाएँ। कसे कपड़े ढीले करें।", "होश आने पर पानी और कुछ खाने को दें, धीरे से बैठाएँ।", "देखें कि खाना छूटा तो नहीं या बच्चा देर तक धूप में तो नहीं था।"], doctor: ["एक से ज़्यादा बार बेहोशी, या खेल/व्यायाम के दौरान बेहोशी।"], urgent: ["एक मिनट में होश न आए, दौरा पड़े, सीने में दर्द या धड़कन बहुत तेज़ हो, या सिर की चोट के बाद बेहोशी।"] },
  },
  {
    key: "asthma",
    words: /asthma|wheez|breath|inhaler|\bsaans|साँस|सांस|दमा/i,
    en: { title: "Asthma, wheezing or breathing trouble", now: ["Sit the child upright and stay calm with them.", "If the child has a reliever inhaler from their doctor, help them use it as the doctor advised.", "Move away from smoke, dust or cold air."], doctor: ["The reliever is needed more often than usual, or there is a cough at night."], urgent: ["Breathing very hard or fast, cannot speak in full sentences, lips turning blue, or the reliever does not help. Call 112."] },
    hi: { title: "दमा, सीटी जैसी साँस या साँस में दिक्कत", now: ["बच्चे को सीधा बैठाएँ और उसके साथ शांत रहें।", "अगर डॉक्टर ने रिलीवर इनहेलर दिया है, तो डॉक्टर के बताए तरीके से लेने में मदद करें।", "धुएँ, धूल या ठंडी हवा से दूर ले जाएँ।"], doctor: ["रिलीवर की ज़रूरत सामान्य से ज़्यादा हो, या रात में खाँसी हो।"], urgent: ["बहुत तेज़ या कठिन साँस, पूरा वाक्य न बोल पाए, होंठ नीले हों, या रिलीवर से आराम न मिले। 112 पर कॉल करें।"] },
  },
  {
    key: "heat",
    words: /\bheat|sun ?stroke|\bloo\b|dehydrat|लू|गर्मी/i,
    en: { title: "Heat exhaustion", now: ["Move to a cool, shaded place and loosen clothing.", "Give cool water or ORS in small sips. Wet the skin with cool water and fan."], doctor: ["Headache, tiredness or cramps that do not settle after an hour of rest."], urgent: ["Hot dry skin, confusion, fainting, a fit, or vomiting and unable to drink. Call 112."] },
    hi: { title: "लू या गर्मी से थकावट", now: ["ठंडी, छायादार जगह पर ले जाएँ और कपड़े ढीले करें।", "ठंडा पानी या ORS छोटे घूँट में दें। त्वचा को ठंडे पानी से गीला करें और हवा करें।"], doctor: ["एक घंटे आराम के बाद भी सिरदर्द, थकान या ऐंठन ठीक न हो।"], urgent: ["गर्म सूखी त्वचा, भ्रम, बेहोशी, दौरा, या उल्टी और कुछ पी न पाए। 112 पर कॉल करें।"] },
  },
  {
    key: "worry",
    words: /stress|worr|anxi|\bsad\b|depress|\bmood|panic|tension|\bexams?\b|bully|डर|चिंता|तनाव|उदास/i,
    en: { title: "Stress, worry or low mood", now: ["Listen calmly without judging. Let the child know that feelings are normal and talking helps.", "Keep sleep, meals, play and screen time regular.", "The school counsellor can meet your child. Ask the medical room or the class teacher."], doctor: ["Low mood, poor sleep or not eating lasts more than 2 weeks, or the child stops going to school or meeting friends."], urgent: ["Any talk of self-harm or not wanting to live: stay with the child and call 112, or Tele-MANAS 14416 (free, 24 hours)."] },
    hi: { title: "तनाव, चिंता या उदासी", now: ["शांति से, बिना टोके सुनें। बच्चे को बताएँ कि ऐसी भावनाएँ सामान्य हैं और बात करने से मदद मिलती है।", "नींद, खाना, खेल और स्क्रीन का समय नियमित रखें।", "स्कूल काउंसलर बच्चे से मिल सकते हैं। मेडिकल रूम या कक्षा शिक्षक से पूछें।"], doctor: ["2 हफ़्ते से ज़्यादा उदासी, कम नींद या खाना न खाना, या बच्चा स्कूल जाना या दोस्तों से मिलना छोड़ दे।"], urgent: ["खुद को नुकसान पहुँचाने या जीना न चाहने की कोई भी बात: बच्चे के साथ रहें और 112 या टेली-मानस 14416 (मुफ़्त, 24 घंटे) पर कॉल करें।"] },
  },
  {
    key: "period",
    words: /period|menstru|cramp|माहवारी|पीरियड|मासिक/i,
    en: { title: "Period pain", now: ["A warm water bottle on the lower tummy, rest, and plenty of water.", "Gentle walking or stretching can help."], doctor: ["Pain that stops daily activities, very heavy bleeding, or very irregular periods."], urgent: ["Severe pain with fever or fainting, or very heavy bleeding with dizziness."] },
    hi: { title: "माहवारी का दर्द", now: ["पेट के निचले हिस्से पर गर्म पानी की बोतल, आराम और खूब पानी।", "हल्का टहलना या स्ट्रेचिंग मदद कर सकती है।"], doctor: ["दर्द से रोज़ के काम रुक जाएँ, बहुत ज़्यादा खून आए, या माहवारी बहुत अनियमित हो।"], urgent: ["बुखार या बेहोशी के साथ तेज़ दर्द, या चक्कर के साथ बहुत ज़्यादा खून।"] },
  },
];

function readTemp(text: string) {
  const match = text.match(/(\d{2,3}(?:\.\d)?)\s*(°?\s*[fc])?/i);
  if (!match) return null;
  const value = Number(match[1]);
  const unit = (match[2] || "").toLowerCase();
  if (unit.includes("c") || (value >= 34 && value <= 43)) return { f: value * 9 / 5 + 32, c: value };
  if (value >= 93 && value <= 110) return { f: value, c: (value - 32) * 5 / 9 };
  return null;
}

/** "My child has fever 101, what do I do before the doctor?" Information only, never a diagnosis. */
export function HealthHelper({ lang }: { lang: Lang }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [ai, setAi] = useState<AiAnswer | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "done" | "unavailable" | "busy">("idle");
  const hi = lang === "hi";
  function askAi(value: string) {
    setAi(null);
    if (!AI_ON) return;
    if (value.length < 3) {
      setAiState("idle");
      return;
    }
    setAiState("loading");
    void askHealthAi({ data: { question: value, lang } })
      .then((reply) => {
        if (reply.answer) {
          setAi(reply.answer);
          setAiState("done");
        } else setAiState(reply.busy ? "busy" : "unavailable");
      })
      .catch(() => setAiState("unavailable"));
  }
  const matches = asked ? GUIDES.filter((guide) => guide.words.test(asked)) : [];
  const temp = asked ? readTemp(asked) : null;
  const high = temp && temp.f >= 104;
  return (
    <section className="helper-box">
      <p className="helper-disclaimer">
        {hi
          ? "केवल सामान्य जानकारी। यह निदान या डॉक्टर की सलाह नहीं है। आपातकाल में 112 (एम्बुलेंस 108) पर कॉल करें।"
          : "General information only. This is not a diagnosis or a doctor's advice. In an emergency call 112 (ambulance 108)."}
      </p>
      <form
        className="helper-ask"
        onSubmit={(event) => {
          event.preventDefault();
          setAsked(question.trim());
          askAi(question.trim());
        }}
      >
        <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={hi ? "जैसे: बच्चे को 101 बुखार है, डॉक्टर से पहले क्या करें?" : "For example: my child has fever 101, what to do before the doctor?"} />
        <button type="submit">{hi ? "पूछें" : "Ask"}</button>
      </form>
      <div className="helper-chips">
        {GUIDES.slice(0, 6).map((guide) => (
          <button key={guide.key} type="button" onClick={() => { setQuestion(guide[lang].title); setAsked(guide[lang].title); setAi(null); setAiState("idle"); }}>
            {guide[lang].title}
          </button>
        ))}
      </div>
      {asked && temp ? (
        <p className={`helper-temp ${high ? "is-high" : ""}`}>
          {hi ? "तापमान" : "Temperature"} {temp.f.toFixed(1)}°F / {temp.c.toFixed(1)}°C.{" "}
          {high ? (hi ? "यह बहुत ज़्यादा है। आज ही डॉक्टर को दिखाएँ।" : "That is high. See a doctor today.") : temp.f >= 100.4 ? (hi ? "यह बुखार है।" : "That is a fever.") : hi ? "यह बुखार की सीमा से नीचे है।" : "That is below the fever line (100.4°F / 38°C)."}
        </p>
      ) : null}
      {aiState === "loading" ? (
        <p className="ai-thinking" role="status"><span className="ai-dot" /><span className="ai-dot" /><span className="ai-dot" /> {hi ? "AI सहायक उत्तर लिख रहा है…" : "The AI helper is writing an answer…"}</p>
      ) : null}
      {aiState === "busy" ? <p className="text-sm">{hi ? "बहुत सारे प्रश्न। कुछ मिनट बाद फिर पूछें।" : "Too many questions. Please try again in a few minutes."}</p> : null}
      {ai && ai.offTopic ? <p className="text-sm">{hi ? "यह सहायक केवल बच्चों के स्वास्थ्य के प्रश्नों का उत्तर देता है।" : "This helper only answers questions about a child's health."}</p> : null}
      {ai && !ai.offTopic ? (
        <article className="helper-card ai-card" aria-live="polite">
          <p className="ai-badge">✨ {hi ? "AI सहायक · सामान्य जानकारी, निदान नहीं" : "AI helper · general information, not a diagnosis"}</p>
          {ai.summary ? <p className="mt-2 font-semibold">{ai.summary}</p> : null}
          {ai.now.length ? (
            <>
              <p className="helper-h">{hi ? "अभी क्या करें" : "What you can do now"}</p>
              <ul>{ai.now.map((line) => <li key={line}>{line}</li>)}</ul>
            </>
          ) : null}
          {ai.doctor.length ? (
            <>
              <p className="helper-h">{hi ? "जल्द डॉक्टर को दिखाएँ अगर" : "See a doctor soon if"}</p>
              <ul>{ai.doctor.map((line) => <li key={line}>{line}</li>)}</ul>
            </>
          ) : null}
          {ai.urgent.length ? (
            <>
              <p className="helper-h helper-urgent">{hi ? "तुरंत अस्पताल जाएँ / 112 पर कॉल करें अगर" : "Go to hospital now / call 112 if"}</p>
              <ul>{ai.urgent.map((line) => <li key={line}>{line}</li>)}</ul>
            </>
          ) : null}
          <p className="ai-foot">{hi ? "AI गलती कर सकता है। संदेह हो तो डॉक्टर या स्कूल मेडिकल रूम से बात करें।" : "AI can make mistakes. If in doubt, speak to a doctor or the school medical room."}</p>
        </article>
      ) : null}
      {asked && !matches.length && (aiState === "unavailable" || aiState === "idle") ? <p className="text-sm">{hi ? "इस पर हमारे पास जानकारी नहीं है। कृपया अपने डॉक्टर से बात करें।" : "We do not have information on that. Please speak to your doctor."}</p> : null}
      {matches.length && ai && !ai.offTopic ? <p className="ai-guide-label">{hi ? "स्कूल की गाइड से" : "From the school's own guide"}</p> : null}
      {matches.map((guide) => {
        const g = guide[lang];
        return (
          <article key={guide.key} className="helper-card">
            <h4>{g.title}</h4>
            <p className="helper-h">{hi ? "अभी क्या करें" : "What you can do now"}</p>
            <ul>{g.now.map((line) => <li key={line}>{line}</li>)}</ul>
            <p className="helper-h">{hi ? "जल्द डॉक्टर को दिखाएँ अगर" : "See a doctor soon if"}</p>
            <ul>{g.doctor.map((line) => <li key={line}>{line}</li>)}</ul>
            <p className="helper-h helper-urgent">{hi ? "तुरंत अस्पताल जाएँ / 112 पर कॉल करें अगर" : "Go to hospital now / call 112 if"}</p>
            <ul>{g.urgent.map((line) => <li key={line}>{line}</li>)}</ul>
          </article>
        );
      })}
    </section>
  );
}
