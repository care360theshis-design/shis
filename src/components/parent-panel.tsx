import { PrefsMenu } from "@/components/prefs-corner";
import { GlassHeading, GlassTitle, LiveLine } from "@/components/live-line";
import { DemoDeskButton } from "@/components/demo-desk";
import { AlertsToggle, EmergencyLoginBanner, ParentEmergency } from "@/components/emergency";
import { GrowthChart, HealthHelper, VaccineList } from "@/components/care-panel";
import { CheckupsPanel } from "@/components/checkups";
import { FadingPhotos, PhotoCarousel } from "@/components/photo-carousel";
import { PHOTO_SETS, slides } from "@/data/school-photos";
import { FamilyTab } from "@/components/family-tab";
import { VisitDownloads } from "@/components/visit-downloads";
import type { CareRecord, FamilyInbox } from "@/lib/shis/desk";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { applyPrefs, CursorChoice } from "@/components/prefs-corner";
import { type ParentAck } from "@/lib/shis/model";
import { ackNotice, loadPublicSchoolPhone, loadClassCompare, markAway, openNotices, openStaff, parentAddCheckup, parentCheckupFile, parentRemoveCheckup, recordMeasure, saveCare, STAFF_TOKEN_KEY } from "@/lib/shis/desk";

const REPLIES = [
  ["seen", "Seen"],
  ["contacted_school", "Contacted school"],
  ["call", "Call"],
] as const;

type Tab = "child" | "reports" | "family" | "nurse" | "logs" | "class" | "feedback";

function HelpMark({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed bottom-3 right-3 z-20 flex max-w-[16rem] flex-col items-end">
      {open ? (
        <div className="mb-2 rounded-2xl border-2 border-amber-400 bg-amber-100 px-3 py-3 text-sm font-semibold leading-relaxed text-amber-950 shadow">
          {text}
        </div>
      ) : null}
      <button
        type="button"
        aria-label="Explanation"
        onClick={() => setOpen((value) => !value)}
        className="grid size-9 place-items-center rounded-full bg-amber-200 text-base font-semibold text-amber-900 shadow"
      >
        ?
      </button>
    </div>
  );
}

type Child = {
  name: string;
  admissionNumber: string;
  class: string;
  section: string;
  phone: string;
  gender: string;
  dateOfBirth: string | null;
  bloodGroup: string;
  heightCm: string;
  weightKg: string;
  bmi: string;
  medicalHistory: string;
  allergy: string;
  medicinePermission: string;
  photo: string;
  awayToday?: boolean;
  awayNote?: string;
};

type Sibling = {
  admissionNumber: string;
  name: string;
  class: string;
  section: string;
};

type Notice = {
  id: string;
  symptoms: string[];
  injuries?: string[];
  temperature: string | null;
  action: string;
  notes: string;
  alert_text: string;
  notice_kind: string;
  parent_ack: ParentAck;
  parent_reply?: string;
  alert_status?: string;
  approved_at?: string | null;
  approved_by?: string;
  visited_at: string;
};

type Room = {
  classKey?: string;
  label?: string;
  band?: string;
  distinct3d?: number;
  classSize?: number;
  reason?: string;
  disclaimer?: string;
};

export function TabGlyph({ name }: { name: "child" | "reports" | "family" | "nurse" | "logs" | "class" | "feedback" | "home" | "out" }) {
  // Outline icons, the same style as the staff console.
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
  if (name === "child") {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5.5 20c.9-3.6 3.5-5.5 6.5-5.5s5.6 1.9 6.5 5.5" />
      </svg>
    );
  }
  if (name === "reports") {
    return (
      <svg {...common}>
        <path d="M8 4.5h8M9 3v3M15 3v3" />
        <rect x="5" y="4.5" width="14" height="16" rx="2" />
        <path d="M12 10v6M9 13h6" />
      </svg>
    );
  }
  if (name === "family") {
    return (
      <svg {...common}>
        <path d="M12 20.5s-7.5-4.4-7.5-10A4.2 4.2 0 0112 7.8a4.2 4.2 0 017.5 2.7c0 5.6-7.5 10-7.5 10z" />
        <path d="M9 12.5l2 2 4-4" />
      </svg>
    );
  }
  if (name === "nurse") {
    return (
      <svg {...common}>
        <path d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v8a2 2 0 01-2 2H10l-4 3.5v-3.5h0a2 2 0 01-1.5-2z" />
        <path d="M9 10.5h6" />
      </svg>
    );
  }
  if (name === "logs") {
    return (
      <svg {...common}>
        <rect x="5.5" y="3.5" width="13" height="17" rx="2" />
        <path d="M9 8.5h6M9 12h6M9 15.5h4" />
      </svg>
    );
  }
  if (name === "class") {
    return (
      <svg {...common}>
        <path d="M4 17l5-5.5 3.5 3.5L20 7.5" />
        <path d="M15 7.5h5v5" />
      </svg>
    );
  }
  if (name === "feedback") {
    return (
      <svg {...common}>
        <path d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v8a2 2 0 01-2 2H10l-4.5 3.5v-3.5h0a1 1 0 01-1-1z" />
      </svg>
    );
  }
  if (name === "out") {
    return (
      <svg {...common}>
        <path d="M10 4.5H6.5a2 2 0 00-2 2v11a2 2 0 002 2H10" />
        <path d="M15 8l4 4-4 4M19 12H9.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 9.5V20h4.5v-5h3v5H18V9.5" />
    </svg>
  );
}

const TABS: { id: Tab; label: "myChild" | "reportsTab" | "familyTab" | "nurseTab" | "logs" | "classTab" }[] = [
  { id: "child", label: "myChild" },
  { id: "logs", label: "logs" },
  { id: "reports", label: "reportsTab" },
  { id: "family", label: "familyTab" },
  { id: "nurse", label: "nurseTab" },
  { id: "class", label: "classTab" },
];

const PARENT_TEXT = {
  en: {
    myChild: "My child",
    reportsTab: "Check-ups",
    familyTab: "Consent",
    nurseTab: "Talk to the nurse",
    alertsTitle: "Phone alerts",
    changeInfo: "Update health info or tell the nurse",
    logs: "Logs",
    classTab: "Class",
    feedback: "Feedback",
    yourChild: "Your child",
    customise: "Customise",
    appearance: "Appearance",
    language: "Language",
    light: "Light",
    dark: "Dark",
    signOut: "Sign out",
    cancel: "Cancel",
    signOutAsk: "Sign out?",
    signOutBody: "This closes the record on this phone. The next person must enter an ID and password.",
    known: "Known conditions",
    noneRecorded: "None recorded",
    notRecorded: "Not recorded",
    seen: "Seen",
    contacted: "Contacted school",
    call: "Call",
    sendReply: "Send reply",
    replyHint: "You may write a reply if you wish, for example if you are unavailable.",
    noNotice: "Recorded by the medical room. No notice has been sent.",
    noLogs: "No logs yet. They show here when the medical room records a visit.",
    easy: "How easy was this?",
    easyHint: "1 is hard, 5 is easy. A comment is optional.",
    sendFeedback: "Send feedback",
    sent: "Sent",
    comment: "What was hard, or what should change?",
    class: "Class",
    section: "Section",
    phone: "Phone",
    gender: "Gender",
    born: "Born",
    blood: "Blood",
    height: "Height",
    weight: "Weight",
    symptoms: "Symptoms",
    injuries: "Injuries",
    temperature: "Temperature",
    note: "Note",
    none: "None",
    notTaken: "Not taken",
    message: "Message from the medical room",
    yourReply: "Your reply",
    alert: "Alert",
    asked: "The medical room has asked you to review",
    oneVisit: "1 visit",
    manyVisits: "visits",
    last3: "last 3 days",
    seenWord: "seen",
    normal: "Normal",
    review: "Review",
    higher: "Higher",
    yourClass: "Your class",
    allClasses: "All classes",
    mostSeen: "Most seen",
    noStandout: "No class has more visits than the others today.",
    why: "Why this colour",
    noRise: "There is no unusual rise for this class.",
    disclaimer: "This is a pattern only. It is not a diagnosis, and it is not a statement that an illness is present.",
    newNotice: "new notice",
    noNew: "No new notice",
    whichChild: "Which child?",
    allergy: "Allergy",
    medicine: "Medicine",
    mayGive: "May be given",
    doNotGive: "Do not give",
    notSet: "Not set",
    saveCare: "Save",
    download: "Download this term",
    away: "Not coming in today",
    awayUndo: "Coming in after all",
    awaySaved: "The medical room can see that this child is not coming in today.",
    classEmpty: "No student in this class has logged a symptom in the last 3 days.",
    tellRoom: "Tell the medical room",
    tellSent: "Sent to the medical room. A person will check it. This is not a diagnosis.",
    usual: "is usual today. This is not a diagnosis.",
    above: "is a little above usual. The medical room may review it. This is not a diagnosis.",
    moreVisits: "had more visits than last week. The medical room may review it. This is not a diagnosis.",
    male: "Male",
    female: "Female",
  },
  hi: {
    myChild: "मेरा बच्चा",
    reportsTab: "जाँच",
    familyTab: "सहमति",
    nurseTab: "नर्स से बात करें",
    alertsTitle: "फ़ोन अलर्ट",
    changeInfo: "स्वास्थ्य जानकारी बदलें या नर्स को बताएँ",
    logs: "लॉग",
    classTab: "कक्षा",
    feedback: "प्रतिक्रिया",
    yourChild: "आपका बच्चा",
    customise: "सेटिंग",
    appearance: "रूप",
    language: "भाषा",
    light: "हल्का",
    dark: "गहरा",
    signOut: "बाहर निकलें",
    cancel: "रद्द करें",
    signOutAsk: "बाहर निकलें?",
    signOutBody: "इस फ़ोन पर यह रिकॉर्ड बंद हो जाएगा। अगले व्यक्ति को पहचान संख्या और पासवर्ड डालना होगा।",
    known: "पहले से ज्ञात बीमारी",
    noneRecorded: "कुछ दर्ज नहीं",
    notRecorded: "दर्ज नहीं",
    seen: "देख लिया",
    contacted: "स्कूल से बात की",
    call: "कॉल",
    sendReply: "जवाब भेजें",
    replyHint: "यदि आप उपलब्ध नहीं हैं, तो यहाँ अपना उत्तर लिख सकते हैं।",
    noNotice: "मेडिकल रूम ने दर्ज किया। सूचना नहीं भेजी गई।",
    noLogs: "अभी कोई लॉग नहीं। मेडिकल रूम विज़िट दर्ज करे तो यहाँ दिखेगा।",
    easy: "यह कितना आसान था?",
    easyHint: "1 कठिन है, 5 आसान। टिप्पणी ज़रूरी नहीं।",
    sendFeedback: "प्रतिक्रिया भेजें",
    sent: "भेज दिया",
    comment: "क्या कठिन था, या क्या बदलना चाहिए?",
    class: "कक्षा",
    section: "अनुभाग",
    phone: "फ़ोन",
    gender: "लिंग",
    born: "जन्म तिथि",
    blood: "रक्त समूह",
    height: "ऊँचाई",
    weight: "वज़न",
    symptoms: "लक्षण",
    injuries: "चोट",
    temperature: "तापमान",
    note: "टिप्पणी",
    none: "कोई नहीं",
    notTaken: "नहीं लिया गया",
    message: "मेडिकल रूम का संदेश",
    yourReply: "आपका उत्तर",
    alert: "सूचना",
    asked: "मेडिकल रूम ने आपसे इन विज़िट को देखने का अनुरोध किया है",
    oneVisit: "1 विज़िट",
    manyVisits: "विज़िट",
    last3: "पिछले 3 दिन",
    seenWord: "देखे गए",
    normal: "सामान्य",
    review: "समीक्षा",
    higher: "अधिक",
    yourClass: "आपकी कक्षा",
    allClasses: "सभी कक्षाएँ",
    mostSeen: "सबसे अधिक देखे गए",
    noStandout: "आज किसी कक्षा में अन्य से अधिक विज़िट नहीं हैं।",
    why: "यह रंग क्यों",
    noRise: "इस कक्षा में कोई असामान्य वृद्धि नहीं है।",
    disclaimer: "यह केवल एक पैटर्न है। यह निदान नहीं है, और यह नहीं कहता कि कोई बीमारी है।",
    newNotice: "नई सूचना",
    noNew: "कोई नई सूचना नहीं",
    whichChild: "कौन सा बच्चा?",
    allergy: "एलर्जी",
    medicine: "दवा",
    mayGive: "दी जा सकती है",
    doNotGive: "न दें",
    notSet: "निर्धारित नहीं",
    saveCare: "सहेजें",
    download: "यह सत्र डाउनलोड करें",
    away: "आज नहीं आ रहे",
    awayUndo: "फिर भी आ रहे हैं",
    awaySaved: "मेडिकल रूम देख सकता है कि यह बच्चा आज नहीं आ रहा।",
    classEmpty: "पिछले 3 दिनों में इस कक्षा के किसी विद्यार्थी ने लक्षण दर्ज नहीं कराए।",
    tellRoom: "मेडिकल रूम को बताएँ",
    tellSent: "मेडिकल रूम को भेज दिया। एक व्यक्ति इसे देखेगा। यह निदान नहीं है।",
    usual: "आज सामान्य है। यह निदान नहीं है।",
    above: "सामान्य से थोड़ा अधिक है। मेडिकल रूम इसे देख सकता है। यह निदान नहीं है।",
    moreVisits: "में पिछले सप्ताह से अधिक विज़िट हैं। मेडिकल रूम इसे देख सकता है। यह निदान नहीं है।",
    male: "पुरुष",
    female: "स्त्री",
  },
} as const;

export function say(lang: "en" | "hi", key: keyof typeof PARENT_TEXT.en) {
  return PARENT_TEXT[lang][key];
}

const TERMS: Record<string, string> = {
  Headache: "सिरदर्द",
  Cough: "खाँसी",
  "Stomach ache": "पेट दर्द",
  Fever: "बुखार",
  Cold: "सर्दी",
  Nosebleed: "नकसीर",
  Bruise: "चोट",
  Tired: "थकान",
  Other: "अन्य",
  None: "कोई नहीं",
  Normal: "सामान्य",
  Review: "समीक्षा",
  Higher: "अधिक",
  Male: "पुरुष",
  Female: "स्त्री",
  male: "पुरुष",
  female: "स्त्री",
};

export function term(lang: "en" | "hi", value: string) {
  if (lang !== "hi" || !value) return value;
  const phrases: Record<string, string> = {
    ...TERMS,
    "Must see a doctor": "डॉक्टर को अवश्य दिखाएँ",
    "Provided medicine and in school": "दवा दी गई और बच्चा स्कूल में है",
    healthy: "स्वस्थ",
    bunking: "अनुपस्थित होने का संदेह",
    "Approved by medical staff": "मेडिकल स्टाफ ने स्वीकृत किया",
    "Approved by medical staff. No phone message was sent.": "मेडिकल स्टाफ ने स्वीकृत किया।",
  };
  return phrases[value] || phrases[value.trim()] || value;
}

export function bandColor(band?: string) {
  if (band === "high") return "#e11d48";
  if (band === "medium") return "#f59e0b";
  return "#10b981";
}

export function ParentPanel({ embedded = false, role, shell }: { embedded?: boolean; role?: "parent" | "staff"; shell?: (body: ReactNode) => ReactNode }) {
  const [showPass, setShowPass] = useState(false);
  const [query, setQuery] = useState("");
  const [code, setCode] = useState("");
  const [studentId, setStudentId] = useState<string | null>(null);
  const [records, setRecords] = useState<Notice[] | null>(null);
  const [child, setChild] = useState<Child | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [tab, setTab] = useState<Tab>("child");
  const [ease, setEase] = useState<number | null>(null);
  const [easeNote, setEaseNote] = useState("");
  const [easeSent, setEaseSent] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [lang, setLang] = useState<"en" | "hi">("en");
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<{ question: string; token: string } | null>(null);
  const [checkAnswer, setCheckAnswer] = useState("");
  const [human, setHuman] = useState(false);
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [restoring, setRestoring] = useState(true);
  const [siblings, setSiblings] = useState<Sibling[]>([]);
  const [allergyDraft, setAllergyDraft] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [classView, setClassView] = useState<"mine" | "all">("mine");
  const [classes, setClasses] = useState<{ classKey: string; classSize: number; distinct3d: number; band: string; label: string }[]>([]);
  const [classesLoaded, setClassesLoaded] = useState(false);
  const [care, setCare] = useState<CareRecord | null>(null);
  const [family, setFamily] = useState<FamilyInbox | null>(null);
  const [publicPhone, setPublicPhone] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("emergency") !== "1") return;
    void loadPublicSchoolPhone().then((body) => setPublicPhone(body.phone || "")).catch(() => undefined);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("shis-theme");
    const savedLang = localStorage.getItem("shis-lang");
    if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
    if (savedLang === "hi" || savedLang === "en") setLang(savedLang);
    const onPrefs = (event: Event) => {
      const detail = (event as CustomEvent<{ theme?: "light" | "dark"; lang?: "en" | "hi" }>).detail;
      if (detail?.theme === "dark" || detail?.theme === "light") setTheme(detail.theme);
      if (detail?.lang === "hi" || detail?.lang === "en") setLang(detail.lang);
    };
    window.addEventListener("shis-prefs", onPrefs);
    if (!document.querySelector("script[data-lg]")) {
      const script = document.createElement("script");
      script.type = "module";
      script.src = "/lg/components.js";
      script.dataset.lg = "1";
      document.head.append(script);
    }
    return () => window.removeEventListener("shis-prefs", onPrefs);
  }, []);

  useEffect(() => {
    const id = sessionStorage.getItem("shis-parent-id");
    const pin = sessionStorage.getItem("shis-parent-code");
    const prefill = sessionStorage.getItem("shis-prefill-id");
    if (prefill) {
      sessionStorage.removeItem("shis-prefill-id");
      setQuery(prefill);
    }
    if (!id || !pin) {
      setRestoring(false);
      return;
    }
    setQuery(id);
    setCode(pin);
    void openNotices({ data: { studentSchoolId: id, code: pin, at: Date.now() } })
      .then((opened) => {
        const notices = applyOpened(opened as { notices?: Notice[]; child?: Child; classroom?: Room; siblings?: Sibling[] });
        setAllergyDraft((opened as { child?: Child }).child?.allergy || "");
        setStudentId(id);
        setTab("child");
      })
      .catch(() => {
        sessionStorage.removeItem("shis-parent-id");
        sessionStorage.removeItem("shis-parent-code");
      })
      .finally(() => setRestoring(false));
  }, []);

  useEffect(() => {
    if (embedded) return;
    const hi = lang === "hi";
    if (records) {
      const first = child?.name ? child.name.split(" ")[0] + " · " : "";
      document.title = `${first}${hi ? "अभिभावक पोर्टल" : "Parent portal"} · SHIS`;
    } else {
      const who = role === "staff" ? (hi ? "स्टाफ़ लॉगिन" : "Staff login") : role === "parent" ? (hi ? "अभिभावक लॉगिन" : "Parent login") : hi ? "लॉगिन" : "Login";
      document.title = `${who} · SHIS`;
    }
  }, [records, child, lang, role, embedded]);

  useEffect(() => {
    if (!studentId) return;
    const timer = window.setInterval(() => {
      void openNotices({ data: { studentSchoolId: studentId, code, at: Date.now() } })
        .then((opened) => {
          applyOpened(opened as { notices?: Notice[]; child?: Child; classroom?: Room; siblings?: Sibling[] });
        })
        .catch(() => undefined);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [studentId, code]);

  function refreshNow() {
    if (!studentId) return;
    void openNotices({ data: { studentSchoolId: studentId, code, at: Date.now() } })
      .then((opened) => applyOpened(opened as { notices?: Notice[]; child?: Child; classroom?: Room; siblings?: Sibling[] }))
      .catch(() => undefined);
  }

  useEffect(() => {
    if (tab !== "class") return;
    setClassesLoaded(false);
    void loadClassCompare({ data: { studentSchoolId: studentId ?? "", code: code ?? "" } })
      .then((body) => setClasses(body.rooms ?? []))
      .catch(() => setClasses([]))
      .finally(() => setClassesLoaded(true));
  }, [tab, studentId, code]);

  function applyOpened(opened: { notices?: Notice[]; child?: Child; classroom?: Room; siblings?: Sibling[]; needCheck?: boolean }) {
    if (opened.needCheck) return [] as Notice[];
    const notices = opened.notices ?? [];
    setChild(opened.child ?? null);
    setRecords(notices);
    setRoom(opened.classroom ?? null);
    setSiblings(opened.siblings ?? []);
    setCare((opened as { care?: CareRecord | null }).care ?? null);
    setFamily((opened as { family?: FamilyInbox | null }).family ?? null);
    return notices;
  }

  async function onCheck(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const id = query.trim();
    const pin = code.trim();
    if (check && (!human || !checkAnswer.trim())) {
      setError("Tick the box and answer the quick question.");
      setBusy(false);
      return;
    }
    const proof = check ? { answer: checkAnswer.trim(), token: check.token } : {};
    function askCheck(body: { question?: string; token?: string; wrongAnswer?: boolean }) {
      setCheck({ question: String(body.question), token: String(body.token) });
      setCheckAnswer("");
      setHuman(false);
      setError(body.wrongAnswer ? "That answer is not right. Here is a new question." : "Too many wrong tries. Please prove you are not a robot.");
    }
    function failMessage(err: unknown) {
      const text = err instanceof Error ? err.message : "";
      return /wait/i.test(text) ? text : "That ID or password is not correct.";
    }
    if (/^[a-z]+$/i.test(id) && !/^\d+$/.test(id)) {
      try {
        const signedIn = (await openStaff({ data: { name: id, password: pin, ...proof } })) as { ok?: boolean; token?: string; needCheck?: boolean; question?: string; wrongAnswer?: boolean };
        if (signedIn.needCheck) {
          askCheck(signedIn);
          return;
        }
        if (!signedIn.ok || !signedIn.token) throw new Error("no");
        sessionStorage.setItem(STAFF_TOKEN_KEY, signedIn.token);
        sessionStorage.setItem("shis-staff", "open");
        sessionStorage.removeItem("shis-staff-demo");
        sessionStorage.setItem("shis-staff-name", id.toLowerCase() === "admin" ? "Medical room" : id);
        sessionStorage.removeItem("shis-parent-id");
        sessionStorage.removeItem("shis-parent-code");
        setCode("");
        setCheck(null);
        const back = sessionStorage.getItem("shis-after-login") || "";
        sessionStorage.removeItem("shis-after-login");
        if (/^\/card\/\d{6}$/.test(back)) window.location.assign(back);
        else void navigate({ to: "/console" });
      } catch (err) {
        setError(failMessage(err));
        if (check) setCheck(null);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!/^\d{6}$/.test(id) || !/^\d{4}$/.test(pin)) {
      setError("That ID or password is not correct.");
      setBusy(false);
      return;
    }
    try {
      const opened = (await openNotices({ data: { studentSchoolId: id, code: pin, at: Date.now(), ...proof } })) as {
        notices?: Notice[];
        child?: Child;
        classroom?: Room;
        needCheck?: boolean;
        question?: string;
        token?: string;
        wrongAnswer?: boolean;
      };
      if (opened.needCheck) {
        askCheck(opened);
        return;
      }
      setCheck(null);
      const notices = applyOpened(opened);
      setAllergyDraft(opened.child?.allergy || "");
      if (!opened.child?.name) {
        setError("The record did not load. Try again.");
        return;
      }
      setStudentId(id);
      setTab("child");
      sessionStorage.setItem("shis-parent-id", id);
      sessionStorage.setItem("shis-parent-code", pin);
      sessionStorage.removeItem("shis-staff");
    } catch (err) {
      setError(failMessage(err));
      setCheck(null);
    } finally {
      setBusy(false);
    }
  }

  async function onAck(visitId: string, ack: ParentAck, reply = "") {
    if (!studentId) return;
    try {
      await ackNotice({ data: { id: visitId, code, ack, reply } });
      setRecords((current) =>
        current ? current.map((row) => (row.id === visitId ? { ...row, parent_ack: ack, parent_reply: reply || row.parent_reply } : row)) : current,
      );
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The reply was not saved.");
    }
  }

  function signOut() {
    sessionStorage.removeItem("shis-parent-id");
    sessionStorage.removeItem("shis-parent-code");
    setStudentId(null);
    setRecords(null);
    setChild(null);
    setRoom(null);
    setSiblings([]);
    setCode("");
    setQuery("");
  }

  async function openSibling(id: string) {
    setError("");
    setReportNote("");
    const opened = (await openNotices({ data: { studentSchoolId: id, code, at: Date.now() } })) as {
      notices?: Notice[];
      child?: Child;
      classroom?: Room;
      siblings?: Sibling[];
    };
    const notices = applyOpened(opened);
    setAllergyDraft(opened.child?.allergy || "");
    setStudentId(id);
    setQuery(id);
    sessionStorage.setItem("shis-parent-id", id);
    setTab("child");
  }

  async function saveChildCare(permission?: string) {
    if (!child) return;
    setError("");
    try {
      await saveCare({ data: { admissionNumber: child.admissionNumber, code, allergy: child.allergy || "", permission: permission || "" } });
      const opened = (await openNotices({ data: { studentSchoolId: child.admissionNumber, code, at: Date.now() } })) as {
        notices?: Notice[];
        child?: Child;
        classroom?: Room;
        siblings?: Sibling[];
      };
      applyOpened(opened);
      setAllergyDraft(opened.child?.allergy || allergyDraft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That was not saved.");
    }
  }

  function downloadRecord() {
    if (!child || !records) return;
    const now = new Date();
    const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const start = new Date(year, 3, 1);
    const medicine = child.medicinePermission === "allow" ? "May be given" : child.medicinePermission === "do_not_give" ? "Do not give" : "Not set";
    const visits = records.filter((row) => new Date(row.visited_at) >= start);
    const esc = (value: string) => value.replace(/[&<>]/g, (char) => ({ "&": "&", "<": "<", ">": ">" })[char] || char);
    const rows = visits.length
      ? visits.map((row) => {
          const when = new Date(row.visited_at).toLocaleString();
          const noted = [row.symptoms?.join(", "), row.injuries?.join(", "), row.notes].filter(Boolean).join(" · ") || "No note";
          const who = row.alert_status === "sent"
            ? `${row.approved_by || "Medical room"}${row.approved_at ? `, ${new Date(row.approved_at).toLocaleString()}` : ""}`
            : "Not sent";
          return `<tr><td>${esc(when)}</td><td>${esc(noted)}</td><td>${esc(who)}</td></tr>`;
        }).join("")
      : `<tr><td colspan="3">No visits this term.</td></tr>`;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>SHIS ${esc(child.admissionNumber)}</title>
      <style>body{font-family:Georgia,serif;color:#12211c;margin:1.5rem auto;max-width:760px}h1{margin:0;font-size:1.7rem}table{width:100%;border-collapse:collapse;margin-top:1rem}th,td{border:1px solid #1e4d3a33;padding:.45rem .55rem;text-align:left;vertical-align:top}th{background:#e7f0ea}p{margin:.35rem 0}</style></head>
      <body><p>SHIS · School Health Intelligence System</p><h1>${esc(child.name)}</h1>
      <p>Admission ${esc(child.admissionNumber)} · Class ${esc(child.class)}${esc(child.section)} · ${esc(child.phone || "Phone not recorded")}</p>
      <p>Allergy: ${esc(child.allergy || "None recorded")}<br>Known conditions: ${esc(child.medicalHistory || "None recorded")}<br>Medicine: ${esc(medicine)}</p>
      <h2>Visits this term</h2><table><thead><tr><th>When</th><th>What was noted</th><th>Approved</th></tr></thead><tbody>${rows}</tbody></table>
      <p>This is one page for this child only. It is not a diagnosis.</p></body></html>`;
    const file = new Blob([html], { type: "text/html" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `${child.admissionNumber}-record.html`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function setAway(cancel: boolean) {
    if (!child) return;
    setError("");
    try {
      await markAway({ data: { studentSchoolId: child.admissionNumber, code, note: "", cancel } });
      const opened = (await openNotices({ data: { studentSchoolId: child.admissionNumber, code, at: Date.now() } })) as {
        notices?: Notice[];
        child?: Child;
        classroom?: Room;
        siblings?: Sibling[];
      };
      applyOpened(opened);
      if (!cancel) setReportNote(say(lang, "awaySaved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "That was not saved.");
    }
  }

  if (restoring) {
    return <div className="lg-app h-full" />;
  }

  if (!studentId || !records) {
    const form = (
      <form onSubmit={onCheck} className="lg-glass w-full max-w-md rounded-[2rem] p-6 sm:p-8">
        {role !== "staff" ? <EmergencyLoginBanner lang={lang} schoolPhone={publicPhone} /> : null}
        <p className="text-2xl font-semibold text-[#16382c]"><LiveLine text={String(role === "staff" ? (lang === "hi" ? "मेडिकल डेस्क" : "Medical desk") : role === "parent" ? (lang === "hi" ? "अभिभावक प्रवेश" : "Parent sign in") : (lang === "hi" ? "पुनः स्वागत है" : "Welcome back"))} /></p>
        <p className="mt-1 text-sm text-slate-500">
          {role === "staff"
            ? lang === "hi" ? "स्कूल नर्स और व्यवस्थापक इसी डेस्क का उपयोग करते हैं। स्टाफ पहचान और पासवर्ड डालें।" : "School nurses and admins use this same desk. Enter the staff ID and password."
            : role === "parent"
              ? lang === "hi" ? "बच्चे का 6 अंकों का प्रवेश संख्या और अभिभावक पासवर्ड डालें।" : "Use your child’s 6-digit admission number and the parent password."
              : lang === "hi" ? "स्कूल द्वारा दी गई पहचान संख्या और पासवर्ड से प्रवेश करें।" : "Sign in with the ID and password issued by the school."}
        </p>
        <label className="mt-6 block text-sm font-semibold text-slate-700">
          {lang === "hi" ? "पहचान" : "ID"}
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={role === "staff" ? "Staff ID" : "6-digit admission number"}
            autoComplete="off"
            aria-label="ID"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base outline-none ring-[#1e4d3a] focus:ring-2"
          />
        </label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">
          {lang === "hi" ? "पासवर्ड" : "Password"}
          <span className="relative mt-1 block">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              type={showPass ? "text" : "password"}
              placeholder={role === "staff" ? (lang === "hi" ? "स्टाफ पासवर्ड" : "Staff password") : lang === "hi" ? "अभिभावक पासवर्ड" : "Password"}
              autoComplete="off"
              aria-label="Password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-14 text-base outline-none ring-[#1e4d3a] focus:ring-2"
            />
            <button
              type="button"
              onClick={() => setShowPass((open) => !open)}
              aria-label={showPass ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-[#1e4d3a]"
            >
              {showPass ? (
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M3 3l18 18" />
                  <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                  <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 9.3 3.1 11 7-1 2.3-2.8 4.3-5 5.7" />
                  <path d="M6.1 6.1C4.2 7.4 2.7 9.1 1 12c1.7 3.9 6 7 11 7 1.2 0 2.3-.2 3.4-.5" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </span>
        </label>
        {check ? (
          <div className="lg-glass mt-4 rounded-2xl p-4">
            <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={human} onChange={(event) => setHuman(event.target.checked)} className="size-5" />
              I am not a robot
            </label>
            <label className="mt-3 block text-sm font-semibold text-slate-700">
              Quick check: {check.question}
              <input
                value={checkAnswer}
                onChange={(event) => setCheckAnswer(event.target.value)}
                inputMode="numeric"
                autoComplete="off"
                aria-label="Quick check answer"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base outline-none ring-[#1e4d3a] focus:ring-2"
              />
            </label>
          </div>
        ) : null}
        {error ? (
          <div className="mt-4">
            <div className="h-1 w-full rounded-full bg-red-600" />
            <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>
          </div>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="lg-pill mt-6 w-full py-3.5 text-base font-semibold disabled:opacity-60"
        >
          {busy ? "Opening…" : "Login"}
        </button>
        <p className="mt-4 text-center text-xs text-slate-500">Not a diagnosis.</p>
        {role === "staff" ? (
          <div className="mt-4 border-t border-[#1e4d3a]/15 pt-4 text-center">
            <p className="text-xs text-slate-500">{lang === "hi" ? "समीक्षा कर रहे हैं? पासवर्ड के बिना केवल-देखने वाला डेस्क खोलें।" : "Reviewing SHIS? Open a look-only desk without the password."}</p>
            <DemoDeskButton className="cb-secondary mt-2 w-full justify-center py-2.5 text-sm font-semibold" />
          </div>
        ) : null}
      </form>
    );

    if (embedded) {
      return (
        <div className="lg-app flex h-full flex-col overflow-y-auto">
          <div className="p-3">
            <div className="mx-auto mt-6">{form}</div>
            <HelpMark text="The top box is the ID the school gave you. The lower box is the password. Tap Login. If either one is wrong, a red line appears and the record stays closed. You only open your own child." />
          </div>
        </div>
      );
    }

    const facts =
      role === "staff"
        ? [
            ["One desk", "Nurses and admins sign in with the same ID and password."],
            ["Visits", "Record a visit, then approve a notice before a parent is told."],
            ["Not a diagnosis", "Class patterns are for review. They do not name an illness."],
          ]
        : [
            ["Your child", "A parent opens only their own visits."],
            ["Approved notice", "An alert is sent only after the medical room approves it."],
            ["Class pattern", "Patterns are for review. They are not a diagnosis."],
          ];

    if (shell) {
      return (
        <>
          {shell(
            <div className="login-card">
              <div className="login-card-form">{form}</div>
              <figure className="login-card-photo">
                <FadingPhotos slides={slides(lang, PHOTO_SETS.signin)} />
                <figcaption>
                  <p className="login-card-kicker">{lang === "hi" ? "बाल भारती पब्लिक स्कूल · SHIS" : "Bal Bharati Public School · SHIS"}</p>
                  <ol className="login-card-facts">
                    {facts.map(([title, line], at) => (
                      <li key={title}>
                        <span className="login-card-num" aria-hidden="true">{at + 1}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{title}</span>
                          <span className="block text-sm">{line}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </figcaption>
              </figure>
            </div>,
          )}
          <HelpMark text="The top box is the ID the school gave you. The lower box is the password. Tap Login. If either one is wrong, a red line appears and the record stays closed. You only open your own child." />
        </>
      );
    }

    return (
      <div className="login-screen lg-app grid h-full min-h-0 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
        <section className="order-2 flex flex-col justify-between px-6 py-8 text-[#16382c] lg:order-1 lg:px-12 lg:py-12">
          <div className="login-top flex items-center gap-3">
            <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
            <img src="/care360-logo.png" alt="Care360" />
          </div>
          <div className="login-info mt-8 lg:mt-0">
            <p className="lg-chip w-fit px-3 py-1 text-sm font-semibold tracking-wide text-[#1e4d3a]">School Health Intelligence System</p>
            <GlassHeading className="mt-3 max-w-lg rounded-3xl px-6 py-4" text={role === "staff" ? "Medical desk" : "Bal Bharati Public School"} />
            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {(role === "staff"
                ? [
                    ["One desk", "Nurses and admins sign in with the same ID and password."],
                    ["Visits", "Record a visit, then approve a notice before a parent is told."],
                    ["Not a diagnosis", "Class patterns are for review. They do not name an illness."],
                  ]
                : [
                    ["Your child", "A parent opens only their own visits."],
                    ["Approved notice", "An alert is sent only after the medical room approves it."],
                    ["Class pattern", "Patterns are for review. They are not a diagnosis."],
                  ]
              ).map(([title, line]) => (
                <div key={title} className="lg-glass rounded-3xl p-4">
                  <p className="font-semibold"><LiveLine text={title} /></p>
                  <p className="mt-1 text-sm text-[#3d5c4a]">{line}</p>
                </div>
              ))}
            </div>
            <figure className="login-photo">
              <FadingPhotos slides={slides(lang, PHOTO_SETS.signin)} />
            </figure>
          </div>
          <div className="login-dock">
            <a href="/" className="lg-chip px-3 py-1.5 text-sm font-semibold">Home</a>
            <PrefsMenu className="prefs-inline" />
          </div>
        </section>
        <section className="order-1 flex items-center justify-center px-4 py-8 lg:order-2">
          {form}
          <HelpMark text="The top box is the ID the school gave you. The lower box is the password. Tap Login. If either one is wrong, a red line appears and the record stays closed. You only open your own child." />
        </section>
      </div>
    );
  }

  const seen = Number(room?.distinct3d) || 0;
  const size = Math.max(Number(room?.classSize) || 0, 1);
  const pct = Math.min(100, Math.round((seen / size) * 100));
  const color = bandColor(room?.band);
  const alerts = records.filter((row) => row.alert_status === "sent" && row.parent_ack === "none");
  const ordered = [...records].sort((left, right) => {
    const leftAlert = left.alert_status === "sent" && left.parent_ack === "none" ? 0 : 1;
    const rightAlert = right.alert_status === "sent" && right.parent_ack === "none" ? 0 : 1;
    if (leftAlert !== rightAlert) return leftAlert - rightAlert;
    return new Date(right.visited_at).getTime() - new Date(left.visited_at).getTime();
  });

  const sideItem = (on: boolean) =>
    `flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${on ? "bg-[#1e4d3a] text-[#f6f3ea]" : "text-[#16382c] hover:bg-white/70"}`;

  return (
    <div className={`lg-app flex h-full min-h-0 ${theme === "dark" ? "lg-app-dark" : "text-[#16382c]"}`}>
      <ParentEmergency
        notices={records}
        childName={child?.name || say(lang, "yourChild")}
        schoolPhone={care?.schoolPhone || ""}
        lang={lang}
        onAck={(id) => onAck(id, "coming")}
        onWake={refreshNow}
      />
      <aside className="shis-rail lg-glass m-2 flex shrink-0 flex-col overflow-y-auto overflow-x-hidden rounded-[1.4rem]">
        <div className="shis-rail-brand flex-col gap-1 border-b border-white/40 px-3 py-3">
          <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
          <img src="/care360-logo.png" alt="Care360" />
          <p className="text-sm font-semibold text-[#1e4d3a]">SHIS</p>
        </div>
        <nav className="grid gap-1 px-2 py-2">
          {TABS.map((item) => (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={sideItem(tab === item.id)}>
              <TabGlyph name={item.id} />
              <span className="shis-rail-label truncate">{say(lang, item.label)}</span>
            </button>
          ))}
          <button type="button" onClick={() => setTab("feedback")} className={sideItem(tab === "feedback")}>
            <TabGlyph name="feedback" />
            <span className="shis-rail-label truncate">{say(lang, "feedback")}</span>
          </button>
        </nav>
        <div className="mt-auto grid gap-1 border-t border-white/40 p-2">
          <details className="shis-rail-block group rounded-xl">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#16382c]">
              <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
              </svg>
              <svg viewBox="0 0 24 24" className="size-4 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <div className="grid gap-2 px-2 pb-2 text-xs">
              <p className="font-semibold">{say(lang, "appearance")}</p>
              <div className="grid grid-cols-2 gap-1">
                <button type="button" onClick={() => { setTheme("light"); applyPrefs("light", lang); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${theme === "light" ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70"}`}>{say(lang, "light")}</button>
                <button type="button" onClick={() => { setTheme("dark"); applyPrefs("dark", lang); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${theme === "dark" ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70"}`}>{say(lang, "dark")}</button>
              </div>
              <p className="font-semibold">{say(lang, "language")}</p>
              <div className="grid grid-cols-2 gap-1">
                <button type="button" onClick={() => { setLang("en"); applyPrefs(theme, "en"); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${lang === "en" ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70"}`}>English</button>
                <button type="button" onClick={() => { setLang("hi"); applyPrefs(theme, "hi"); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${lang === "hi" ? "border-amber-300 bg-white text-[#1e4d3a]" : "border-transparent bg-white/70"}`}>हिन्दी</button>
              </div>
              <CursorChoice hindi={lang === "hi"} />
            </div>
          </details>
          <button type="button" onClick={() => void navigate({ to: "/" })} className={sideItem(false)}>
            <TabGlyph name="home" />
            <span className="shis-rail-label">Home</span>
          </button>
          <button type="button" onClick={() => setConfirmOut(true)} className={sideItem(false)}>
            <TabGlyph name="out" />
            <span className="shis-rail-label truncate">{say(lang, "signOut")}</span>
          </button>
        </div>
      </aside>
      <section className="parent-main my-2 mr-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[1.75rem]">
        <header className="child-hero" data-tone="health">
          <span className="warm-dot warm-dot-a" aria-hidden="true" />
          <span className="warm-dot warm-dot-b" aria-hidden="true" />
          <span className="child-avatar" aria-hidden="true">
            {child?.photo ? <img src={child.photo} alt="" /> : (child?.name || "?").slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="warm-label tone-kicker">{lang === "hi" ? "अभिभावक पोर्टल" : "Parent portal"}</p>
            <div className="mt-1"><GlassTitle as="h1" text={child?.name || say(lang, "yourChild")} className="font-display text-2xl leading-tight sm:text-3xl" /></div>
            <div className="child-chips">
              <span>{say(lang, "class")} {child?.class}{child?.section}</span>
              <span>#{child?.admissionNumber}</span>
              {child?.bloodGroup ? <span>🩸 {child.bloodGroup}</span> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab("logs")}
            className={`child-notice${alerts.length ? " is-new" : ""}`}
          >
            <span aria-hidden="true">{alerts.length ? "🔔" : "✓"}</span>
            {alerts.length ? `${alerts.length} ${say(lang, "newNotice")}` : say(lang, "noNew")}
          </button>
        </header>
        {siblings.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto px-3 py-2">
            <span className="self-center text-xs font-semibold">{say(lang, "whichChild")}</span>
            {siblings.map((person) => (
              <button
                key={person.admissionNumber}
                type="button"
                onClick={() => void openSibling(person.admissionNumber)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${person.admissionNumber === child?.admissionNumber ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}
              >
                {person.name} · {person.class}{person.section}
              </button>
            ))}
          </div>
        ) : null}
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3">
          {tab === "child" && child ? (
            <div className="grid gap-4">
              <section className="child-essentials">
                <h2 className="child-card-title">{lang === "hi" ? "ज़रूरी जानकारी" : "Health essentials"}</h2>
                <ul>
                  <li><span aria-hidden="true">⚠️</span><span><b>{say(lang, "allergy")}</b>{child.allergy || say(lang, "noneRecorded")}</span></li>
                  <li><span aria-hidden="true">🩺</span><span><b>{say(lang, "known")}</b>{child.medicalHistory || say(lang, "noneRecorded")}</span></li>
                  <li><span aria-hidden="true">💊</span><span><b>{say(lang, "medicine")}</b>{child.medicinePermission === "allow" ? say(lang, "mayGive") : child.medicinePermission === "do_not_give" ? say(lang, "doNotGive") : say(lang, "notSet")}</span></li>
                  <li><span aria-hidden="true">📞</span><span><b>{say(lang, "phone")}</b>{child.phone || say(lang, "notRecorded")}</span></li>
                </ul>
                <div className="child-actions">
                  <button type="button" onClick={() => setTab("nurse")} className="cb-primary cb-pop justify-center">{say(lang, "changeInfo")}</button>
                  <button type="button" onClick={downloadRecord} className="cb-secondary cb-pop justify-center">⬇ {say(lang, "download")}</button>
                  <button type="button" onClick={() => void setAway(Boolean(child.awayToday))} className={`cb-secondary cb-pop justify-center${child.awayToday ? " is-away" : ""}`}>
                    {child.awayToday ? say(lang, "awayUndo") : `🏠 ${say(lang, "away")}`}
                  </button>
                </div>
                {reportNote ? <p role="status" className="text-xs">{reportNote}</p> : null}
              </section>
              <section className="child-facts-card">
                <h2 className="child-card-title">{lang === "hi" ? "प्रोफ़ाइल" : "Profile"}</h2>
                <div className="child-facts">
                  {[
                    [say(lang, "class"), child.class || say(lang, "notRecorded"), "updates"],
                    [say(lang, "section"), child.section || say(lang, "notRecorded"), "updates"],
                    [say(lang, "gender"), child.gender ? term(lang, child.gender) : say(lang, "notRecorded"), "about"],
                    [say(lang, "born"), child.dateOfBirth ? child.dateOfBirth.replace(/^(\d{4})-(\d{2})-(\d{2}).*/, "$3-$2-$1") : say(lang, "notRecorded"), "about"],
                    [say(lang, "blood"), child.bloodGroup || say(lang, "notRecorded"), "health"],
                    [say(lang, "height"), child.heightCm ? `${child.heightCm} cm` : say(lang, "notRecorded"), "signin"],
                    [say(lang, "weight"), child.weightKg ? `${child.weightKg} kg` : say(lang, "notRecorded"), "signin"],
                    ["BMI", child.bmi || say(lang, "notRecorded"), "signin"],
                  ].map(([label, value, tone]) => (
                    <p key={label} className="child-fact" data-tone={tone}>
                      <span>{label}</span>
                      {value}
                    </p>
                  ))}
                </div>
              </section>
              {care ? (
                <>
                  <section className="dm-card care-box">
                    <h3 className="care-title">{lang === "hi" ? "टीकाकरण" : "Vaccinations"}</h3>
                    <VaccineList data={care.vaccines} lang={lang} fold />
                  </section>
                  <section className="dm-card care-box">
                    <h3 className="care-title">{lang === "hi" ? "विकास (WHO चार्ट)" : "Growth (WHO chart)"}</h3>
                    <GrowthChart growth={care.growth} lang={lang} />
                  </section>
                </>
              ) : null}
            </div>
          ) : null}

          {(tab === "family" || tab === "nurse") && studentId && child ? (
            <FamilyTab
              key={`${child.admissionNumber}-${tab}`}
              part={tab === "family" ? "consent" : "nurse"}
              lang={lang}
              studentId={studentId}
              code={code}
              family={family}
              allergy={child.allergy || ""}
              medicinePermission={child.medicinePermission}
              onMedicine={(permission) => saveChildCare(permission)}
              onChanged={refreshNow}
            />
          ) : null}
          {tab === "nurse" ? (
            <section className="dm-card care-box mt-4">
              <h3 className="care-title">{lang === "hi" ? "डॉक्टर से पहले: सामान्य जानकारी (निदान नहीं)" : "Before the doctor: general information (not a diagnosis)"}</h3>
              <HealthHelper lang={lang} />
            </section>
          ) : null}

          {tab === "reports" && studentId ? (
            <div className="checkup-banner">
              <PhotoCarousel className="is-wide" label={lang === "hi" ? "स्कूल की स्वास्थ्य जाँच" : "The school health check-up"} slides={slides(lang, PHOTO_SETS.parentCheckups)} />
              <p>{lang === "hi" ? "स्कूल की स्वास्थ्य जाँच: लंबाई, वज़न, आँख, कान और ब्लड प्रेशर। आपके बच्चे के नतीजे नीचे हैं।" : "The school health check-up: height, weight, eyes, ears and blood pressure. Your child's results are below."}</p>
            </div>
          ) : null}
          {tab === "reports" && studentId ? (
            <CheckupsPanel
              mode="parent"
              lang={lang}
              items={care?.checkups ?? []}
              deworming={care?.deworming ?? null}
              onAdd={(input) => parentAddCheckup({ data: { ...input, student: studentId, code } }).then(refreshNow)}
              onOpen={(id) => parentCheckupFile({ data: { student: studentId, code, id } })}
              onRemove={(id) => parentRemoveCheckup({ data: { student: studentId, code, id } }).then(refreshNow)}
            />
          ) : null}

          {tab === "logs" && studentId ? (
            <section className="dm-card care-box mb-4">
              <h3 className="care-title">🔔 {say(lang, "alertsTitle")}</h3>
              <AlertsToggle studentId={studentId} code={code} lang={lang} />
            </section>
          ) : null}
          {tab === "logs" && child ? <VisitDownloads lang={lang} child={child} visits={records} /> : null}

          {tab === "logs" ? (
            records.length === 0 ? (
              <p className="dm-card rounded-2xl bg-sky-100 px-4 py-6 text-center font-medium text-sky-900">
                {say(lang, "noLogs")}
              </p>
            ) : (
              <div className="shis-logs grid gap-2">
                {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</p> : null}
                {alerts.length > 0 ? (
                  <p className="dm-card rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                    {say(lang, "asked")} {alerts.length === 1 ? say(lang, "oneVisit") : `${alerts.length} ${say(lang, "manyVisits")}`}.
                  </p>
                ) : null}
                <div className="shis-log-list">
                {ordered.map((visit) => {
                  const alerted = visit.alert_status === "sent";
                  const unread = alerted && visit.parent_ack === "none";
                  const approvedWhen = visit.approved_at ? new Date(visit.approved_at).toLocaleString() : "";
                  return (
                  <details
                    key={visit.id}
                    ref={(node) => {
                      if (node && unread && node.dataset.opened !== "1") {
                        node.open = true;
                        node.dataset.opened = "1";
                      }
                    }}
                    className={`shis-log group ${unread ? "is-unread" : ""}`}
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                      <span className="text-sm text-sky-600 transition group-open:rotate-90">▸</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-sky-950">{new Date(visit.visited_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                        <span className="block truncate text-xs text-slate-500">{[...(visit.symptoms || []), ...(visit.injuries || [])].map((item) => term(lang, item)).join(", ") || (visit.notes ? term(lang, visit.notes) : say(lang, "none"))}</span>
                      </span>
                      {alerted ? <span className="ml-auto shrink-0 rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">{say(lang, "alert")}</span> : null}
                    </summary>
                    <div className="grid gap-1 border-t border-slate-100 px-4 py-3 text-sm">
                      <p>{say(lang, "symptoms")} — {visit.symptoms?.length ? visit.symptoms.map((item) => term(lang, item)).join(", ") : say(lang, "none")}</p>
                      <p>{say(lang, "injuries")} — {visit.injuries?.length ? visit.injuries.map((item) => term(lang, item)).join(", ") : say(lang, "none")}</p>
                      <p>{say(lang, "temperature")} — {visit.temperature || say(lang, "notTaken")}</p>
                      <p>{say(lang, "note")} — {visit.notes ? term(lang, visit.notes) : say(lang, "none")}</p>
                      {visit.action?.startsWith("Left school half day") ? <p className="font-semibold">{lang === "hi" ? "आधे दिन में स्कूल से गए" : "Left school half day"} — {visit.action.replace(/^Left school half day\s*—\s*/, "")}</p> : null}
                      {visit.alert_text ? <p>{say(lang, "message")} — {term(lang, visit.alert_text.replace(/\s*No phone message was sent\.?/gi, "").replace(/\s{2,}/g, " ").trim())}</p> : null}
                      {alerted ? <p>{lang === "hi" ? `${visit.approved_by || "मेडिकल रूम"} ने ${approvedWhen || "इस सूचना को"} स्वीकृत किया।` : approvedWhen ? `Approved by ${visit.approved_by || "the medical room"} at ${approvedWhen}.` : `Approved by ${visit.approved_by || "the medical room"}.`}</p> : null}
                      {alerted ? (
                        <div className="mt-2 grid gap-2">
                          <div className="grid grid-cols-3 gap-2">
                            {REPLIES.map(([ack, label]) => (
                              <button
                                key={ack}
                                type="button"
                                className={`rounded-xl py-2 text-xs font-bold ${visit.parent_ack === ack ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}
                                onClick={() => void onAck(visit.id, ack)}
                              >
                                {say(lang, ack === "seen" ? "seen" : ack === "call" ? "call" : "contacted")}
                              </button>
                            ))}
                          </div>
                          <textarea
                            value={replyDraft[visit.id] || ""}
                            onChange={(event) => setReplyDraft((current) => ({ ...current, [visit.id]: event.target.value }))}
                            rows={2}
                            placeholder={say(lang, "replyHint")}
                            className="rounded-xl border border-[#1e4d3a]/20 px-3 py-2 text-sm"
                          />
                          <button
                            type="button"
                            className="rounded-xl bg-[#1e4d3a] py-2 text-xs font-bold text-white"
                            onClick={() => void onAck(visit.id, "responded", (replyDraft[visit.id] || "").trim())}
                          >
                            {say(lang, "sendReply")}
                          </button>
                          {visit.parent_reply ? <p className="text-xs">{say(lang, "yourReply")} — {visit.parent_reply}</p> : null}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">{say(lang, "noNotice")}</p>
                      )}
                    </div>
                  </details>
                  );
                })}
                </div>
              </div>
            )
          ) : null}

          {tab === "class" ? (
            <div className="grid min-w-0 gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setClassView("mine")} className={`rounded-xl py-2 text-sm font-semibold ${classView === "mine" ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}>{say(lang, "yourClass")}</button>
                <button type="button" onClick={() => setClassView("all")} className={`rounded-xl py-2 text-sm font-semibold ${classView === "all" ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1e4d3a]"}`}>{say(lang, "allClasses")}</button>
              </div>
              {classView === "all" ? (
                <div className="grid gap-2">
                  <p className="text-sm">{say(lang, "disclaimer")}</p>
                  {classes.length === 0 && !classesLoaded ? (
                    <div className="grid gap-2" aria-busy="true">
                      {[0, 1, 2].map((index) => <div key={index} className="skeleton-card h-14" />)}
                    </div>
                  ) : null}
                  {classes.length === 0 || classes.every((item) => item.distinct3d === 0) ? <p className="text-sm">{say(lang, "noStandout")}</p> : null}
                  {classes.map((item, index) => {
                    const share = item.classSize ? Math.round((item.distinct3d / item.classSize) * 100) : 0;
                    const mine = (room?.classKey || `${child?.class ?? ""}${child?.section ?? ""}`).replace(/\s/g, "").toUpperCase() === item.classKey.replace(/\s/g, "").toUpperCase();
                    const top = index === 0 && item.distinct3d > 0;
                    return (
                      <div key={item.classKey} className={`rounded-2xl bg-white px-3 py-2 text-[#12211c] ${mine ? "ring-2 ring-[#1e4d3a]" : ""}`}>
                        <p className="flex items-center justify-between text-sm font-semibold">
                          <span>{item.classKey}{mine ? ` · ${say(lang, "yourClass")}` : ""}</span>
                          {top ? <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">{say(lang, "mostSeen")}</span> : null}
                        </p>
                        <p className="text-xs">{item.distinct3d} / {item.classSize}</p>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full" style={{ width: `${Math.max(share, item.distinct3d ? 8 : 0)}%`, background: bandColor(item.band) }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
              <>
              {seen === 0 ? (
                <p className="text-sm font-semibold">{room?.classKey || `${child?.class ?? ""}${child?.section ?? ""}`} — {say(lang, "classEmpty")} {say(lang, "disclaimer")}</p>
              ) : (
              <>
              <p className="text-sm font-semibold">
                {room?.classKey || `${child?.class ?? ""}${child?.section ?? ""}`} {room?.band === "high" ? say(lang, "moreVisits") : room?.band === "medium" ? say(lang, "above") : say(lang, "usual")}
              </p>
              <div
                className="mx-auto grid size-28 place-items-center rounded-full"
                style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #e2e8f0 0)` }}
              >
                <div className="grid size-20 place-items-center rounded-full bg-white text-center text-[#16382c]">
                  <span>
                    <span className="block text-xl font-bold text-[#16382c]">{pct}%</span>
                    <span className="text-xs text-[#3d5c4a]">{say(lang, "seenWord")}</span>
                  </span>
                </div>
              </div>
              <p className="text-center text-xl font-bold" style={{ color }}>
                {term(lang, room?.label || "Normal")}
              </p>
              <p className="text-center text-sm">
                {lang === "hi"
                  ? `${room?.classSize ?? 0} में से ${seen} विद्यार्थियों ने लक्षण दर्ज कराए।`
                  : `${seen} of ${room?.classSize ?? 0} students logged a symptom.`}
              </p>
              <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full" style={{ width: `${Math.max(pct, seen ? 8 : 0)}%`, background: color }} />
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
              </>
              )}
            </div>
          ) : null}
          {tab === "feedback" ? (
            <div className="dm-card grid gap-3 rounded-3xl bg-white p-4">
              <p className="text-sm font-semibold text-sky-950">{say(lang, "easy")}</p>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    className={`rounded-xl py-2 text-sm font-semibold ${ease === score ? "bg-sky-600 text-white" : "bg-sky-100 text-sky-950"}`}
                    onClick={() => setEase(score)}
                  >
                    {score}
                  </button>
                ))}
              </div>
              <p className="text-xs text-sky-700">{say(lang, "easyHint")}</p>
              <textarea
                value={easeNote}
                onChange={(event) => setEaseNote(event.target.value)}
                rows={3}
                maxLength={500}
                placeholder={say(lang, "comment")}
                className="w-full rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={!ease || easeSent}
                className="w-full rounded-xl bg-fuchsia-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
                onClick={() => {
                  if (!ease) return;
                  setEaseSent(true);
                  void recordMeasure({ data: { indicator: "usability", score: ease, note: easeNote.trim() } });
                }}
              >
                {easeSent ? say(lang, "sent") : say(lang, "sendFeedback")}
              </button>
            </div>
          ) : null}
        </div>
      </section>
      <HelpMark
        key={tab}
        text={
          tab === "child"
            ? "This is your child’s page. The coloured bar shows the name, class, and ID. Below that are the photo, gender, date of birth, blood group, height, weight, BMI, and any known condition. You cannot open another child’s page."
            : tab === "logs"
              ? "A log is a visit the medical room has sent to you. The arrow opens it. Inside you see symptoms, injuries, temperature in Celsius and Fahrenheit, and the note. Tap Seen, Contacted school, or Call. If there is no log, no notice has been sent."
              : tab === "reports"
                ? "Check-ups shows your child's school health check results and deworming dates. You can also add a report from your own doctor."
              : tab === "family"
                ? "Consent is where you say yes or no to health camps for your child's class, and whether the medical room may give basic medicine."
              : tab === "nurse"
                ? "Talk to the nurse: tell the medical room about a fever, allergy, injury or treatment, update health information, and read the nurse's replies."
              : tab === "class"
                ? "The ring is your child’s class over the last 3 days. The percent is how many students logged a symptom, not a mark for your child. Green means usual. Amber means the medical room may look again. Red means more students were seen than usual. This is a pattern only. It is not a diagnosis and it does not mean there is an outbreak."
                : "Here you can say how easy the page was. 1 is hard and 5 is easy. A written comment is optional. Send feedback saves it."
        }
      />
      {confirmOut ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-[#1c3b2e]/40 p-4">
          <div className="signout-sheet w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <p className="font-display text-2xl text-[#12211c]">{say(lang, "signOutAsk")}</p>
            <p className="mt-2 text-sm text-[#12211c]">{say(lang, "signOutBody")}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmOut(false)}
                className="signout-cancel rounded-full border border-[#1e4d3a] bg-white py-2 text-sm font-semibold text-[#12211c]"
              >
                {say(lang, "cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOut(false);
                  signOut();
                }}
                className="signout-go rounded-full bg-[#1e4d3a] py-2 text-sm font-semibold"
              >
                {say(lang, "signOut")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
