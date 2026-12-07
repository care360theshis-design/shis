import { PrefsMenu } from "@/components/prefs-corner";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TabGlyph } from "@/components/parent-panel";

const REPLIES = ["Seen", "Contacted school", "Call"] as const;

const STEPS = [
  { id: "login", label: "Login" },
  { id: "child", label: "My child" },
  { id: "logs", label: "Logs" },
  { id: "class", label: "Class" },
  { id: "feedback", label: "Feedback" },
  { id: "customise", label: "Customise" },
] as const;

const NOTES = [
  "Preview • login. There is one login for a parent and for the medical desk. The first box is the ID. Capital letters are accepted. The second box is the password, and that one must match exactly. A red line appears if either is wrong, and the record stays closed. After you sign in, Home shows Go to my child, so you do not sign in again. abc is a sample, not a student.",
  "Preview • my child. This is your child’s page. The green bar shows the name, class, and ID. Below that are the photo, class, section, phone, gender, date of birth, blood group, height, weight, BMI, and any known condition. You cannot open another child’s page. abc is a sample, not a student.",
  "Preview • logs. The heading of each visit is the ID and the date. The arrow opens the rest. An Alert means the medical room approved a notice for you. You may reply Seen, Contacted school, or Call, and you may write your own reply if you are unavailable. A visit without an alert is still listed. You are not asked to reply to it. This is not a diagnosis.",
  "Preview • class. This ring is your child’s class over the last 3 days. The percent is how many students logged a symptom, not a mark for your child. Green means usual. Amber means the medical room may look again. Red means more students were seen than usual. Why this colour explains the colour. The medical desk shows the same comparison as a class card, with All classes and a class list in the top bar. You only see your own child’s class. This is a pattern only. It is not a diagnosis and it does not mean there is an outbreak.",
  "Preview • feedback. Feedback is in the side list, above Home. 1 is hard and 5 is easy. A written comment is optional. Send feedback saves it. This sample does not.",
  "Preview • customise. On this record the control is a gear and an arrow at the bottom of the side list, above Home. The arrow opens Appearance and Language as two separate lists. The chosen option has a border. Dark keeps the cards dark and the writing light. Hindi covers the pages, including Sign out. On Home and Login the same gear sits at the bottom left. Home returns to the front page. Sign out asks you to confirm, then closes this record on this phone.",
];

const HI: Record<string, string> = {
  Login: "लॉग इन",
  "My child": "मेरा बच्चा",
  Logs: "रिकॉर्ड",
  Class: "कक्षा",
  Feedback: "राय",
  Customise: "अनुकूलित करें",
  Home: "होम",
  "Sign out": "बाहर निकलें",
  ID: "आईडी",
  Password: "पासवर्ड",
  "Log in": "लॉग इन करें",
  "That ID or password is not correct.": "आईडी या पासवर्ड सही नहीं है।",
  "Try abc and abc.": "आज़माने के लिए abc और abc लिखें।",
  "Appearance and language": "रूप और भाषा",
  Appearance: "रूप",
  Language: "भाषा",
  Light: "हल्का",
  Dark: "गहरा",
  "How easy was this?": "यह कितना आसान था?",
  "1 is hard, 5 is easy. A comment is optional.": "1 कठिन है, 5 आसान है। टिप्पणी वैकल्पिक है।",
  "What was hard, or what should change?": "क्या कठिन था, या क्या बदलना चाहिए?",
  "Send feedback": "राय भेजें",
  "Send reply": "जवाब भेजें",
  "Thank you. This sample does not save anything.": "धन्यवाद। यह नमूना कुछ भी सेव नहीं करता।",
  "This only changes the preview. Use Customise in the side list for the whole site.": "यह केवल पूर्वावलोकन बदलता है। पूरी साइट के लिए साइड सूची में अनुकूलित करें चुनें।",
  "The medical room has asked you to check 1 visit.": "मेडिकल रूम ने आपसे 1 विज़िट देखने को कहा है।",
  "Why this colour": "यह रंग क्यों",
  "No unusual rise for this class.": "इस कक्षा में कोई असामान्य बढ़त नहीं।",
  Normal: "सामान्य",
  Review: "दोबारा देखें",
  Higher: "अधिक",
  Seen: "देखा",
  "Contacted school": "स्कूल से संपर्क किया",
  Call: "कॉल करें",
};

function Gear() {
  return (
    <span className="flex items-center gap-1">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
      </svg>
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
  );
}

export function ParentGuide() {
  const [step, setStep] = useState(0);
  const [reply, setReply] = useState<string>("Seen");
  const [score, setScore] = useState<number | null>(4);
  const [confirmOut, setConfirmOut] = useState(false);
  const [dark, setDark] = useState(false);
  const [help, setHelp] = useState(false);
  const [previewDark, setPreviewDark] = useState<boolean | null>(null);
  const [hindi, setHindi] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [loginWrong, setLoginWrong] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const t = (words: string) => (hindi ? HI[words] ?? words : words);
  const pd = previewDark ?? dark;

  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains("lg-site-dark"));
    sync();
    window.addEventListener("shis-prefs", sync);
    return () => window.removeEventListener("shis-prefs", sync);
  }, []);

  return (
    <div className={`lg-app flex h-full min-h-0 flex-col overflow-hidden ${dark ? "text-[#f6f3ea]" : ""}`}>
      <h1 className={`px-4 pt-3 text-center font-display text-2xl font-medium underline sm:text-3xl ${dark ? "text-[#f6f3ea]" : "text-[#1e4d3a]"}`}>PORTAL PREVIEW</h1>
      <div className={`guide-frame flex min-h-0 flex-1 gap-2 p-2 ${pd ? "guide-dark" : "guide-light"}`}>
        <div className="order-2 flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {step === 0 ? (
              <div className="grid gap-3">
                <form
                  className="lg-glass grid gap-3 rounded-[1.75rem] p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (loginId.trim().toLowerCase() === "abc" && loginPw === "abc") {
                      setLoginWrong(false);
                      setStep(1);
                    } else {
                      setLoginWrong(true);
                    }
                  }}
                >
                  <label className="grid gap-1 text-sm font-semibold">
                    {t("ID")}
                    <input value={loginId} onChange={(event) => { setLoginId(event.target.value); setLoginWrong(false); }} className="rounded-xl border border-[#1e4d3a]/20 bg-[#f6f3ea] px-3 py-2 text-sm font-normal text-[#12211c]" placeholder="abc" autoComplete="off" />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">
                    {t("Password")}
                    <input type="password" value={loginPw} onChange={(event) => { setLoginPw(event.target.value); setLoginWrong(false); }} className="rounded-xl border border-[#1e4d3a]/20 bg-[#f6f3ea] px-3 py-2 text-sm font-normal text-[#12211c]" placeholder="abc" autoComplete="off" />
                  </label>
                  {loginWrong ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">{t("That ID or password is not correct.")}</p> : null}
                  <button type="submit" className="rounded-full bg-[#1e4d3a] py-2 text-center text-sm font-semibold text-white">{t("Log in")}</button>
                  <p className="text-xs opacity-75">{t("Try abc and abc.")}</p>
                </form>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="grid gap-3">
                <section className="lg-glass overflow-hidden rounded-[1.75rem]">
                  <header className="bg-[#1e4d3a] px-4 py-3 text-white">
                    <p className="text-lg font-semibold">abc</p>
                    <p className="text-sm text-white/90">Class 9A · abc</p>
                  </header>
                  <div className="grid gap-3 p-3">
                    <div className="grid h-28 place-items-center rounded-2xl bg-[#f6f3ea] text-4xl font-bold text-[#1e4d3a]">a</div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {[
                        ["Class", "9"],
                        ["Section", "A"],
                        ["Phone", "Not a real number"],
                        ["Gender", "Girl"],
                        ["Born", "01-01-2012"],
                        ["Blood", "O+"],
                        ["Height", "150 cm"],
                        ["Weight", "45 kg"],
                        ["BMI", "20.0"],
                      ].map(([label, value]) => (
                        <p key={label} className="rounded-2xl bg-sky-100 px-3 py-2">
                          <span className="block text-xs font-bold text-sky-700">{label}</span>
                          {value}
                        </p>
                      ))}
                    </div>
                    <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm">
                      <span className="block text-xs font-semibold text-amber-700">Known conditions</span>
                      None recorded
                    </p>
                  </div>
                </section>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="grid gap-3">
                <section className="lg-glass overflow-hidden rounded-[1.75rem]">
                  <header className="bg-[#1e4d3a] px-4 py-3 text-white">
                    <p className="text-lg font-semibold">abc</p>
                    <p className="text-sm text-white/90">Class 9A · abc</p>
                  </header>
                  <div className="grid gap-2 p-3">
                    <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{t("The medical room has asked you to check 1 visit.")}</p>
                    <details open className="group rounded-2xl border border-rose-300 bg-white">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                        <span className="text-lg text-[#1e4d3a] transition group-open:rotate-90">▸</span>
                        <span className="min-w-0">
                          <span className="block text-base font-semibold text-[#1e4d3a]">abc</span>
                          <span className="block text-sm text-slate-600">12 Nov 2026, 10:30 am</span>
                        </span>
                        <span className="ml-auto shrink-0 rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">Alert</span>
                      </summary>
                      <div className="grid gap-1 border-t border-slate-100 px-4 py-3 text-sm">
                        <p>Symptoms — Headache</p>
                        <p>Injuries — None</p>
                        <p>Temperature — 37.0 °C / 98.6 °F</p>
                        <p>Note — Must see a doctor</p>
                        <p>Message from the medical room — Please collect your child.</p>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {REPLIES.map((label) => (
                            <button
                              key={label}
                              type="button"
                              className={`rounded-xl py-2 text-xs font-bold ${reply === label ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}
                              onClick={() => { setReply(label); setReplySent(false); }}
                            >
                              {t(label)}
                            </button>
                          ))}
                        </div>
                        <p className="rounded-xl border border-[#1e4d3a]/20 bg-[#f6f3ea] px-3 py-2 text-sm text-[#3d5c4a]">You may write a reply if you wish, for example if you are unavailable.</p>
                        <button type="button" onClick={() => setReplySent(true)} className="rounded-xl bg-[#1e4d3a] py-2 text-center text-xs font-bold text-white">{t("Send reply")}</button>
                        {replySent ? <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">✓ {t(reply)} · {t("Thank you. This sample does not save anything.")}</p> : null}
                      </div>
                    </details>
                    <details className="group rounded-2xl border border-slate-200 bg-white">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                        <span className="text-lg text-[#1e4d3a]">▸</span>
                        <span>
                          <span className="block text-base font-semibold text-[#1e4d3a]">abc</span>
                          <span className="block text-sm text-slate-600">10 Nov 2026, 9:15 am</span>
                        </span>
                      </summary>
                    </details>
                  </div>
                </section>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="grid gap-3">
                <section className="lg-glass overflow-hidden rounded-[1.75rem]">
                  <header className="bg-[#1e4d3a] px-4 py-3 text-white">
                    <p className="text-lg font-semibold">abc</p>
                    <p className="text-sm text-white/90">Class 9A · abc</p>
                  </header>
                  <div className="grid gap-3 p-4">
                    <p className="text-sm font-semibold text-slate-500">Class 9A · last 3 days</p>
                    <div
                      className="mx-auto grid size-28 place-items-center rounded-full"
                      style={{ background: "conic-gradient(#10b981 29deg, #e2e8f0 0)" }}
                    >
                      <div className="grid size-20 place-items-center rounded-full bg-white text-center">
                        <span>
                          <span className="block text-xl font-bold">8%</span>
                          <span className="text-xs text-slate-500">seen</span>
                        </span>
                      </div>
                    </div>
                    <p className="text-center text-xl font-bold text-emerald-600">{t("Normal")}</p>
                    <p className="text-center text-sm">2 of 25 students logged a symptom.</p>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full w-[8%] rounded-full bg-emerald-500" />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold text-white">
                      <p className="rounded-xl bg-emerald-500 py-2">{t("Normal")}</p>
                      <p className="rounded-xl bg-amber-400 py-2 text-amber-950">{t("Review")}</p>
                      <p className="rounded-xl bg-rose-500 py-2">{t("Higher")}</p>
                    </div>
                    <details className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      <summary className="cursor-pointer font-semibold">{t("Why this colour")}</summary>
                      <p className="mt-2">{t("No unusual rise for this class.")}</p>
                    </details>
                  </div>
                </section>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="grid gap-3">
                <section className="lg-glass overflow-hidden rounded-[1.75rem]">
                  <header className="bg-[#1e4d3a] px-4 py-3 text-white">
                    <p className="text-lg font-semibold">abc</p>
                    <p className="text-sm text-white/90">Class 9A · abc</p>
                  </header>
                  <div className="grid gap-3 p-4">
                    <p className="text-sm font-semibold text-[#1e4d3a]">{t("How easy was this?")}</p>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((item) => (
                        <button
                          key={item}
                          type="button"
                          className={`rounded-xl py-2 text-sm font-semibold ${score === item ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}
                          onClick={() => { setScore(item); setFeedbackSent(false); }}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-[#1e4d3a]">{t("1 is hard, 5 is easy. A comment is optional.")}</p>
                    <textarea rows={3} onChange={() => setFeedbackSent(false)} className="rounded-xl border border-[#1e4d3a]/20 bg-[#f6f3ea] px-3 py-2 text-sm text-[#12211c]" placeholder={t("What was hard, or what should change?")} />
                    {feedbackSent ? <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">✓ {t("Thank you. This sample does not save anything.")}</p> : null}
                    <button type="button" onClick={() => setFeedbackSent(true)} className="rounded-xl bg-[#1e4d3a] py-2 text-center text-sm font-semibold text-white">{t("Send feedback")}</button>
                  </div>
                </section>
              </div>
            ) : null}

            {step === 5 ? (
              <div className="grid gap-3">
                <section className="lg-glass grid gap-3 rounded-[1.75rem] p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold"><Gear /> {t("Appearance and language")}</p>
                  <label className="grid gap-1 text-sm font-semibold">
                    {t("Appearance")}
                    <select className="rounded-lg border border-[#1e4d3a]/30 bg-white px-2 py-1.5 text-sm text-[#12211c]" value={pd ? "dark" : "light"} onChange={(event) => setPreviewDark(event.target.value === "dark")}>
                      <option value="light">{t("Light")}</option>
                      <option value="dark">{t("Dark")}</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">
                    {t("Language")}
                    <select className="rounded-lg border border-[#1e4d3a]/30 bg-white px-2 py-1.5 text-sm text-[#12211c]" value={hindi ? "hi" : "en"} onChange={(event) => setHindi(event.target.value === "hi")}>
                      <option value="en">English</option>
                      <option value="hi">हिन्दी</option>
                    </select>
                  </label>
                  <p className="text-xs opacity-75">{t("This only changes the preview. Use Customise in the side list for the whole site.")}</p>
                </section>
              </div>
            ) : null}
          </div>
        </div>
        <aside className="shis-rail order-1 lg-glass flex shrink-0 flex-col overflow-x-hidden overflow-y-auto rounded-[1.4rem]">
          <p className="px-3 py-3 text-sm font-semibold text-[#1e4d3a]">SHIS</p>
          <nav className="grid gap-1 px-2">
            {STEPS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(index)}
                aria-label={t(item.label)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${step === index ? "bg-[#1e4d3a] text-[#f6f3ea]" : pd ? "text-[#f6f3ea]" : "text-[#16382c]"}`}
              >
                {item.id === "customise" ? <Gear /> : item.id === "login" ? null : <TabGlyph name={item.id} />}
                {item.id === "customise" ? null : <span className="shis-rail-label">{t(item.label)}</span>}
              </button>
            ))}
          </nav>
          <div className="mt-auto grid gap-1 p-2">
            <PrefsMenu />
            <Link to="/" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#16382c]">
              <TabGlyph name="home" />
              <span className="shis-rail-label">{t("Home")}</span>
            </Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event("shis-ask-signout"))} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#16382c]">
              <TabGlyph name="out" />
              <span className="shis-rail-label">{t("Sign out")}</span>
            </button>
          </div>
        </aside>
      </div>
      {confirmOut ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-[#1c3b2e]/40 p-4">
          <div className="signout-sheet w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <p className="font-display text-2xl">Sign out?</p>
            <p className="mt-2 text-sm">This closes the record on this phone. The next person must enter an ID and password. In Hindi this reads बाहर निकलें. This sample does not sign anyone out.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmOut(false)} className="signout-cancel rounded-full border border-[#1e4d3a] py-2 text-sm font-semibold">
                Cancel
              </button>
              <button type="button" onClick={() => setConfirmOut(false)} className="signout-go rounded-full py-2 text-sm font-semibold">
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="fixed bottom-4 right-4 z-20 flex max-w-sm flex-col items-end">
        {help ? (
          <div className="guide-help mb-2 rounded-2xl border border-[#1e4d3a]/20 bg-[#fffcf7] px-4 py-3 text-sm leading-relaxed shadow-lg">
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
