import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { bandColor, say, TabGlyph, term } from "@/components/parent-panel";
import { LiveLine } from "@/components/live-line";
import { openNotices } from "@/lib/shis/desk";

/*
 * The portal preview. It is built from the same pieces, colours and wording as the
 * real parent portal (parent-panel.tsx), but every value is a sample and nothing is saved.
 * Its Appearance and Language choices change only the preview.
 */

type Lang = "en" | "hi";
type Step = "login" | "child" | "logs" | "class" | "feedback" | "customise";

const STEPS: Step[] = ["login", "child", "logs", "class", "feedback"];

const ACKS = [
  ["seen", "seen"],
  ["contacted_school", "contacted"],
  ["call", "call"],
] as const;

const SAMPLE = {
  name: "abc",
  admissionNumber: "100001",
  class: "9",
  section: "A",
  gender: "Female",
  dateOfBirth: "01-01-2012",
  bloodGroup: "O+",
  heightCm: 150,
  weightKg: 45,
  bmi: "20.0",
};

const CLASSES = [
  { classKey: "7B", distinct3d: 5, classSize: 28, band: "medium" },
  { classKey: "9A", distinct3d: 2, classSize: 25, band: "low" },
  { classKey: "5C", distinct3d: 1, classSize: 24, band: "low" },
];

const NOTES: Record<Step, string> = {
  login: "Preview • login. There is one login for a parent and for the medical desk. The first box is the ID. Capital letters are accepted. The second box is the password, and that one must match exactly. A red line appears if either is wrong, and the record stays closed. Your child’s real ID and password open your real portal. For the sample, type abc and abc.",
  child: "Preview • my child. This is your child’s page. The green bar shows the name, class, and ID. You can note an allergy, say whether medicine may be given, tell the medical room how your child feels, or mark that your child is away today. Below are the photo and the details the school holds. abc is a sample, not a student.",
  logs: "Preview • logs. The heading of each visit is the ID and the date. The arrow opens the rest. An Alert means the medical room approved a notice for you. You may reply Seen, Contacted school, or Call, and you may write your own reply. A visit without an alert is still listed. This is not a diagnosis.",
  class: "Preview • class. This ring is your child’s class over the last 3 days. The percent is how many students logged a symptom, not a mark for your child. Green means usual. Amber means the medical room may look again. Red means more students were seen than usual. All classes compares every class. This is a pattern only, not a diagnosis.",
  feedback: "Preview • feedback. 1 is hard and 5 is easy. A written comment is optional. Send feedback saves it on the real portal. This sample does not.",
  customise: "Preview • customise. The gear at the bottom of the side list opens Appearance and Language. The chosen option has a border. In this preview the choice changes only the preview. Home returns to the front page. Sign out asks you to confirm.",
};

function Gear() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
    </svg>
  );
}

export function ParentGuide() {
  const [step, setStep] = useState<Step>("login");
  const [siteDark, setSiteDark] = useState(false);
  const [previewDark, setPreviewDark] = useState<boolean | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [help, setHelp] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);

  const [loginId, setLoginId] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const navigate = useNavigate();

  const [ack, setAck] = useState<string>("none");
  const [replyDraft, setReplyDraft] = useState("");
  const [reply, setReply] = useState("");
  const [classView, setClassView] = useState<"mine" | "all">("mine");
  const [ease, setEase] = useState<number | null>(null);
  const [easeNote, setEaseNote] = useState("");
  const [easeSent, setEaseSent] = useState(false);
  const [allergy, setAllergy] = useState("");
  const [medicine, setMedicine] = useState<"allow" | "do_not_give" | "">("");
  const [careNote, setCareNote] = useState("");
  const [away, setAway] = useState(false);

  useEffect(() => {
    const sync = () => setSiteDark(document.documentElement.classList.contains("lg-site-dark"));
    sync();
    setLang(localStorage.getItem("shis-lang") === "hi" ? "hi" : "en");
    window.addEventListener("shis-prefs", sync);
    return () => window.removeEventListener("shis-prefs", sync);
  }, []);

  const dark = previewDark ?? siteDark;
  const hi = lang === "hi";
  const alerts = ack === "none" ? 1 : 0;
  const seen = 2;
  const size = 25;
  const pct = Math.round((seen / size) * 100);
  const color = bandColor("low");

  const sideItem = (on: boolean) =>
    `flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${on ? "bg-[#1e4d3a] text-[#f6f3ea]" : "text-[#16382c] hover:bg-white/70"}`;
  const pick = (on: boolean) => `rounded-lg border-2 px-2 py-1.5 font-semibold ${on ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70"}`;
  const stepLabel = (id: Step) =>
    id === "child" ? say(lang, "myChild") : id === "logs" ? say(lang, "logs") : id === "class" ? say(lang, "classTab") : id === "feedback" ? say(lang, "feedback") : id === "login" ? (hi ? "लॉग इन" : "Login") : hi ? "सेटिंग" : "Customise";

  const wrong = hi ? "पहचान या पासवर्ड सही नहीं है।" : "That ID or password is not correct.";
  const onLogin = async (event: FormEvent) => {
    event.preventDefault();
    const id = loginId.trim();
    const pin = loginPw.trim();
    // The sample keeps working.
    if (id.toLowerCase() === "abc" && loginPw === "abc") {
      setLoginError("");
      setStep("logs");
      return;
    }
    // A real parent ID and password open the real parent portal.
    if (!/^\d{6}$/.test(id) || !/^\d{4}$/.test(pin)) {
      setLoginError(wrong);
      return;
    }
    setLoginBusy(true);
    setLoginError("");
    try {
      const opened = (await openNotices({ data: { studentSchoolId: id, code: pin, at: Date.now() } })) as { child?: { name?: string }; needCheck?: boolean };
      if (opened.needCheck) {
        // Too many wrong tries: the real sign-in page asks the quick question.
        sessionStorage.setItem("shis-prefill-id", id);
        void navigate({ to: "/login", search: { role: "parent" } as never });
        return;
      }
      if (!opened.child?.name) throw new Error("no");
      sessionStorage.setItem("shis-parent-id", id);
      sessionStorage.setItem("shis-parent-code", pin);
      sessionStorage.removeItem("shis-staff");
      void navigate({ to: "/login" });
    } catch (err) {
      const text = err instanceof Error ? err.message : "";
      setLoginError(/wait/i.test(text) ? text : wrong);
    } finally {
      setLoginBusy(false);
    }
  };

  return (
    <div className={`lg-app flex h-full min-h-0 flex-col overflow-hidden ${siteDark ? "text-[#f6f3ea]" : ""}`}>
      <h1 className={`px-4 pt-3 text-center font-display text-2xl font-medium underline sm:text-3xl ${siteDark ? "text-[#f6f3ea]" : "text-[#1e4d3a]"}`}>PORTAL PREVIEW</h1>
      <div className={`guide-frame lg-app flex min-h-0 flex-1 ${dark ? "guide-dark lg-app-dark" : "guide-light text-[#16382c]"}`}>
        <aside className="shis-rail lg-glass m-2 flex shrink-0 flex-col overflow-y-auto overflow-x-hidden rounded-[1.4rem]">
          <div className="shis-rail-brand flex-col gap-1 border-b border-white/40 px-3 py-3">
            <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
            <img src="/care360-logo.png" alt="Care360" />
            <p className="text-sm font-semibold text-[#1e4d3a]">SHIS</p>
          </div>
          <nav className="grid gap-1 px-2 py-2">
            {STEPS.map((id) => (
              <button key={id} type="button" onClick={() => setStep(id)} className={sideItem(step === id)} aria-label={stepLabel(id)}>
                {id === "login" ? (
                  <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
                  </svg>
                ) : (
                  <TabGlyph name={id as "child" | "logs" | "class" | "feedback"} />
                )}
                <span className="shis-rail-label truncate">{stepLabel(id)}</span>
              </button>
            ))}
          </nav>
          <div className="mt-auto grid gap-1 border-t border-white/40 p-2">
            <details
              className="shis-rail-block group rounded-xl"
              onToggle={(event) => {
                if ((event.currentTarget as HTMLDetailsElement).open) setStep("customise");
              }}
            >
              <summary className={`flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${step === "customise" ? "bg-[#1e4d3a] text-[#f6f3ea]" : "text-[#16382c]"}`} aria-label={stepLabel("customise")}>
                <Gear />
                <svg viewBox="0 0 24 24" className="size-4 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </summary>
              <div className="grid gap-2 px-2 pb-2 text-xs">
                <p className="font-semibold">{say(lang, "appearance")}</p>
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => setPreviewDark(false)} className={pick(!dark)}>{say(lang, "light")}</button>
                  <button type="button" onClick={() => setPreviewDark(true)} className={pick(dark)}>{say(lang, "dark")}</button>
                </div>
                <p className="font-semibold">{say(lang, "language")}</p>
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => setLang("en")} className={pick(!hi)}>English</button>
                  <button type="button" onClick={() => setLang("hi")} className={pick(hi)}>हिन्दी</button>
                </div>
              </div>
            </details>
            <Link to="/" className={sideItem(false)}>
              <TabGlyph name="home" />
              <span className="shis-rail-label">{hi ? "होम" : "Home"}</span>
            </Link>
            <button type="button" onClick={() => setConfirmOut(true)} className={sideItem(false)}>
              <TabGlyph name="out" />
              <span className="shis-rail-label truncate">{say(lang, "signOut")}</span>
            </button>
          </div>
        </aside>

        {step === "login" ? (
          <section className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto p-4">
            <form onSubmit={(event) => void onLogin(event)} className="lg-glass w-full max-w-md rounded-[2rem] p-6 sm:p-8">
              <p className="text-2xl font-semibold text-[#16382c]">
                <LiveLine text={hi ? "अभिभावक प्रवेश" : "Parent sign in"} />
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {hi ? "बच्चे का 6 अंकों का प्रवेश संख्या और अभिभावक पासवर्ड डालें।" : "Use your child’s 6-digit admission number and the parent password."}
              </p>
              <label className="mt-6 block text-sm font-semibold text-slate-700">
                {hi ? "पहचान" : "ID"}
                <input
                  value={loginId}
                  onChange={(event) => {
                    setLoginId(event.target.value);
                    setLoginError("");
                  }}
                  placeholder={hi ? "6 अंकों की प्रवेश संख्या, या abc" : "6-digit admission number, or abc"}
                  autoComplete="username"
                  inputMode="text"
                  aria-label="ID"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base outline-none ring-[#1e4d3a] focus:ring-2"
                />
              </label>
              <label className="mt-4 block text-sm font-semibold text-slate-700">
                {hi ? "पासवर्ड" : "Password"}
                <span className="relative mt-1 block">
                  <input
                    value={loginPw}
                    onChange={(event) => {
                      setLoginPw(event.target.value);
                      setLoginError("");
                    }}
                    type={showPass ? "text" : "password"}
                    placeholder={hi ? "पासवर्ड" : "Password"}
                    autoComplete="current-password"
                    aria-label="Password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-14 text-base outline-none ring-[#1e4d3a] focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((open) => !open)}
                    aria-label={showPass ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-[#1e4d3a]"
                  >
                    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      {showPass ? (
                        <>
                          <path d="M3 3l18 18" />
                          <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                          <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 9.3 3.1 11 7-1 2.3-2.8 4.3-5 5.7" />
                          <path d="M6.1 6.1C4.2 7.4 2.7 9.1 1 12c1.7 3.9 6 7 11 7 1.2 0 2.3-.2 3.4-.5" />
                        </>
                      ) : (
                        <>
                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                </span>
              </label>
              {loginError ? (
                <div className="mt-4" role="alert">
                  <div className="h-1 w-full rounded-full bg-red-600" />
                  <p className="mt-2 text-sm font-semibold text-red-600">{loginError}</p>
                </div>
              ) : null}
              <button type="submit" disabled={loginBusy} className="lg-pill mt-6 w-full py-3.5 text-base font-semibold">{loginBusy ? (hi ? "खुल रहा है…" : "Opening…") : "Login"}</button>
              <p className="mt-4 text-center text-xs text-slate-500">
                {hi
                  ? "अपने बच्चे की प्रवेश संख्या और पासवर्ड से असली पोर्टल खुलता है। केवल देखने के लिए abc और abc लिखें। यह निदान नहीं है।"
                  : "Your child’s admission number and password open your real portal. To look around with a sample, type abc and abc. Not a diagnosis."}
              </p>
            </form>
          </section>
        ) : (
          <section className="lg-glass my-2 mr-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[1.75rem]">
            <header className="bg-[#1e4d3a] px-4 py-3 text-white">
              <p className="text-lg font-semibold">{SAMPLE.name}</p>
              <p className="text-sm text-white/90">
                {say(lang, "class")} {SAMPLE.class}
                {SAMPLE.section} · {SAMPLE.admissionNumber}
              </p>
            </header>
            <button
              type="button"
              onClick={() => setStep("logs")}
              className={`px-4 py-2 text-left text-sm font-semibold ${alerts ? "bg-rose-100 text-rose-900" : "bg-[#e7f0ea] text-[#1e4d3a]"}`}
            >
              {alerts ? `${alerts} ${say(lang, "newNotice")}` : say(lang, "noNew")}
            </button>
            <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3">
              {step === "customise" ? (
                <div className="dm-card grid gap-2 rounded-2xl bg-white px-4 py-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    <Gear /> {say(lang, "appearance")} · {say(lang, "language")}
                  </p>
                  <p>
                    {hi
                      ? "साइड सूची में नीचे गियर खोला गया है। हल्का या गहरा, और English या हिन्दी चुनें। यहाँ चुनाव केवल इस पूर्वावलोकन को बदलता है।"
                      : "The gear at the bottom of the side list is open. Choose Light or Dark, and English or हिन्दी. Here the choice changes only this preview."}
                  </p>
                </div>
              ) : null}

              {step === "child" ? (
                <div className="grid gap-3">
                  <div className="dm-card grid gap-2 rounded-2xl bg-amber-50 px-3 py-3 text-sm">
                    <p><span className="font-semibold">{say(lang, "allergy")}: </span>{allergy || say(lang, "noneRecorded")}</p>
                    <p><span className="font-semibold">{say(lang, "known")}: </span>{say(lang, "noneRecorded")}</p>
                    <p><span className="font-semibold">{say(lang, "phone")}: </span>{say(lang, "notRecorded")}</p>
                    <p><span className="font-semibold">{say(lang, "medicine")}: </span>{medicine === "allow" ? say(lang, "mayGive") : medicine === "do_not_give" ? say(lang, "doNotGive") : say(lang, "notSet")}</p>
                    <label className="grid gap-1 text-xs font-semibold">
                      {say(lang, "allergy")}
                      <input
                        value={allergy}
                        onChange={(event) => {
                          setAllergy(event.target.value);
                          setCareNote("");
                        }}
                        className="rounded-lg border border-[#1e4d3a]/20 bg-white px-2 py-1.5 text-sm text-[#12211c]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setMedicine("allow")} className={`rounded-xl py-2 text-xs font-bold ${medicine === "allow" ? "bg-[#1e4d3a] text-white" : "bg-white text-[#1e4d3a]"}`}>{say(lang, "mayGive")}</button>
                      <button type="button" onClick={() => setMedicine("do_not_give")} className={`rounded-xl py-2 text-xs font-bold ${medicine === "do_not_give" ? "bg-[#1e4d3a] text-white" : "bg-white text-[#1e4d3a]"}`}>{say(lang, "doNotGive")}</button>
                    </div>
                    <button type="button" onClick={() => setCareNote(hi ? "सहेजा गया। यह नमूना इसे रखता नहीं।" : "Saved. This sample does not keep it.")} className="rounded-xl bg-[#1e4d3a] py-2 text-xs font-bold text-white">{say(lang, "saveCare")}</button>
                    {careNote ? <p role="status" className="text-xs font-semibold">✓ {careNote}</p> : null}
                  </div>
                  <div className="dm-card grid gap-2 rounded-2xl bg-white px-3 py-3">
                    <p className="text-sm font-semibold">{say(lang, "tellRoom")}</p>
                    <div className="flex flex-wrap gap-2">
                      {["Headache", "Cough", "Stomach ache", "Tired", "Other"].map((feeling) => (
                        <button key={feeling} type="button" onClick={() => setCareNote(say(lang, "tellSent"))} className="rounded-full bg-[#f6f3ea] px-3 py-1.5 text-xs font-semibold text-[#1e4d3a]">
                          {term(lang, feeling)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button type="button" className="rounded-xl border border-[#1e4d3a] px-3 py-2 text-sm font-semibold text-[#1e4d3a]">{say(lang, "download")}</button>
                  <button type="button" onClick={() => setAway((value) => !value)} className="rounded-xl bg-[#f6f3ea] px-3 py-2 text-sm font-semibold text-[#1e4d3a]">
                    {away ? say(lang, "awayUndo") : say(lang, "away")}
                  </button>
                  {away ? <p role="status" className="text-xs font-semibold">✓ {say(lang, "awaySaved")}</p> : null}
                  <div className="grid h-28 place-items-center rounded-2xl bg-fuchsia-100 text-4xl font-bold text-fuchsia-700">{SAMPLE.name.slice(0, 1)}</div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {[
                      [say(lang, "class"), SAMPLE.class],
                      [say(lang, "section"), SAMPLE.section],
                      [say(lang, "phone"), say(lang, "notRecorded")],
                      [say(lang, "gender"), term(lang, SAMPLE.gender)],
                      [say(lang, "born"), SAMPLE.dateOfBirth],
                      [say(lang, "blood"), SAMPLE.bloodGroup],
                      [say(lang, "height"), `${SAMPLE.heightCm} cm`],
                      [say(lang, "weight"), `${SAMPLE.weightKg} kg`],
                      ["BMI", SAMPLE.bmi],
                    ].map(([label, value]) => (
                      <p key={label} className="dm-card rounded-2xl bg-sky-100 px-3 py-2">
                        <span className="block text-xs font-bold text-sky-700">{label}</span>
                        {value}
                      </p>
                    ))}
                  </div>
                  <p className="dm-card rounded-2xl bg-amber-50 px-3 py-2 text-sm">
                    <span className="block text-xs font-semibold text-amber-700">{say(lang, "known")}</span>
                    {say(lang, "noneRecorded")}
                  </p>
                </div>
              ) : null}

              {step === "logs" ? (
                <div className="shis-logs grid gap-2">
                  {alerts ? (
                    <p className="dm-card rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                      {say(lang, "asked")} {say(lang, "oneVisit")}.
                    </p>
                  ) : null}
                  <div className="shis-log-list">
                  <details open className={`shis-log group ${alerts ? "is-unread" : ""}`}>
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                      <span className="text-sm text-sky-600 transition group-open:rotate-90">▸</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-sky-950">{hi ? "गुरु, 12 नव॰, 10:30 am" : "Thu, 12 Nov, 10:30 am"}</span>
                        <span className="block truncate text-xs text-slate-500">{term(lang, "Headache")}</span>
                      </span>
                      <span className="ml-auto shrink-0 rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">{say(lang, "alert")}</span>
                    </summary>
                    <div className="grid gap-1 border-t border-slate-100 px-4 py-3 text-sm">
                      <p>{say(lang, "symptoms")} — {term(lang, "Headache")}</p>
                      <p>{say(lang, "injuries")} — {say(lang, "none")}</p>
                      <p>{say(lang, "temperature")} — 37.0 °C / 98.6 °F</p>
                      <p>{say(lang, "note")} — {term(lang, "Must see a doctor")}</p>
                      <p>{say(lang, "message")} — {hi ? "कृपया अपने बच्चे को ले जाएँ।" : "Please collect your child."}</p>
                      <p>{hi ? "मेडिकल रूम ने 12/11/2026, 10:35 am को स्वीकृत किया।" : "Approved by Medical room at 12/11/2026, 10:35:00 am."}</p>
                      <div className="mt-2 grid gap-2">
                        <div className="grid grid-cols-3 gap-2">
                          {ACKS.map(([id, key]) => (
                            <button key={id} type="button" onClick={() => setAck(id)} className={`rounded-xl py-2 text-xs font-bold ${ack === id ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}>
                              {say(lang, key)}
                            </button>
                          ))}
                        </div>
                        <textarea value={replyDraft} onChange={(event) => setReplyDraft(event.target.value)} rows={2} placeholder={say(lang, "replyHint")} className="rounded-xl border border-[#1e4d3a]/20 px-3 py-2 text-sm" />
                        <button
                          type="button"
                          onClick={() => {
                            setReply(replyDraft.trim() || say(lang, "seen"));
                            setAck("responded");
                          }}
                          className="rounded-xl bg-[#1e4d3a] py-2 text-xs font-bold text-white"
                        >
                          {say(lang, "sendReply")}
                        </button>
                        {reply ? <p className="text-xs">{say(lang, "yourReply")} — {reply}</p> : null}
                      </div>
                    </div>
                  </details>
                  <details className="shis-log group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                      <span className="text-sm text-sky-600 transition group-open:rotate-90">▸</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-sky-950">{hi ? "मंगल, 10 नव॰, 9:15 am" : "Tue, 10 Nov, 9:15 am"}</span>
                        <span className="block truncate text-xs text-slate-500">{term(lang, "Cough")}</span>
                      </span>
                    </summary>
                    <div className="grid gap-1 border-t border-slate-100 px-4 py-3 text-sm">
                      <p>{say(lang, "symptoms")} — {term(lang, "Cough")}</p>
                      <p>{say(lang, "injuries")} — {say(lang, "none")}</p>
                      <p>{say(lang, "temperature")} — 36.8 °C / 98.2 °F</p>
                      <p>{say(lang, "note")} — {term(lang, "Provided medicine and in school")}</p>
                      <p className="mt-2 text-xs text-slate-500">{say(lang, "noNotice")}</p>
                    </div>
                  </details>
                  </div>
                </div>
              ) : null}

              {step === "class" ? (
                <div className="grid min-w-0 gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setClassView("mine")} className={`rounded-xl py-2 text-sm font-semibold ${classView === "mine" ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}>{say(lang, "yourClass")}</button>
                    <button type="button" onClick={() => setClassView("all")} className={`rounded-xl py-2 text-sm font-semibold ${classView === "all" ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}>{say(lang, "allClasses")}</button>
                  </div>
                  {classView === "all" ? (
                    <div className="grid gap-2">
                      <p className="text-sm">{say(lang, "disclaimer")}</p>
                      {CLASSES.map((item, index) => {
                        const share = Math.round((item.distinct3d / item.classSize) * 100);
                        const mine = item.classKey === "9A";
                        return (
                          <div key={item.classKey} className={`rounded-2xl bg-white px-3 py-2 text-[#12211c] ${mine ? "ring-2 ring-[#1e4d3a]" : ""}`}>
                            <p className="flex items-center justify-between text-sm font-semibold">
                              <span>{item.classKey}{mine ? ` · ${say(lang, "yourClass")}` : ""}</span>
                              {index === 0 ? <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">{say(lang, "mostSeen")}</span> : null}
                            </p>
                            <p className="text-xs">{item.distinct3d} / {item.classSize}</p>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
                              <div className="h-full rounded-full" style={{ width: `${Math.max(share, 8)}%`, background: bandColor(item.band) }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">9A {say(lang, "usual")}</p>
                      <div className="mx-auto grid size-28 place-items-center rounded-full" style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #e2e8f0 0)` }}>
                        <div className="grid size-20 place-items-center rounded-full bg-white text-center text-[#16382c]">
                          <span>
                            <span className="block text-xl font-bold text-[#16382c]">{pct}%</span>
                            <span className="text-xs text-[#3d5c4a]">{say(lang, "seenWord")}</span>
                          </span>
                        </div>
                      </div>
                      <p className="text-center text-xl font-bold" style={{ color }}>{term(lang, "Normal")}</p>
                      <p className="text-center text-sm">{hi ? `${size} में से ${seen} विद्यार्थियों ने लक्षण दर्ज कराए।` : `${seen} of ${size} students logged a symptom.`}</p>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 8)}%`, background: color }} />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold text-white">
                        <p className="rounded-xl bg-emerald-500 py-2">{say(lang, "normal")}</p>
                        <p className="rounded-xl bg-amber-400 py-2 text-amber-950">{say(lang, "review")}</p>
                        <p className="rounded-xl bg-rose-500 py-2">{say(lang, "higher")}</p>
                      </div>
                      <details className="dm-card rounded-xl bg-slate-50 px-3 py-2 text-sm">
                        <summary className="cursor-pointer font-semibold">{say(lang, "why")}</summary>
                        <p className="mt-2">{say(lang, "noRise")}</p>
                        <p className="mt-1 text-xs">{say(lang, "disclaimer")}</p>
                      </details>
                    </>
                  )}
                </div>
              ) : null}

              {step === "feedback" ? (
                <div className="dm-card grid gap-3 rounded-3xl bg-white p-4">
                  <p className="text-sm font-semibold text-sky-950">{say(lang, "easy")}</p>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        className={`rounded-xl py-2 text-sm font-semibold ${ease === score ? "bg-sky-600 text-white" : "bg-sky-100 text-sky-950"}`}
                        onClick={() => {
                          setEase(score);
                          setEaseSent(false);
                        }}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-sky-700">{say(lang, "easyHint")}</p>
                  <textarea
                    value={easeNote}
                    onChange={(event) => {
                      setEaseNote(event.target.value);
                      setEaseSent(false);
                    }}
                    rows={3}
                    maxLength={500}
                    placeholder={say(lang, "comment")}
                    className="w-full rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm"
                  />
                  <button type="button" disabled={!ease || easeSent} className="w-full rounded-xl bg-fuchsia-600 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => setEaseSent(true)}>
                    {easeSent ? say(lang, "sent") : say(lang, "sendFeedback")}
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        )}
      </div>

      {confirmOut ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-[#1c3b2e]/40 p-4">
          <div className="signout-sheet w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <p className="font-display text-2xl text-[#12211c]">{say(lang, "signOutAsk")}</p>
            <p className="mt-2 text-sm text-[#12211c]">
              {say(lang, "signOutBody")} {hi ? "यह नमूना किसी को बाहर नहीं करता।" : "This sample does not sign anyone out."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmOut(false)} className="signout-cancel rounded-full border border-[#1e4d3a] bg-white py-2 text-sm font-semibold text-[#12211c]">
                {say(lang, "cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOut(false);
                  setStep("login");
                  setLoginPw("");
                }}
                className="signout-go rounded-full bg-[#1e4d3a] py-2 text-sm font-semibold"
              >
                {say(lang, "signOut")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="fixed bottom-4 right-4 z-20 flex max-w-sm flex-col items-end">
        {help ? (
          <div className="guide-help mb-2 rounded-2xl border border-[#1e4d3a]/20 bg-[#fffcf7] px-4 py-3 text-sm leading-relaxed text-[#12211c] shadow-lg">
            <p>{NOTES[step]}</p>
            <p className="mt-2 text-xs">Please select an item in the side list to view its purpose.</p>
          </div>
        ) : null}
        <button
          type="button"
          aria-label="Explanation"
          aria-expanded={help}
          onClick={() => setHelp((open) => !open)}
          className="grid size-8 place-items-center rounded-full border border-[#1e4d3a]/25 bg-[#f6f3ea]/80 text-sm text-[#1e4d3a] opacity-70"
        >
          ?
        </button>
      </div>
    </div>
  );
}
