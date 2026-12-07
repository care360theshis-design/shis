import { Link, useNavigate } from "@tanstack/react-router";
import { applyPrefs, CursorChoice } from "@/components/prefs-corner";
import {
  Activity,
  Bell,
  ClipboardPlus,
  FileBarChart,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { GlassTitle } from "@/components/live-line";
import { DemoBanner } from "@/components/demo-desk";
import { EmergencyBoard } from "@/components/emergency";
import { ACK_LABEL } from "@/lib/shis/model";
import { CarePanel } from "@/components/care-panel";
import { ParentsDesk } from "@/components/staff-family";
import {
  raiseEmergency,
  loadFamilyInbox,
  loadSchoolPhone,
  setSchoolPhone,
  approveVisit,
  dismissVisit,
  loadClassReports,
  loadDesk,
  loadNotifyRules,
  loadPattern,
  loadProfile,
  leaveStudent,
  recordMeasure,
  saveProfile,
  saveVisit,
  sendParentNote,
  setNotifyRule,
  setFollowUp,
  setReportAside,
  updateStudent,
  addStudent,
  verifyReport,
  type ClassReport,
  type DeskClass,
  type DeskReport,
  type DeskStudent,
  type NotifyRules,
} from "@/lib/shis/desk";

type Section =
  | "dashboard"
  | "students"
  | "room"
  | "classes"
  | "alerts"
  | "reports"
  | "intelligence"
  | "parents"
  | "privacy"
  | "feedback";

type VisitRow = {
  id: string;
  student_school_id: string;
  name?: string;
  class_key: string;
  symptoms: string[];
  injuries: string[];
  temperature: string | null;
  action: string;
  notes: string;
  visited_at: string;
  alert_status?: string;
  parent_ack?: string;
  parent_reply?: string;
  alert_text?: string;
  notice_kind?: string;
  follow_up?: boolean;
  follow_done_at?: string | null;
  approved_by?: string;
  approved_at?: string | null;
};

type ChildProfile = {
  name?: string;
  admissionNumber?: string;
  class?: string;
  section?: string;
  phone?: string;
  gender?: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  heightCm?: string;
  weightKg?: string;
  bmi?: string;
  medicalHistory?: string;
  allergy?: string;
  medicinePermission?: string;
  photo?: string;
};

const COPY = {
  en: {
    overview: "Overview",
    student: "Student file",
    visit: "Log visit",
    approve: "Approve",
    reports: "Reports",
    patterns: "Patterns",
    privacy: "Privacy",
    feedback: "Feedback",
    parents: "Parents",
    home: "Home",
    signOut: "Sign out",
    all: "All classes",
    students: "Students on roll",
    today: "Today's visits",
    notices: "Notices waiting",
    review: "Classes to review",
    noteStudents: "All active classes",
    noteToday: "Recorded in the medical room",
    noteNotices: "Awaiting staff approval",
    noteReview: "Pattern only, not a diagnosis",
    customise: "Customise",
    appearance: "Appearance",
    language: "Language",
    light: "Light",
    dark: "Dark",
    shis: "School Health Intelligence System",
    disclaimer: "Pattern only. This is not a diagnosis and not a statement that an illness is present.",
  },
  hi: {
    overview: "सारांश",
    student: "छात्र फ़ाइल",
    visit: "विज़िट दर्ज करें",
    approve: "स्वीकृति",
    reports: "रिपोर्ट",
    patterns: "पैटर्न",
    privacy: "गोपनीयता",
    feedback: "प्रतिक्रिया",
    parents: "अभिभावक",
    home: "होम",
    signOut: "साइन आउट",
    all: "सभी कक्षाएँ",
    students: "नामांकित छात्र",
    today: "आज की विज़िट",
    notices: "प्रतीक्षारत सूचनाएँ",
    review: "समीक्षा हेतु कक्षाएँ",
    noteStudents: "सभी सक्रिय कक्षाएँ",
    noteToday: "मेडिकल रूम में दर्ज",
    noteNotices: "स्टाफ की स्वीकृति बाकी",
    noteReview: "केवल पैटर्न, निदान नहीं",
    customise: "सेटिंग",
    appearance: "रूप",
    language: "भाषा",
    light: "हल्का",
    dark: "गहरा",
    shis: "स्कूल स्वास्थ्य इंटेलिजेंस सिस्टम",
    disclaimer: "केवल पैटर्न। यह निदान नहीं है और यह नहीं कहता कि कोई बीमारी है।",
  },
} as const;

const NAV: { id: Section; label: keyof typeof COPY.en; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "overview", icon: LayoutDashboard },
  { id: "students", label: "student", icon: Users },
  { id: "room", label: "visit", icon: ClipboardPlus },
  { id: "alerts", label: "approve", icon: Bell },
  { id: "parents", label: "parents", icon: HeartHandshake },
  { id: "reports", label: "reports", icon: FileBarChart },
  { id: "intelligence", label: "patterns", icon: Activity },
  { id: "privacy", label: "privacy", icon: Shield },
  { id: "feedback", label: "feedback", icon: MessageSquare },
];

const SYMPTOMS = ["Cough", "Fever", "Headache", "Sore throat", "Stomach ache", "Cold"];
const INJURIES = ["Cut", "Bruise", "Sprain", "Burn", "Nosebleed", "Scratch", "Swelling", "Head bump"];
const NOTES = ["Must see a doctor", "Healthy", "Bunking", "Provided medicine and in school"] as const;

const HI: Record<string, string> = {
  "What next?": "आगे क्या?",
  "Visit saved for": "विज़िट सहेजी गई:",
  "The parent was already told about this visit. Raise an emergency if it is serious.": "अभिभावक को इस विज़िट की सूचना जा चुकी है। गंभीर हो तो आपातकाल घोषित करें।",
  "What should happen with this log?": "इस लॉग के साथ क्या करना है?",
  "Decide later": "बाद में तय करें",
  "Later": "बाद में",
  "No message needed. The parent's portal sounds a siren, their phone gets an alert, and you get a button to call them.": "संदेश की ज़रूरत नहीं। अभिभावक के पोर्टल पर सायरन बजेगा, फ़ोन पर अलर्ट जाएगा, और आपको कॉल करने का बटन मिलेगा।",
  "Open the student in Student file first.": "पहले छात्र फ़ाइल में छात्र खोलें।",
  "Raise emergency": "आपातकाल घोषित करें",
  "Medical room phone shown to parents in an emergency": "आपातकाल में अभिभावकों को दिखने वाला मेडिकल रूम फ़ोन",
  "Saved. Parents see this number in an emergency.": "सहेजा गया। आपातकाल में अभिभावक यह नंबर देखेंगे।",
  "Save": "सहेजें",
  "coming": "आ रहे हैं",
  "New medical visit": "नई मेडिकल विज़िट",
  "Choose the student from Students, or search here.": "छात्र फ़ाइल से छात्र चुनें, या यहाँ खोजें।",
  "Search student": "छात्र खोजें",
  Symptoms: "लक्षण",
  Cough: "खाँसी",
  Fever: "बुखार",
  Headache: "सिरदर्द",
  "Sore throat": "गला दर्द",
  "Stomach ache": "पेट दर्द",
  Cold: "ज़ुकाम",
  "Other symptom": "अन्य लक्षण",
  Injury: "चोट",
  Cut: "कट",
  Bruise: "नील",
  Sprain: "मोच",
  Burn: "जलन",
  Nosebleed: "नाक से खून",
  Scratch: "खरोंच",
  Swelling: "सूजन",
  "Head bump": "सिर पर चोट",
  "Other injury": "अन्य चोट",
  Temperature: "तापमान",
  "Temperature is optional.": "तापमान ज़रूरी नहीं है।",
  "Staff note": "स्टाफ नोट",
  "Must see a doctor": "डॉक्टर को दिखाना ज़रूरी है",
  Healthy: "स्वस्थ",
  Bunking: "बंकिंग",
  "Provided medicine and in school": "दवा दी गई और स्कूल में है",
  Saving: "सहेजा जा रहा है",
  "Save visit": "विज़िट सहेजें",
  "Today and follow-up": "आज और फ़ॉलो-अप",
  Done: "हो गया",
  "Medical room phone": "मेडिकल रूम का फ़ोन",
  "Now showing": "अभी दिख रहा है",
  "It is in the site's top bar, on emergency cards and on a parent's emergency alert.": "यह साइट की ऊपरी पट्टी, आपात कार्ड और अभिभावक के आपात अलर्ट पर दिखता है।",
  "Not added yet. Until it is, the site's Call button says the number is not on file.": "अभी नहीं जोड़ा गया। तब तक साइट का कॉल बटन बताता है कि नंबर दर्ज नहीं है।",
  "Mark this follow-up as done": "इस फ़ॉलो-अप को पूरा चिह्नित करें",
  "Asked to return": "वापस बुलाया गया",
  "Sent home early": "जल्दी घर भेजा गया",
  "An unsaved visit was brought back. Check it, then Save visit.": "एक बिना सहेजी विज़िट वापस लाई गई। इसे जाँचें, फिर विज़िट सहेजें।",
  "Left school today": "आज स्कूल से गए",
  "No one has left school early today.": "आज कोई जल्दी नहीं गया।",
  "Left half day": "आधे दिन में गए",
  "Left school early": "स्कूल से जल्दी गए",
  "Reason (filled from the symptoms and injuries above)": "कारण (ऊपर के लक्षण और चोट से भरा गया)",
  "Collected by": "किसने ले गए",
  "Guardian": "अभिभावक/संरक्षक",
  "Ambulance": "एम्बुलेंस",
  "School staff": "स्कूल स्टाफ",
  "No one is marked to return.": "किसी को वापस नहीं बुलाया गया।",
  "Choose Check again on a visit to ask a student to come back.": "किसी विद्यार्थी को फिर बुलाने के लिए विज़िट पर फिर देखें चुनें।",
  "When the medical room saves a visit in Log visit, it appears here.": "जब मेडिकल रूम विज़िट दर्ज करें में विज़िट सहेजता है, वह यहाँ दिखती है।",
  "No class has visits yet. When the medical room records a visit, the class appears here with its usual pattern.": "अभी किसी कक्षा में विज़िट नहीं है। जब मेडिकल रूम विज़िट दर्ज करता है, कक्षा अपने सामान्य पैटर्न के साथ यहाँ दिखती है।",
  "Check again": "फिर देखें",
  "Checked to return": "वापसी के लिए चिह्नित",
  "Not coming in today": "आज नहीं आ रहे",
  Allergy: "एलर्जी",
  Medicine: "दवा",
  "May be given": "दी जा सकती है",
  "Do not give": "न दें",
  "Not set": "निर्धारित नहीं",
  "marked for a doctor": "डॉक्टर के लिए चिह्नित",
  today: "आज",
  When: "समय",
  Student: "छात्र",
  Class: "कक्षा",
  Record: "रिकॉर्ड",
  Parent: "अभिभावक",
  "No visits in this view.": "इस दृश्य में कोई विज़िट नहीं।",
  "Not sent": "नहीं भेजा गया",
  Sent: "भेजा गया",
  "no reply yet": "अभी कोई जवाब नहीं",
  "Recent visits": "हाल की विज़िट",
  "Classes to review": "समीक्षा हेतु कक्षाएँ",
  "No class is above the usual pattern.": "कोई कक्षा सामान्य पैटर्न से ऊपर नहीं है।",
  "Find a student": "छात्र खोजें",
  "Name or admission number": "नाम या प्रवेश संख्या",
  "Scan QR": "क्यूआर स्कैन करें",
  "Point the camera at the student QR code.": "कैमरा छात्र के क्यूआर कोड पर रखें।",
  "Student photo and record": "छात्र फ़ोटो और रिकॉर्ड",
  "Search for a student. The photo upload is on this page, under their name.": "छात्र खोजें। फ़ोटो इसी पृष्ठ पर, नाम के नीचे जोड़ें।",
  "No photo yet": "अभी फ़ोटो नहीं",
  "Saving photo…": "फ़ोटो सहेजी जा रही है…",
  "Upload student photo": "छात्र की फ़ोटो जोड़ें",
  "JPEG or PNG. This is the picture the parent sees.": "JPEG या PNG। यही फ़ोटो अभिभावक देखते हैं।",
  Name: "नाम",
  "School ID": "स्कूल आईडी",
  Section: "अनुभाग",
  "Date of birth": "जन्म तिथि",
  Gender: "लिंग",
  "Blood group": "रक्त समूह",
  "Parent phone": "अभिभावक का फ़ोन",
  Height: "ऊँचाई",
  Weight: "वज़न",
  "Known conditions": "पहले से ज्ञात बीमारी",
  Allergies: "एलर्जी",
  "Not recorded": "दर्ज नहीं",
  "None recorded": "कुछ दर्ज नहीं",
  "Not a separate field yet. Check known conditions.": "अलग जगह अभी नहीं है। ज्ञात बीमारी देखें।",
  "Other emergency contacts": "अन्य आपात संपर्क",
  "Not a separate field yet. Parent phone is the contact on record.": "अलग जगह अभी नहीं है। अभिभावक का फ़ोन दर्ज है।",
  "Send a note to a parent": "अभिभावक को नोट भेजें",
  "Open the student in Student file, then write the note here.": "पहले छात्र फ़ाइल खोलें, फिर यहाँ नोट लिखें।",
  Note: "नोट",
  Emergency: "आपात",
  "For example: please collect your child, or a change the parent should know.": "उदाहरण: बच्चे को लेने आएँ, या कोई बदलाव जो अभिभावक को पता होना चाहिए।",
  "Note for the parent": "अभिभावक के लिए नोट",
  "Remove from roll": "नामांकन से हटाएँ",
  "Add student": "छात्र जोड़ें",
  "Save details": "विवरण सहेजें",
  "Admission number": "प्रवेश संख्या",
  "Details saved. The parent password is the last 4 digits of the phone.": "विवरण सहेजे गए। अभिभावक का पासवर्ड फ़ोन के आखिरी 4 अंक हैं।",
  "Student added. The parent password is the last 4 digits of the phone.": "छात्र जोड़ा गया। अभिभावक का पासवर्ड फ़ोन के आखिरी 4 अंक हैं।",
  "Student removed from the active roll. Past visits stay on record.": "छात्र सक्रिय सूची से हटाया गया। पुरानी विज़िट रिकॉर्ड में रहेंगी।",
  "Saving…": "सहेजा जा रहा है…",
  "Send to parent": "अभिभावक को भेजें",
  Approve: "स्वीकृति",
  Disapprove: "अस्वीकार",
  Working: "काम हो रहा है…",
  "Parent notices waiting for a person": "व्यक्ति की स्वीकृति का इंतज़ार",
  "None waiting in this class view.": "इस कक्षा में कुछ प्रतीक्षा में नहीं।",
  "Student reports waiting": "छात्र रिपोर्ट प्रतीक्षा में",
  "None waiting.": "कुछ प्रतीक्षा में नहीं।",
  Confirm: "पुष्टि",
  "Set aside": "अलग रखें",
  "Parent replies": "अभिभावक के जवाब",
  "A parent sees every visit. They can reply only after you approve the notice.": "अभिभावक हर विज़िट देखते हैं। जवाब तभी दे सकते हैं जब आप सूचना स्वीकृत करें।",
  "Pattern review": "पैटर्न समीक्षा",
  "This compares visit counts. It does not name a disease or declare an outbreak. A person reviews every notice before a parent is told.": "यह विज़िट की संख्या की तुलना है। यह किसी बीमारी का नाम नहीं लेता। अभिभावक को बताने से पहले एक व्यक्ति हर सूचना देखता है।",
  "Ease of use": "उपयोग में आसानी",
  "Optional. 1 is hard, 5 is easy.": "वैकल्पिक। 1 कठिन है, 5 आसान है।",
  "Comment, optional": "टिप्पणी, वैकल्पिक",
  "Save feedback": "प्रतिक्रिया सहेजें",
  "Privacy and security": "गोपनीयता और सुरक्षा",
  "Student health information is confined to authorised users of this desk. The controls below describe the arrangements presently in operation.": "छात्र स्वास्थ्य जानकारी केवल अधिकृत उपयोगकर्ताओं के लिए है। नीचे वर्तमान व्यवस्थाएँ हैं।",
  "Access to the medical desk": "मेडिकल डेस्क तक पहुँच",
  "The desk is available only after an authorised member of the medical staff has signed in.": "डेस्क तभी खुलता है जब अधिकृत मेडिकल स्टाफ साइन इन करे।",
  "Parent access": "अभिभावक की पहुँच",
  "A parent may open only the health record of their own child, using the admission number and the parent password.": "अभिभावक केवल अपने बच्चे का रिकॉर्ड खोल सकते हैं, प्रवेश संख्या और पासवर्ड से।",
  "Identification code": "पहचान कोड",
  "The QR code contains the admission number alone. Medical notes, telephone numbers, and reports are not encoded in it.": "क्यूआर में केवल प्रवेश संख्या है। मेडिकल नोट, फ़ोन या रिपोर्ट नहीं।",
  "Contact details": "संपर्क विवरण",
  "The parent telephone number is displayed only inside the signed-in medical desk. It is not published.": "अभिभावक का फ़ोन केवल साइन-इन डेस्क में दिखता है। यह सार्वजनिक नहीं है।",
  "Parent communication": "अभिभावक से संवाद",
  "A notice is released only after review by authorised medical staff. The notice records that a visit took place. It does not state a diagnosis.": "सूचना अधिकृत स्टाफ की समीक्षा के बाद ही जाती है। यह केवल विज़िट दर्ज करती है, निदान नहीं।",
  Audit: "ऑडिट",
  "Each medical-room entry is written to the audit log, including the class and the symptoms recorded.": "हर मेडिकल एंट्री ऑडिट में लिखी जाती है, कक्षा और लक्षण सहित।",
  "Database control": "डेटाबेस नियंत्रण",
  "Health tables are not open to the public database role. The application server uses the private database connection.": "स्वास्थ्य तालिकाएँ सार्वजनिक भूमिका के लिए खुली नहीं हैं। सर्वर निजी कनेक्शन का उपयोग करता है।",
  "Class summaries compare recorded visits. They do not name a disease, and they do not state that an illness is present.": "कक्षा सारांश दर्ज विज़िट की तुलना करते हैं। वे किसी बीमारी का नाम नहीं लेते।",
  "A separate allergy register, additional emergency contacts, individual staff accounts, and pharmacy stock are not part of the present desk.": "अलग एलर्जी रजिस्टर, अतिरिक्त आपात संपर्क, अलग स्टाफ खाते और फ़ार्मेसी स्टॉक अभी इस डेस्क में नहीं हैं।",
  Reports: "रिपोर्ट",
  "Each file opens as a table. The class buttons above limit the rows.": "हर फ़ाइल एक तालिका के रूप में खुलती है। ऊपर की कक्षा बटन पंक्तियाँ सीमित करती हैं।",
  "visits today in this view.": "इस दृश्य में आज की विज़िट।",
  Daily: "दैनिक",
  Weekly: "साप्ताहिक",
  Monthly: "मासिक",
  Excel: "एक्सेल",
  PDF: "पीडीएफ़",
  "Choose a class": "कक्षा चुनें",
  Students: "छात्र",
  "Visits in this class": "इस कक्षा की विज़िट",
  "students": "छात्र",
  "No pattern yet": "अभी कोई पैटर्न नहीं",
  None: "कोई नहीं",
  seen: "देखा",
  contacted_school: "स्कूल से संपर्क",
  call: "कॉल",
  responded: "लिखित जवाब",
};

function tr(lang: "en" | "hi", text: string) {
  if (lang !== "hi" || !text) return text;
  return HI[text] || text;
}

function hiddenStudent(student: DeskStudent) {
  const id = student.student_school_id.replace(/\D/g, "");
  return id === "10482" || id === "104821" || (student.class === "8" && student.section.toUpperCase() === "B");
}

function hiddenClass(classKey: string) {
  return classKey.replace(/\s/g, "").toUpperCase() === "8B";
}

function classKeyOf(student: DeskStudent) {
  return `${student.class}${student.section}`.toUpperCase();
}

function tidyGender(value?: string) {
  const text = String(value || "").trim().toLowerCase();
  if (text.startsWith("f")) return "Female";
  if (text.startsWith("m")) return "Male";
  if (text.startsWith("o")) return "Other";
  return "";
}

function shrinkPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 640 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Could not read that photo."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const photo = canvas.toDataURL("image/jpeg", 0.72);
        if (photo.length > 400000) {
          reject(new Error("That photo is too large. Use a smaller image."));
          return;
        }
        resolve(photo);
      };
      image.onerror = () => reject(new Error("Use a JPEG or PNG photo."));
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function xml(value: string) {
  return String(value)
    .replaceAll("&", "&" + "amp;")
    .replaceAll("<", "&" + "lt;")
    .replaceAll(">", "&" + "gt;")
    .replaceAll('"', "&" + "quot;");
}

function downloadExcel(filename: string, sheets: { name: string; rows: string[][] }[]) {
  const styles = `<Styles>
    <Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF" ss:FontName="Calibri" ss:Size="11"/><Interior ss:Color="#1E4D3A" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style>
    <Style ss:ID="Title"><Font ss:Bold="1" ss:Color="#1E4D3A" ss:FontName="Calibri" ss:Size="13"/><Alignment ss:Vertical="Center"/></Style>
    <Style ss:ID="Cell"><Font ss:FontName="Calibri" ss:Size="11" ss:Color="#10243E"/><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>
    <Style ss:ID="Alt"><Font ss:FontName="Calibri" ss:Size="11" ss:Color="#10243E"/><Interior ss:Color="#F4F7FB" ss:Pattern="Solid"/><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>
  </Styles>`;
  const body = sheets
    .map((sheet) => {
      const width = Math.max(...sheet.rows.map((row) => row.length), 1);
      const columns = Array.from({ length: width }, (_, index) => {
        const longest = Math.max(...sheet.rows.map((row) => (row[index] || "").length), 8);
        return `<Column ss:Width="${Math.min(220, Math.max(70, longest * 7))}"/>`;
      }).join("");
      const rows = sheet.rows
        .map((row, rowIndex) => {
          const style = row.filter(Boolean).length === 1 ? "Title" : ["Class", "Student", "Date"].includes(row[0] || "") && row.length > 3 ? "Header" : rowIndex % 2 === 0 ? "Alt" : "Cell";
          const height = rowIndex === 0 ? 22 : 32;
          const cells = Array.from({ length: width }, (_, index) => `<Cell ss:StyleID="${style}"><Data ss:Type="String">${xml(row[index] || "")}</Data></Cell>`).join("");
          return `<Row ss:Height="${height}">${cells}</Row>`;
        })
        .join("");
      const name = xml(sheet.name).slice(0, 31);
      return `<Worksheet ss:Name="${name}"><Table>${columns}${rows}</Table></Worksheet>`;
    })
    .join("");
  const workbook = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${styles}${body}</Workbook>`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([workbook], { type: "application/vnd.ms-excel" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function pdfEscape(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)").replaceAll("°", " deg");
}

function wrapText(value: string, width: number, size: number) {
  const limit = Math.max(6, Math.floor(width / (size * 0.48)));
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  const source = words.length ? words : ["-"];
  for (const word of source) {
    const pieces = word.length > limit ? word.match(new RegExp(`.{1,${limit}}`, "g")) || [word] : [word];
    for (const piece of pieces) {
      const next = line ? `${line} ${piece}` : piece;
      if (next.length > limit && line) {
        lines.push(line);
        line = piece;
      } else {
        line = next;
      }
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function downloadPdf(filename: string, title: string, scope: string, sections: { heading: string; rows: string[][] }[]) {
  const pageWidth = 842;
  const pageHeight = 595;
  const left = 28;
  const right = 814;
  const streams: string[] = [];
  let commands: string[] = [];
  let y = 560;

  function newPage() {
    if (commands.length) streams.push(commands.join("\n"));
    commands = [];
    y = 560;
    commands.push("0.118 0.302 0.227 rg");
    commands.push(`0 ${pageHeight - 36} ${pageWidth} 36 re f`);
    commands.push("1 1 1 rg");
    commands.push(`BT /F2 13 Tf ${left} ${pageHeight - 23} Td (${pdfEscape(title)}) Tj ET`);
    commands.push(`BT /F1 9 Tf 430 ${pageHeight - 22} Td (${pdfEscape(scope)}) Tj ET`);
    commands.push("0.35 0.4 0.48 rg");
    commands.push(`BT /F1 8 Tf ${left} 16 Td (This report lists recorded visits only. It is not a diagnosis and does not state that an illness is present.) Tj ET`);
    y = 530;
  }

  function ensure(height: number) {
    if (y - height < 40) newPage();
  }

  function text(value: string, x: number, yy: number, size: number, bold = false) {
    commands.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${pdfEscape(value)}) Tj ET`);
  }

  newPage();
  for (const section of sections) {
    const headers = section.rows[0] || [];
    const body = section.rows.slice(1);
    const weights = headers.map((header) => Math.max(header.length, 8));
    const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
    const tableWidth = right - left;
    const widths = weights.map((weight) => (tableWidth * weight) / total);
    ensure(36);
    commands.push("0.118 0.302 0.227 rg");
    text(section.heading, left, y, 11, true);
    y -= 16;
    const drawRow = (cells: string[], header: boolean) => {
      const wrapped = cells.map((cell, index) => wrapText(cell || "-", widths[index] - 8, 8));
      const lines = Math.max(...wrapped.map((item) => item.length), 1);
      const height = lines * 11 + 8;
      if (y - height < 40) {
        newPage();
        commands.push("0.118 0.302 0.227 rg");
        text(`${section.heading} continued`, left, y, 11, true);
        y -= 16;
        if (!header) drawRow(headers, true);
      }
      commands.push(header ? "0.118 0.302 0.227 rg" : "0.965 0.953 0.918 rg");
      commands.push(`${left} ${y - height} ${tableWidth} ${height} re f`);
      commands.push("0.75 0.78 0.82 RG 0.4 w");
      let x = left;
      for (const width of widths) {
        commands.push(`${x} ${y - height} ${width} ${height} re S`);
        x += width;
      }
      if (header) commands.push("1 1 1 rg");
      else commands.push("0.09 0.22 0.17 rg");
      wrapped.forEach((item, index) => {
        item.forEach((line, lineIndex) => text(line, left + widths.slice(0, index).reduce((sum, width) => sum + width, 0) + 4, y - 12 - lineIndex * 11, 8, header));
      });
      y -= height;
    };
    drawRow(headers, true);
    if (body.length === 0) drawRow(headers.map((_, index) => (index === 0 ? "No records in this period." : "")), false);
    for (const row of body) drawRow(headers.map((_, index) => row[index] || ""), false);
    y -= 18;
  }
  streams.push(commands.join("\n"));

  const objects: string[] = [];
  const fontRegular = 3;
  const fontBold = 4;
  const pageIds: number[] = [];
  const contentIds: number[] = [];
  let next = 5;
  for (const stream of streams) {
    pageIds.push(next);
    contentIds.push(next + 1);
    next += 2;
  }
  objects[1] = `1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj`;
  objects[2] = `2 0 obj << /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >> endobj`;
  objects[3] = `3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj`;
  objects[4] = `4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj`;
  streams.forEach((stream, index) => {
    const pageId = pageIds[index];
    const contentId = contentIds[index];
    objects[pageId] = `${pageId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> >> endobj`;
    objects[contentId] = `${contentId} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`;
  });
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${objects[id]}\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function bothTemps(value: string, unit: "C" | "F") {
  const n = Number(value);
  if (!value.trim() || !Number.isFinite(n)) return "";
  const c = unit === "C" ? n : ((n - 32) * 5) / 9;
  const f = unit === "F" ? n : (n * 9) / 5 + 32;
  return `${c.toFixed(1)} °C / ${f.toFixed(1)} °F`;
}

function sameDay(value: string) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

function Live({ children = "Live" }: { children?: string }) {
  return <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-teal-800">{children}</span>;
}

export function AdminDesk() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [section, setSection] = useState<Section>("dashboard");
  const [familyOpen, setFamilyOpen] = useState(0);
  useEffect(() => {
    const count = () => void loadFamilyInbox({ data: { at: Date.now() } }).then((body) => setFamilyOpen(body.open)).catch(() => undefined);
    count();
    const timer = window.setInterval(count, 60000);
    return () => window.clearInterval(timer);
  }, []);
  const [dashFocus, setDashFocus] = useState<"students" | "today" | "notices" | "review" | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [lang, setLang] = useState<"en" | "hi">("en");
  const copy = COPY[lang];
  const say = (text: string) => tr(lang, text);
  const [students, setStudents] = useState<DeskStudent[]>([]);
  const [classes, setClasses] = useState<DeskClass[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [away, setAway] = useState<{ student_school_id: string; name: string; class_key: string; note: string }[]>([]);
  const [checkAgain, setCheckAgain] = useState(false);
  const [sentHome, setSentHome] = useState(false);
  const [homeReason, setHomeReason] = useState("");
  const [collectedBy, setCollectedBy] = useState("Parent");
  const [reports, setReports] = useState<DeskReport[]>([]);
  const [weekly, setWeekly] = useState<ClassReport[]>([]);
  const [monthly, setMonthly] = useState<ClassReport[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [adding, setAdding] = useState(false);
  const emptyDraft = { name: "", schoolClass: "", section: "", phone: "", dateOfBirth: "", gender: "", bloodGroup: "", heightCm: "", weightKg: "", medicalHistory: "", allergy: "" };
  const [draft, setDraft] = useState(emptyDraft);
  const [addForm, setAddForm] = useState({ admissionNumber: "", ...emptyDraft });
  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [qr, setQr] = useState("");
  const [scanning, setScanning] = useState(false);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [otherSymptom, setOtherSymptom] = useState("");
  const [injuries, setInjuries] = useState<string[]>([]);
  const [otherInjury, setOtherInjury] = useState("");
  const [temperature, setTemperature] = useState("");
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [notes, setNotes] = useState("");
  const [pattern, setPattern] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [approvingId, setApprovingId] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [noteKind] = useState<"advisory" | "emergency">("advisory");
  const [emergencyBump, setEmergencyBump] = useState(0);
  const [lastVisit, setLastVisit] = useState<{ id: string; name: string; studentSchoolId: string; sent: boolean } | null>(null);
  const [schoolPhone, setSchoolPhoneDraft] = useState("");
  const [phoneSaved, setPhoneSaved] = useState("");
  const [savedPhone, setSavedPhone] = useState<string | null>(null);
  const [ease, setEase] = useState<number | null>(null);
  const [easeNote, setEaseNote] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [loaded, setLoaded] = useState(false);
  const draftRestored = useRef(false);
  const pendingDraftStudent = useRef("");

  // A visit being typed is kept in this tab, so a refresh or a dropped connection does not lose it.
  useEffect(() => {
    if (draftRestored.current) return;
    draftRestored.current = true;
    try {
      const raw = sessionStorage.getItem(VISIT_DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<VisitDraft>;
      setSymptoms(saved.symptoms ?? []);
      setOtherSymptom(saved.otherSymptom ?? "");
      setInjuries(saved.injuries ?? []);
      setOtherInjury(saved.otherInjury ?? "");
      setTemperature(saved.temperature ?? "");
      setUnit(saved.unit === "F" ? "F" : "C");
      setNotes(saved.notes ?? "");
      setCheckAgain(Boolean(saved.checkAgain));
      setSentHome(Boolean(saved.sentHome));
      setHomeReason(saved.homeReason ?? "");
      setCollectedBy(saved.collectedBy || "Parent");
      if (saved.studentId) pendingDraftStudent.current = saved.studentId;
      setDraftNote("An unsaved visit was brought back. Check it, then Save visit.");
    } catch {
      sessionStorage.removeItem(VISIT_DRAFT_KEY);
    }
  }, []);

  useEffect(() => {
    const id = pendingDraftStudent.current;
    if (!id || selectedId) return;
    const person = students.find((student) => student.student_school_id === id);
    if (person) {
      pendingDraftStudent.current = "";
      void openStudent(person);
    }
  }, [students, selectedId]);

  useEffect(() => {
    const draftNow: VisitDraft = { studentId: selectedId, symptoms, otherSymptom, injuries, otherInjury, temperature, unit, notes, checkAgain, sentHome, homeReason, collectedBy };
    const empty = !symptoms.length && !otherSymptom && !injuries.length && !otherInjury && !temperature && !notes && !sentHome && !homeReason;
    try {
      if (empty) sessionStorage.removeItem(VISIT_DRAFT_KEY);
      else sessionStorage.setItem(VISIT_DRAFT_KEY, JSON.stringify(draftNow));
    } catch {
      // Private browsing can refuse storage. The form still works.
    }
  }, [selectedId, symptoms, otherSymptom, injuries, otherInjury, temperature, unit, notes, checkAgain, sentHome, homeReason, collectedBy]);

  async function refresh() {
    try {
      const desk = await loadDesk({ data: { at: Date.now() } });
      setStudents((desk.students ?? []).filter((student) => !hiddenStudent(student)));
      setClasses((desk.classrooms ?? []).filter((room) => !hiddenClass(room.classKey)));
      setVisits(((desk.visits ?? []) as VisitRow[]).filter((visit) => !hiddenClass(visit.class_key)));
      setAway((desk.away ?? []).filter((row) => !hiddenClass(row.class_key)));
      setReports((desk.reports ?? []).filter((report) => !hiddenClass(report.class_key)));
      setDisclaimer(desk.disclaimer || "");
      const generated = await loadClassReports({ data: { at: Date.now() } }).catch(() => null);
      setWeekly((generated?.weekly ?? []).filter((item) => !hiddenClass(item.classKey)));
      setMonthly((generated?.monthly ?? []).filter((item) => !hiddenClass(item.classKey)));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? `${err.message} The previous records were kept. This is not an empty school.` : "The records did not load. This is not an empty school.");
    } finally {
      setLoaded(true);
    }
  }

  async function toggleFollow(visit: VisitRow) {
    await setFollowUp({ data: { id: visit.id, on: !visit.follow_up } });
    await refresh();
  }

  async function finishFollow(visit: VisitRow) {
    setError("");
    try {
      await setFollowUp({ data: { id: visit.id, on: false, done: true } });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That was not saved.");
    }
  }

  useEffect(() => {
    if (sessionStorage.getItem("shis-staff") !== "open" || !sessionStorage.getItem("shis-staff-token")) {
      void navigate({ to: "/" });
      return;
    }
    void refresh().catch((err: Error) => setError(err.message));
    const timer = window.setInterval(() => {
      void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [navigate]);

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
    return () => window.removeEventListener("shis-prefs", onPrefs);
  }, []);

  const classKeys = useMemo(() => {
    const keys = new Set(students.map(classKeyOf));
    return [...keys].sort();
  }, [students]);

  const inClass = (key: string) => !classFilter || key.toUpperCase() === classFilter;

  const visibleStudents = students.filter((student) => inClass(classKeyOf(student)));
  const visibleVisits = visits.filter((visit) => inClass(visit.class_key));
  const selected = students.find((student) => student.student_school_id === selectedId) ?? null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selected && q === selected.name.trim().toLowerCase())) return [];
    return visibleStudents.filter((student) =>
      `${student.student_school_id} ${student.name} ${classKeyOf(student)}`.toLowerCase().includes(q),
    );
  }, [query, visibleStudents, selected]);

  useEffect(() => {
    if (!/^\d{6}$/.test(query.trim())) return;
    const hit = visibleStudents.filter((student) => student.student_school_id === query.trim());
    if (hit.length === 1) void openStudent(hit[0]);
  }, [query]);

  useEffect(() => {
    if (!selected) {
      setQr("");
      return;
    }
    void QRCode.toDataURL(`SHIS-ID:${selected.student_school_id}`, { margin: 1, width: 180, color: { dark: "#0e3a5d", light: "#ffffff" } }).then(setQr);
  }, [selected]);

  function signOut() {
    sessionStorage.removeItem("shis-staff");
    sessionStorage.removeItem("shis-staff-token");
    void navigate({ to: "/" });
  }

  async function openStudent(student: DeskStudent) {
    setSelectedId(student.student_school_id);
    setQuery("");
    setError("");
    setPattern("");
    const result = (await loadProfile({ data: { admissionNumber: student.student_school_id } }).catch(() => null)) as { child?: ChildProfile } | null;
    const child = result?.child;
    setProfile(child ?? null);
    setDraft({
      name: child?.name || student.name,
      schoolClass: child?.class || student.class,
      section: child?.section || student.section,
      phone: child?.phone || student.phone || "",
      dateOfBirth: child?.dateOfBirth || "",
      gender: tidyGender(child?.gender),
      bloodGroup: child?.bloodGroup || "",
      heightCm: child?.heightCm || "",
      weightKg: child?.weightKg || "",
      medicalHistory: child?.medicalHistory || "",
      allergy: child?.allergy || "",
    });
    const hint = (await loadPattern({ data: { studentSchoolId: student.student_school_id } }).catch(() => null)) as { review?: boolean; text?: string } | null;
    setPattern(hint?.review ? hint.text || "" : "");
  }

  async function saveDetails(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setError("");
    setSaved("");
    setBusy(true);
    try {
      await updateStudent({
        data: {
          admissionNumber: selected.student_school_id,
          name: draft.name,
          class: draft.schoolClass,
          section: draft.section,
          phone: draft.phone,
          dateOfBirth: draft.dateOfBirth,
          bloodGroup: draft.bloodGroup,
          medicalHistory: draft.medicalHistory,
          gender: draft.gender,
          heightCm: draft.heightCm,
          weightKg: draft.weightKg,
          allergy: draft.allergy,
        },
      });
      setSaved(say("Details saved. The parent password is the last 4 digits of the phone."));
      await refresh();
      const result = (await loadProfile({ data: { admissionNumber: selected.student_school_id } }).catch(() => null)) as { child?: ChildProfile } | null;
      if (result?.child) setProfile(result.child);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The details were not saved.");
    } finally {
      setBusy(false);
    }
  }

  async function addNewStudent(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaved("");
    setBusy(true);
    try {
      await addStudent({
        data: {
          admissionNumber: addForm.admissionNumber,
          name: addForm.name,
          class: addForm.schoolClass,
          section: addForm.section,
          phone: addForm.phone,
          dateOfBirth: addForm.dateOfBirth,
          bloodGroup: addForm.bloodGroup,
          medicalHistory: addForm.medicalHistory,
          gender: addForm.gender,
          heightCm: addForm.heightCm,
          weightKg: addForm.weightKg,
        },
      });
      setAddForm({ admissionNumber: "", ...emptyDraft });
      setAdding(false);
      setSaved(say("Student added. The parent password is the last 4 digits of the phone."));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The student was not added.");
    } finally {
      setBusy(false);
    }
  }

  async function removeStudent() {
    if (!selected) return;
    const sure = window.confirm(`Remove ${selected.name} from the active roll? Past visits stay on record.`);
    if (!sure) return;
    setError("");
    setSaved("");
    setBusy(true);
    try {
      await leaveStudent({ data: { admissionNumber: selected.student_school_id } });
      setSelectedId("");
      setProfile(null);
      setSaved(say("Student removed from the active roll. Past visits stay on record."));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The student was not removed.");
    } finally {
      setBusy(false);
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file || !selected) return;
    setError("");
    setSaved("");
    setPhotoBusy(true);
    try {
      const photo = await shrinkPhoto(file);
      const gender = tidyGender(profile?.gender);
      await saveProfile({
        data: {
          admissionNumber: selected.student_school_id,
          dateOfBirth: profile?.dateOfBirth || "",
          bloodGroup: profile?.bloodGroup || "",
          medicalHistory: profile?.medicalHistory || "",
          gender,
          heightCm: profile?.heightCm || "",
          weightKg: profile?.weightKg || "",
          photo,
        },
      });
      setProfile((current) => ({ ...(current ?? {}), name: selected.name, photo }));
      setSaved(`Photo saved for ${selected.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The photo was not saved.");
    } finally {
      setPhotoBusy(false);
    }
  }

  useEffect(() => {
    void loadSchoolPhone()
      .then((body) => { setSchoolPhoneDraft(body.phone || ""); setSavedPhone(body.phone || ""); })
      .catch(() => undefined);
  }, []);

  /** The medical room number: shown in the site's top bar, on emergency cards and on a parent's emergency alert. */
  function phoneForm() {
    return (
      <form
        className="emergency-phone"
        onSubmit={(event) => {
          event.preventDefault();
          setPhoneSaved("");
          void setSchoolPhone({ data: { phone: schoolPhone } })
            .then((body) => { setSchoolPhoneDraft(body.phone); setSavedPhone(body.phone); setPhoneSaved(say("Saved. Parents see this number in an emergency.")); })
            .catch((err: Error) => setError(err.message || "Not saved."));
        }}
      >
        <label className="grid gap-1 text-sm">
          {say("Medical room phone shown to parents in an emergency")}
          <span className="flex gap-2">
            <input value={schoolPhone} onChange={(event) => setSchoolPhoneDraft(event.target.value)} inputMode="tel" placeholder="011-2345 6789" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900" />
            <button type="submit" className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white">{say("Save")}</button>
          </span>
        </label>
        {phoneSaved ? <p className="text-xs font-semibold">✓ {phoneSaved}</p> : null}
      </form>
    );
  }

  /** One place for the three choices on a medical room log: approve, disapprove, or emergency. */
  async function decide(visit: { id: string; name?: string | null; student_school_id: string }, kind: "approve" | "disapprove" | "emergency", note = "") {
    const who = visit.name || visit.student_school_id;
    const by = sessionStorage.getItem("shis-staff-name") || "Medical room";
    setSaved("");
    setError("");
    setApprovingId(visit.id);
    try {
      if (kind === "approve") {
        await approveVisit({ data: { id: visit.id, note, approvedBy: by } });
        setSaved(note ? `${who} approved. The parent gets an alert and the note.` : `${who} approved. The parent gets an alert.`);
      } else if (kind === "disapprove") {
        await dismissVisit({ data: { id: visit.id, note } });
        setSaved(note ? `${who} disapproved. The parent sees the note, with no alert.` : `${who} disapproved. No note and no alert.`);
      } else {
        const result = await raiseEmergency({ data: { visitId: visit.id, by } });
        setSaved(
          result.phones > 0
            ? `EMERGENCY raised for ${who}. The parent's portal is sounding a siren and ${result.phones} phone${result.phones === 1 ? "" : "s"} got an alert. Call the parent now.`
            : `EMERGENCY raised for ${who}. The parent's portal sounds a siren when it is open. They have no phone alerts on, so call the parent now.`,
        );
        setEmergencyBump((value) => value + 1);
      }
      setLastVisit((current) => (current?.id === visit.id ? null : current));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That choice was not saved.");
    } finally {
      setApprovingId("");
    }
  }

  async function raiseForSelected() {
    if (!selected) {
      setError("Choose the student in Student file first.");
      return;
    }
    setSaved("");
    setError("");
    setBusy(true);
    try {
      const result = await raiseEmergency({ data: { studentSchoolId: selected.student_school_id, by: sessionStorage.getItem("shis-staff-name") || "Medical room" } });
      setSaved(
        result.phones > 0
          ? `EMERGENCY raised for ${selected.name}. Siren on the parent's portal and an alert on ${result.phones} phone${result.phones === 1 ? "" : "s"}. Call the parent now.`
          : `EMERGENCY raised for ${selected.name}. The parent has no phone alerts on, so call the parent now.`,
      );
      setEmergencyBump((value) => value + 1);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The emergency was not raised.");
    } finally {
      setBusy(false);
    }
  }

  async function sendNote(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) {
      setError("Choose the student in Student file first.");
      return;
    }
    const text = noteText.trim();
    if (!text) {
      setError("Write the note for the parent.");
      return;
    }
    setError("");
    setSaved("");
    setBusy(true);
    try {
      await sendParentNote({ data: { studentSchoolId: selected.student_school_id, text, kind: noteKind } });
      setNoteText("");
      setSaved(`Note sent to the parent of ${selected.name}. They can reply in their own words.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The note was not sent.");
    } finally {
      setBusy(false);
    }
  }

  async function onVisit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) {
      setError("Choose a student first.");
      return;
    }
    const symptomList = [...symptoms, otherSymptom.trim()].filter(Boolean);
    const injuryList = [...injuries, otherInjury.trim()].filter(Boolean);
    const noSymptomOk = notes === "Bunking" || notes === "Healthy";
    if (symptomList.length === 0 && injuryList.length === 0 && !noSymptomOk) {
      setError("Choose at least one symptom or injury, or choose the note Bunking or Healthy.");
      return;
    }
    if (!notes) {
      setError("Choose a note.");
      return;
    }
    const shownTemp = bothTemps(temperature, unit);
    const reason = homeReason.trim() || [...symptomList, ...injuryList].join(", ") || notes;
    if (sentHome && !reason) {
      setError("Write why the student left school.");
      return;
    }
    const action = sentHome ? leftSchoolAction(reason, collectedBy) : "Recorded in the medical room";
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const result = (await saveVisit({
        data: {
          studentSchoolId: selected.student_school_id,
          symptoms: symptomList,
          injuries: injuryList,
          temperature: shownTemp,
          notes,
          action,
          followUp: checkAgain || notes === "Must see a doctor",
        },
      })) as { id?: string; parentNotified?: boolean; classKey?: string; risk?: { label?: string } };
      if (result.id) setLastVisit({ id: result.id, name: selected.name, studentSchoolId: selected.student_school_id, sent: Boolean(result.parentNotified) });
      setSymptoms([]);
      setOtherSymptom("");
      setInjuries([]);
      setOtherInjury("");
      setTemperature("");
      setNotes("");
      setCheckAgain(false);
      setSentHome(false);
      setHomeReason("");
      setCollectedBy("Parent");
      setDraftNote("");
      try {
        sessionStorage.removeItem(VISIT_DRAFT_KEY);
      } catch {
        // Nothing to clear.
      }
      setSaved(
        sentHome
          ? `Visit saved. ${selected.name} is logged as having left school half day: ${reason}.`
          : 
        result.parentNotified
          ? "Visit saved. The parent was notified. This is not a diagnosis."
          : "Visit saved. No parent notice was sent. A person must approve a notice before it is sent.",
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the visit");
    } finally {
      setBusy(false);
    }
  }

  async function startScan() {
    const Detector = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot scan a QR code. Type the admission number.");
      return;
    }
    setScanning(true);
    setError("");
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    await video.play();
    const detector = new Detector({ formats: ["qr_code"] });
    const started = Date.now();
    const tick = async () => {
      if (!videoRef.current || Date.now() - started > 20000) {
        stream.getTracks().forEach((track) => track.stop());
        setScanning(false);
        return;
      }
      const found = await detector.detect(video).catch(() => []);
      const raw = found[0]?.rawValue || "";
      const id = raw.match(/\d{6}/)?.[0];
      if (id) {
        stream.getTracks().forEach((track) => track.stop());
        setScanning(false);
        const student = students.find((item) => item.student_school_id === id);
        if (!student) setError("That QR code is not an active student in this school.");
        else await openStudent(student);
        return;
      }
      window.setTimeout(() => void tick(), 400);
    };
    void tick();
  }

  const todayVisits = visibleVisits.filter((visit) => sameDay(visit.visited_at));
  const pending = visibleVisits.filter((visit) => visit.alert_status === "draft");
  const reviewClasses = classes.filter((room) => inClass(room.classKey) && room.band !== "low");
  const followUps = visibleVisits.filter((visit) => (visit.follow_up || visit.notes === "Must see a doctor") && !visit.follow_done_at);
  const leftToday = todayVisits.filter((visit) => leftSchool(visit.action));

  function reportRows(items: ClassReport[]) {
    const summary = [["Class", "Students on roll", "Visits", "Students seen", "Symptoms most often", "Injuries most often", "Remark"]];
    const students = [["Student", "Admission number", "Class", "Visits", "Symptoms", "Injuries", "Latest note"]];
    const rows = [["Date", "Time", "Admission number", "Student", "Class", "Symptoms", "Injuries", "Temperature", "Staff note"]];
    const people = new Map<string, { name: string; id: string; classKey: string; visits: number; symptoms: string[]; injuries: string[]; note: string }>();
    for (const item of items) {
      const symptoms = item.rows.flatMap((row) => row.symptoms);
      const injuries = item.rows.flatMap((row) => row.injuries);
      const seen = new Set(item.rows.map((row) => row.admissionNumber)).size;
      summary.push([
        item.classKey,
        String(item.classSize),
        String(item.visits),
        String(seen),
        tally(symptoms),
        tally(injuries),
        "Pattern summary only. Not a diagnosis.",
      ]);
      for (const row of item.rows) {
        const person = people.get(row.admissionNumber) ?? { name: row.name, id: row.admissionNumber, classKey: item.classKey, visits: 0, symptoms: [], injuries: [], note: "" };
        person.visits += 1;
        person.symptoms.push(...row.symptoms);
        person.injuries.push(...row.injuries);
        if (row.notes) person.note = row.notes;
        people.set(row.admissionNumber, person);
        const when = new Date(row.visitedAt);
        rows.push([
          when.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
          when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          row.admissionNumber,
          row.name,
          item.classKey,
          row.symptoms.join(", ") || "None",
          row.injuries.join(", ") || "None",
          row.temperature || "Not recorded",
          row.notes || "None",
        ]);
      }
    }
    for (const person of [...people.values()].sort((left, right) => left.classKey.localeCompare(right.classKey) || left.name.localeCompare(right.name))) {
      students.push([person.name, person.id, person.classKey, String(person.visits), tally(person.symptoms), tally(person.injuries), person.note || "None"]);
    }
    return { summary, students, rows };
  }

  const scopedWeekly = weekly.filter((item) => inClass(item.classKey));
  const scopedMonthly = monthly.filter((item) => inClass(item.classKey));

  const current = NAV.find((item) => item.id === section) ?? NAV[0];
  const todayLabel = new Date().toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const dark = theme === "dark";
  const hour = new Date().getHours();
  const greeting = lang === "hi"
    ? hour < 12 ? "सुप्रभात" : hour < 17 ? "नमस्कार" : "शुभ संध्या"
    : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const heroTone = (["signin", "updates", "health", "about"] as const)[Math.max(0, NAV.indexOf(current)) % 4];
  return (
    <div className={`lg-app flex h-full min-h-0 w-full max-w-full overflow-hidden ${dark ? "lg-app-dark" : "text-[#16382c]"}`}>
      <aside className="shis-rail lg-glass m-2 flex shrink-0 flex-col overflow-y-auto overflow-x-hidden rounded-[1.4rem]">
        <div className={`flex flex-col gap-1 border-b px-1.5 py-2 lg:px-3 ${dark ? "border-white/10 bg-white/5" : "border-white/40 bg-white/40"}`}>
          <div className="flex items-center justify-center gap-2 lg:justify-start">
            <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
            <img src="/care360-logo.png" alt="Care360" className="shis-rail-label" />
          </div>
          <div className="shis-rail-block text-left">
            <p className={`text-sm font-semibold leading-none ${dark ? "text-white" : "text-[#0e3a5d]"}`}>SHIS</p>
            <p className={`mt-1 text-[11px] leading-snug ${dark ? "text-sky-100" : "text-[#0e3a5d]/80"}`}>{copy.shis}</p>
          </div>
        </div>
        <nav className="grid gap-1 px-1.5 py-2">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={copy[item.label]}
              onClick={() => setSection(item.id)}
              className={`relative flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold lg:justify-start ${section === item.id ? "bg-[#1e4d3a] text-[#f6f3ea]" : dark ? "text-[#f6f3ea] hover:bg-white/10" : "text-[#1e4d3a] hover:bg-white/70"}`}
            >
              <item.icon className="size-4 shrink-0" />
              <span className="shis-rail-label truncate">{copy[item.label]}</span>
              {item.id === "parents" && familyOpen > 0 ? (
                <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white lg:static">{familyOpen}</span>
              ) : null}
              {item.id === "alerts" && pending.length > 0 ? (
                <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white lg:static">{pending.length}</span>
              ) : null}
            </button>
          ))}
        </nav>
        <div className={`mt-auto grid gap-1 border-t p-1.5 lg:p-3 ${dark ? "border-white/10" : "border-white/40"}`}>
          <details className="shis-rail-block group rounded-xl">
            <summary className={`flex cursor-pointer list-none items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] font-medium lg:gap-2 lg:px-3 lg:text-left lg:text-sm ${dark ? "text-white/80 hover:bg-white/10" : "text-slate-700 hover:bg-white/80"}`}>
              <span className="text-sm transition group-open:rotate-90">▸</span>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
              </svg>
            </summary>
            <div className={`mt-1 grid gap-2 rounded-xl p-2 text-left text-xs ${dark ? "bg-white/10 text-white" : "bg-[#f6f3ea] text-slate-700"}`}>
              <details className="group/look">
                <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold">
                  <span className="transition group-open/look:rotate-90">▸</span>
                  {copy.appearance}
                </summary>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => { setTheme("light"); applyPrefs("light", lang); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${theme === "light" ? "border-amber-300 bg-white text-[#1e4d3a]" : dark ? "border-white/20 bg-transparent text-white" : "border-transparent bg-white/70 text-slate-600"}`}>{copy.light}</button>
                  <button type="button" onClick={() => { setTheme("dark"); applyPrefs("dark", lang); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${theme === "dark" ? "border-amber-300 bg-white text-[#1e4d3a]" : dark ? "border-white/20 bg-transparent text-white" : "border-transparent bg-white/70 text-slate-600"}`}>{copy.dark}</button>
                </div>
              </details>
              <details className="group/lang">
                <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold">
                  <span className="transition group-open/lang:rotate-90">▸</span>
                  {copy.language}
                </summary>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => { setLang("en"); applyPrefs(theme, "en"); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${lang === "en" ? "border-amber-300 bg-white text-[#1e4d3a]" : dark ? "border-white/20 bg-transparent text-white" : "border-transparent bg-white/70 text-slate-600"}`}>English</button>
                  <button type="button" onClick={() => { setLang("hi"); applyPrefs(theme, "hi"); }} className={`rounded-lg border-2 px-2 py-1.5 font-semibold ${lang === "hi" ? "border-amber-300 bg-white text-[#1e4d3a]" : dark ? "border-white/20 bg-transparent text-white" : "border-transparent bg-white/70 text-slate-600"}`}>हिन्दी</button>
                </div>
              </details>
              <CursorChoice hindi={lang === "hi"} />
            </div>
          </details>
          <Link to="/" className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] font-medium lg:flex-row lg:gap-2 lg:px-3 lg:text-left lg:text-sm ${dark ? "text-white/80 hover:bg-white/10" : "text-slate-700 hover:bg-white/80"}`}>
            <Home className="size-4" /> <span className="shis-rail-label">{copy.home}</span>
          </Link>
          <button type="button" onClick={signOut} className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] font-medium lg:flex-row lg:gap-2 lg:px-3 lg:text-left lg:text-sm ${dark ? "text-white/80 hover:bg-white/10" : "text-slate-700 hover:bg-white/80"}`}>
            <LogOut className="size-4" /> <span className="shis-rail-label">{copy.signOut}</span>
          </button>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className={`lg-glass mx-2 mt-2 flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-2 rounded-[1.4rem] px-3 py-2 lg:flex-nowrap lg:px-5 ${dark ? "text-white" : "text-[#16382c]"}`}>
          <div className="hidden min-w-0 items-center gap-3 sm:flex">
            <img src="/care360-logo.png" alt="Care360" className="hidden sm:block" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">SHIS · {copy.shis}</p>
              <p className="flex items-center gap-1.5 truncate text-xs opacity-80">
                <current.icon className="size-3.5 shrink-0" />
                {copy[current.label]}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <ClassPicker value={classFilter} onChange={setClassFilter} keys={classKeys} allLabel={copy.all} />
          </div>
          <p className={`hidden truncate text-sm xl:block ${dark ? "text-white/80" : "text-[#1e4d3a]"}`}>{todayLabel}</p>
        </header>
        <main className={`desk-main min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden ${dark ? "text-white" : "text-[#16382c]"}`}>
          <div className="grid min-w-0 gap-4 p-3 lg:p-6">
            <section className="desk-hero" data-tone={heroTone}>
              <span className="warm-dot warm-dot-a" aria-hidden="true" />
              <span className="warm-dot warm-dot-b" aria-hidden="true" />
              <span className="tone-blob tone-blob-lg" aria-hidden="true"><current.icon className="size-6" /></span>
              <div className="min-w-0">
                <p className="warm-label tone-kicker">{greeting} · {lang === "hi" ? "मेडिकल रूम" : "Medical room"}</p>
                <div className="mt-1"><GlassTitle as="h1" text={copy[current.label]} className="font-display text-3xl leading-tight" /></div>
                <p className="desk-hero-date">{todayLabel}{classFilter ? ` · ${lang === "hi" ? "कक्षा" : "Class"} ${classFilter}` : ""}</p>
              </div>
            </section>
            {error ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{friendlyError(error)}</p> : null}
            {saved ? (
              <p className="flex items-start justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">
                <span>{saved}</span>
                <button type="button" aria-label="Close" onClick={() => setSaved("")} className="shrink-0 text-lg leading-none text-teal-900">×</button>
              </p>
            ) : null}
            <EmergencyBoard lang={lang} bump={emergencyBump} onError={setError} />
            {lastVisit ? (
              <div className="decision-card" role="group" aria-label={say("What next?")}>
                <div className="min-w-0">
                  <p className="font-semibold">{say("Visit saved for")} {lastVisit.name} · {lastVisit.studentSchoolId}</p>
                  <p className="text-sm opacity-80">{lastVisit.sent ? say("The parent was already told about this visit. Raise an emergency if it is serious.") : say("What should happen with this log?")}</p>
                </div>
                <div className="decision-buttons">
                  {!lastVisit.sent ? (
                    <>
                      <button type="button" disabled={approvingId === lastVisit.id} className="decision-approve" onClick={() => void decide({ id: lastVisit.id, name: lastVisit.name, student_school_id: lastVisit.studentSchoolId }, "approve")}>{say("Approve")}</button>
                      <button type="button" disabled={approvingId === lastVisit.id} className="decision-disapprove" onClick={() => void decide({ id: lastVisit.id, name: lastVisit.name, student_school_id: lastVisit.studentSchoolId }, "disapprove")}>{say("Disapprove")}</button>
                    </>
                  ) : null}
                  <button type="button" disabled={approvingId === lastVisit.id} className="decision-emergency" onClick={() => void decide({ id: lastVisit.id, name: lastVisit.name, student_school_id: lastVisit.studentSchoolId }, "emergency")}>🚨 {say("Emergency")}</button>
                  <button type="button" aria-label={say("Decide later")} className="decision-later" onClick={() => setLastVisit(null)}>{say("Later")}</button>
                </div>
              </div>
            ) : null}
            <DemoBanner />
            {disclaimer ? <p className={`text-sm ${dark ? "text-white/80" : "text-[#3d6a54]"}`}>{lang === "hi" ? copy.disclaimer : disclaimer}</p> : null}

            {section === "dashboard" ? (
              <section className="grid gap-4">
                {!loaded ? <LoadingCards count={4} /> : null}
                <div className={`stat-grid grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4 ${loaded ? "" : "hidden"}`}>
                  <Stat label={copy.students} value={String(visibleStudents.length)} note={classFilter || copy.noteStudents} tone="teal" icon={Users} selected={dashFocus === "students"} onSelect={() => setDashFocus((current) => current === "students" ? null : "students")} />
                  <Stat label={copy.today} value={String(todayVisits.length)} note={copy.noteToday} tone="blue" icon={ClipboardPlus} selected={dashFocus === "today"} onSelect={() => setDashFocus((current) => current === "today" ? null : "today")} />
                  <Stat label={copy.notices} value={String(pending.length)} note={copy.noteNotices} tone="amber" icon={Bell} selected={dashFocus === "notices"} onSelect={() => setDashFocus((current) => current === "notices" ? null : "notices")} />
                  <Stat label={copy.review} value={String(reviewClasses.length)} note={copy.noteReview} tone="rose" icon={Activity} selected={dashFocus === "review"} onSelect={() => setDashFocus((current) => current === "review" ? null : "review")} />
                </div>
                {loaded && savedPhone !== null ? (
                  <Panel title={say("Medical room phone")}>
                    <p className={`mb-3 text-sm ${savedPhone ? "text-slate-600" : "font-semibold text-amber-800"}`}>
                      {savedPhone
                        ? `${say("Now showing")}: ${savedPhone}. ${say("It is in the site's top bar, on emergency cards and on a parent's emergency alert.")}`
                        : say("Not added yet. Until it is, the site's Call button says the number is not on file.")}
                    </p>
                    {phoneForm()}
                  </Panel>
                ) : null}
                {dashFocus === "students" ? (
                  <Panel title={copy.students}>
                    {visibleStudents.length === 0 ? <p className="text-sm text-slate-500">{say("No visits in this view.")}</p> : (
                      <ul className="grid gap-1">
                        {visibleStudents.map((student) => (
                          <li key={student.id}>
                            <button type="button" onClick={() => { void openStudent(student); setSection("students"); }} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/70">
                              <span className="font-semibold">{student.name}</span>
                              <span className="mt-0.5 block text-xs text-slate-500">{student.student_school_id} · Class {classKeyOf(student)}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                ) : null}
                {dashFocus === "today" ? (
                  <Panel title={copy.today}>
                    <VisitTable visits={todayVisits} lang={lang} onFollow={toggleFollow} />
                  </Panel>
                ) : null}
                {dashFocus === "notices" ? (
                  <Panel title={copy.notices}>
                    <VisitTable visits={pending} lang={lang} showParent onFollow={toggleFollow} />
                  </Panel>
                ) : null}
                {dashFocus === "review" ? (
                  <Panel title={copy.review}>
                    {reviewClasses.length === 0 ? <p className="text-sm text-slate-500">{say("No class is above the usual pattern.")}</p> : (
                      <ul className="grid gap-2">
                        {reviewClasses.map((room) => (
                          <li key={room.classKey}>
                            <button type="button" onClick={() => { setClassFilter(room.classKey); setSection("classes"); }} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left">
                              <span className="block text-sm font-semibold">Class {room.classKey}</span>
                              <span className="block text-xs text-slate-500">{room.label}. {room.reason}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                ) : null}
                {dashFocus || leftToday.length === 0 ? null : (
                  <LeftTodayPanel visits={leftToday} lang={lang} onOpen={(visit) => { const person = students.find((student) => student.student_school_id === visit.student_school_id); if (person) { void openStudent(person); setSection("students"); } }} />
                )}
                {dashFocus ? null : (
                <div className="grid gap-4 xl:grid-cols-[1.5fr_0.7fr]">
                  <Panel title={say("Recent visits")}>
                    <VisitTable visits={visibleVisits.slice(0, 8)} lang={lang} onFollow={toggleFollow} />
                  </Panel>
                  <Panel title={say("Classes to review")}>
                    {reviewClasses.length === 0 ? <p className="text-sm text-slate-500">{say("No class is above the usual pattern.")}</p> : null}
                    <ul className="grid gap-2">
                      {reviewClasses.map((room) => (
                        <li key={room.classKey}>
                          <button type="button" onClick={() => { setClassFilter(room.classKey); setSection("classes"); }} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-teal-600">
                            <span className="block text-sm font-semibold">Class {room.classKey}</span>
                            <span className="block text-xs text-slate-500">{room.label}. {room.reason}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </div>
                )}
              </section>
            ) : null}

            {section === "students" ? (
              <section className="student-file">
                <Panel title={say("Find a student")}>
                  <div className="student-search">
                    <div className="relative min-w-0 w-full">
                      <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" />
                      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={say("Name or admission number")} className="w-full min-w-0 rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm" />
                    </div>
                    <div className="student-search-actions">
                      <button type="button" onClick={() => void startScan()} className="rounded-lg bg-[#0e3a5d] px-3 py-2 text-sm font-semibold text-white">{say("Scan QR")}</button>
                      <button type="button" onClick={() => setAdding((open) => !open)} className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white">{say("Add student")}</button>
                    </div>
                  </div>
                  {scanning ? <p className="mt-2 text-xs text-slate-500">{say("Point the camera at the student QR code.")}</p> : null}
                  {adding ? (
                    <form onSubmit={addNewStudent} className="mt-3 grid min-w-0 gap-2 rounded-xl bg-[#f6f3ea] p-3">
                      <input value={addForm.admissionNumber} onChange={(event) => setAddForm({ ...addForm, admissionNumber: event.target.value })} placeholder={say("Admission number")} inputMode="numeric" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      <input value={addForm.name} onChange={(event) => setAddForm({ ...addForm, name: event.target.value })} placeholder={say("Name")} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      <div className="grid grid-cols-2 gap-2">
                        <input value={addForm.schoolClass} onChange={(event) => setAddForm({ ...addForm, schoolClass: event.target.value })} placeholder={say("Class")} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                        <input value={addForm.section} onChange={(event) => setAddForm({ ...addForm, section: event.target.value })} placeholder={say("Section")} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      </div>
                      <input value={addForm.phone} onChange={(event) => setAddForm({ ...addForm, phone: event.target.value })} placeholder={say("Parent phone")} inputMode="numeric" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      <input value={addForm.dateOfBirth} onChange={(event) => setAddForm({ ...addForm, dateOfBirth: event.target.value })} placeholder="DD-MM-YYYY" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
                      {saved ? <p role="status" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">✓ {saved}</p> : null}
                      {error ? <p role="alert" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{friendlyError(error)}</p> : null}
                      <button type="submit" disabled={busy} className="rounded-lg bg-[#1e4d3a] py-2 text-sm font-semibold text-white">{busy ? say("Saving…") : say("Add student")}</button>
                    </form>
                  ) : null}
                  <video ref={videoRef} className={scanning ? "mt-3 aspect-video w-full rounded-lg bg-black" : "hidden"} muted playsInline />
                  <ul className="student-list">
                    {(query.trim() ? matches : visibleStudents).map((student) => (
                      <li key={student.id} className="min-w-0">
                        <button type="button" onClick={() => void openStudent(student)} className={`w-full max-w-full overflow-hidden rounded-xl px-3 py-2 text-left text-sm ${selectedId === student.student_school_id ? "bg-[#1e4d3a] text-[#f6f3ea]" : dark ? "text-[#f6f3ea] hover:bg-white/10" : "text-[#16382c] hover:bg-[#1e4d3a]/10"}`}>
                          <span className="block truncate font-semibold">{student.name}</span>
                          <span className={`mt-0.5 block truncate text-xs ${selectedId === student.student_school_id ? "text-[#f6f3ea]" : dark ? "text-[#f6f3ea]/80" : "text-[#3d5c4a]"}`}>{student.student_school_id} · Class {classKeyOf(student)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel title={say("Student photo and record")}>
                  {!selected ? <p className="text-sm text-slate-500">{say("Search for a student. The photo upload is on this page, under their name.")}</p> : null}
                  {selected ? (
                    <div className="student-record">
                      <div className="student-side">
                        {profile?.photo ? (
                          <div className="student-photo">
                            <img src={profile.photo} alt="" />
                          </div>
                        ) : (
                          <div className="student-photo student-photo-empty">{say("No photo yet")}</div>
                        )}
                        <label className="inline-flex cursor-pointer rounded-lg bg-[#0e3a5d] px-3 py-2 text-center text-sm font-semibold text-white">
                          {photoBusy ? say("Saving photo…") : say("Upload student photo")}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            disabled={photoBusy}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              void onPhoto(file);
                            }}
                          />
                        </label>
                        <p className="text-xs text-slate-500">{say("JPEG or PNG. This is the picture the parent sees.")}</p>
                        {qr ? <img src={qr} alt={`QR code for admission ${selected.student_school_id}`} className="student-qr" /> : null}
                      </div>
                      <form onSubmit={saveDetails} className="student-fields">
                        <label className="student-span grid min-w-0 gap-1">{say("Allergy")}<input value={draft.allergy} onChange={(event) => setDraft({ ...draft, allergy: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="student-span grid min-w-0 gap-1">{say("Known conditions")}<input value={draft.medicalHistory} onChange={(event) => setDraft({ ...draft, medicalHistory: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Name")}<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("School ID")}<input value={selected.student_school_id} readOnly className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Class")}<input value={draft.schoolClass} onChange={(event) => setDraft({ ...draft, schoolClass: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Section")}<input value={draft.section} onChange={(event) => setDraft({ ...draft, section: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Date of birth")}<input value={draft.dateOfBirth} onChange={(event) => setDraft({ ...draft, dateOfBirth: event.target.value })} placeholder="DD-MM-YYYY" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Gender")}
                          <select value={draft.gender} onChange={(event) => setDraft({ ...draft, gender: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5">
                            <option value="">{say("Not recorded")}</option>
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Other">Other</option>
                          </select>
                        </label>
                        <label className="grid min-w-0 gap-1">{say("Blood group")}<input value={draft.bloodGroup} onChange={(event) => setDraft({ ...draft, bloodGroup: event.target.value })} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Parent phone")}<input value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} inputMode="numeric" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Height")}<input value={draft.heightCm} onChange={(event) => setDraft({ ...draft, heightCm: event.target.value })} placeholder="cm" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">{say("Weight")}<input value={draft.weightKg} onChange={(event) => setDraft({ ...draft, weightKg: event.target.value })} placeholder="kg" className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <label className="grid min-w-0 gap-1">BMI<input value={profile?.bmi || say("Not recorded")} readOnly className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5" /></label>
                        <div className="student-span flex flex-wrap gap-2">
                          {saved ? <p role="status" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">✓ {saved}</p> : null}
                          {error ? <p role="alert" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{friendlyError(error)}</p> : null}
                          <button type="submit" disabled={busy} className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white">{busy ? say("Saving…") : say("Save details")}</button>
                          <button type="button" onClick={() => void removeStudent()} className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700">{say("Remove from roll")}</button>
                        </div>
                      </form>
                    </div>
                  ) : null}
                  {pattern ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{pattern}</p> : null}
                </Panel>
                {selected ? <CarePanel key={selected.student_school_id} studentSchoolId={selected.student_school_id} lang={lang} /> : null}
              </section>
            ) : null}

            {section === "room" ? (
              <section className="grid gap-4 lg:grid-cols-2">
                <Panel title={say("New medical visit")}>
                  <form onSubmit={onVisit} className="grid gap-3">
                    <p className="text-sm text-slate-600">{selected ? `${selected.name} · ${selected.student_school_id}` : say("Choose the student from Students, or search here.")}</p>
                    {draftNote ? <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">{say(draftNote)}</p> : null}
                    {profile ? (
                      <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-[#12211c]">
                        {say("Allergy")}: {profile.allergy || say("None recorded")}. {say("Known conditions")}: {profile.medicalHistory || say("None recorded")}. {say("Parent phone")}: {profile.phone || say("Not recorded")}. {say("Medicine")}: {profile.medicinePermission === "allow" ? say("May be given") : profile.medicinePermission === "do_not_give" ? say("Do not give") : say("Not set")}.
                      </p>
                    ) : null}
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={say("Search student")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <div className="grid grid-cols-3 gap-2">
                      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"].map((key) => (
                        <button
                          key={key}
                          type="button"
                          className="min-h-12 rounded-xl bg-[#f6f3ea] text-lg font-semibold text-[#12211c]"
                          onClick={() => {
                            if (key === "C") setQuery("");
                            else if (key === "⌫") setQuery((current) => current.replace(/\D/g, "").slice(0, -1));
                            else setQuery((current) => (current.replace(/\D/g, "") + key).slice(0, 6));
                          }}
                        >
                          {key}
                        </button>
                      ))}
                    </div>
                    {matches.slice(0, 6).map((student) => (
                      <button key={student.id} type="button" onClick={() => void openStudent(student)} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
                        {student.name} · {student.student_school_id}
                      </button>
                    ))}
                    <p className="text-sm font-medium">{say("Symptoms")}</p>
                    <div className="flex flex-wrap gap-2">
                      {SYMPTOMS.map((item) => (
                        <button key={item} type="button" onClick={() => setSymptoms((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} className={`rounded-full px-3 py-1.5 text-sm text-[#12211c] ${symptoms.includes(item) ? "bg-teal-700 !text-white" : "bg-slate-100"}`}>{say(item)}</button>
                      ))}
                    </div>
                    <input value={otherSymptom} onChange={(event) => setOtherSymptom(event.target.value)} placeholder={say("Other symptom")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <p className="text-sm font-medium">{say("Injury")}</p>
                    <div className="flex flex-wrap gap-2">
                      {INJURIES.map((item) => (
                        <button key={item} type="button" onClick={() => setInjuries((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} className={`rounded-full px-3 py-1.5 text-sm text-[#12211c] ${injuries.includes(item) ? "bg-[#0e3a5d] !text-white" : "bg-slate-100"}`}>{say(item)}</button>
                      ))}
                    </div>
                    <input value={otherInjury} onChange={(event) => setOtherInjury(event.target.value)} placeholder={say("Other injury")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <div className="flex gap-2">
                      <input value={temperature} onChange={(event) => setTemperature(event.target.value)} inputMode="decimal" placeholder={say("Temperature")} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <button type="button" onClick={() => setUnit("C")} className={`rounded-lg px-3 text-sm text-[#12211c] ${unit === "C" ? "bg-teal-700 !text-white" : "bg-slate-100"}`}>°C</button>
                      <button type="button" onClick={() => setUnit("F")} className={`rounded-lg px-3 text-sm text-[#12211c] ${unit === "F" ? "bg-teal-700 !text-white" : "bg-slate-100"}`}>°F</button>
                    </div>
                    <p className="text-xs text-slate-500">{bothTemps(temperature, unit) || say("Temperature is optional.")}</p>
                    <p className="text-sm font-medium">{say("Staff note")}</p>
                    <div className="grid gap-2">
                      {NOTES.map((note) => (
                        <button key={note} type="button" onClick={() => setNotes(note)} className={`rounded-lg border px-3 py-2 text-left text-sm ${notes === note ? "border-teal-700 bg-teal-50" : "border-slate-200"}`}>{say(note)}</button>
                      ))}
                    </div>
                    <button type="button" aria-pressed={sentHome} onClick={() => setSentHome((on) => !on)} className={`left-school-toggle rounded-lg border px-3 py-2 text-left text-sm font-semibold ${sentHome ? "border-rose-500 bg-rose-50 text-rose-800" : "border-slate-200"}`}>
                      {sentHome ? "✓ " : ""}{say("Sent home early")} · {say("Left half day")}
                    </button>
                    {sentHome ? (
                      <div className="grid gap-2 rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-sm text-[#12211c]">
                        <label className="grid gap-1 font-medium">
                          {say("Reason (filled from the symptoms and injuries above)")}
                          <input value={homeReason} onChange={(event) => setHomeReason(event.target.value)} placeholder={[...symptoms, otherSymptom.trim(), ...injuries, otherInjury.trim()].filter(Boolean).join(", ") || say("Reason")} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                        </label>
                        <p className="font-medium">{say("Collected by")}</p>
                        <div className="flex flex-wrap gap-2">
                          {["Parent", "Guardian", "Ambulance", "School staff"].map((who) => (
                            <button key={who} type="button" onClick={() => setCollectedBy(who)} className={`rounded-full px-3 py-1.5 text-sm ${collectedBy === who ? "bg-rose-700 !text-white" : "bg-white"}`}>{say(who)}</button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {saved ? <p role="status" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">✓ {saved}</p> : null}
                    {error ? <p role="alert" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{friendlyError(error)}</p> : null}
                    <button type="submit" disabled={busy} className="rounded-lg bg-[#0e3a5d] py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? say("Saving") : say("Save visit")}</button>
                    <button type="button" onClick={() => setCheckAgain((on) => !on)} className={`rounded-lg border px-3 py-2 text-left text-sm ${checkAgain ? "border-amber-500 bg-amber-50" : "border-slate-200"}`}>{say("Check again")}</button>
                  </form>
                </Panel>
                <Panel title={say("Asked to return")}>
                  {followUps.length === 0 ? <p className="empty-state">{say("No one is marked to return.")} {say("Choose Check again on a visit to ask a student to come back.")}</p> : (
                    <ul className="grid gap-2">
                      {followUps.map((visit) => (
                        <li key={visit.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            className="min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                            onClick={() => {
                              const person = students.find((student) => student.student_school_id === visit.student_school_id);
                              if (person) void openStudent(person);
                            }}
                          >
                            <span className="block font-semibold">{visit.name || visit.student_school_id} · {visit.class_key}</span>
                            <span className="text-slate-500">{new Date(visit.visited_at).toLocaleString()} · {visit.follow_up ? say("Checked to return") : say("Must see a doctor")}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`${say("Mark this follow-up as done")}: ${visit.name || visit.student_school_id}`}
                            className="shrink-0 rounded-lg bg-[#1e4d3a] px-3 py-1.5 text-xs font-semibold text-white"
                            onClick={() => void finishFollow(visit)}
                          >
                            ✓ {say("Done")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <LeftTodayPanel visits={leftToday} lang={lang} onOpen={(visit) => { const person = students.find((student) => student.student_school_id === visit.student_school_id); if (person) void openStudent(person); }} />
              </section>
            ) : null}

            {section === "classes" ? (
              <section className="grid gap-3">
                <div className="flex items-center justify-between">
                  <GlassTitle as="h1" text={classFilter ? `Class ${classFilter}` : "Choose a class"} className="text-2xl font-semibold" />
                  <Live />
                </div>
                {!classFilter ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {classKeys.map((key) => {
                      const room = classes.find((item) => item.classKey === key);
                      const count = students.filter((student) => classKeyOf(student) === key).length;
                      return (
                        <button key={key} type="button" onClick={() => setClassFilter(key)} className="rounded-2xl border border-white/60 bg-white/75 p-4 text-left text-[#10243e] shadow-[0_12px_40px_rgba(8,40,90,0.12)] backdrop-blur-xl transition duration-200 hover:-translate-y-1 hover:bg-white">
                          <span className="block text-lg font-semibold">Class {key}</span>
                          <span className="mt-1 block text-sm text-slate-500">{count} students · {room?.label || "No pattern yet"}</span>
                          <span className="mt-2 block text-sm text-[#1e4d3a]">{classSentence(key, room?.band, lang)}</span>
                          {away.filter((row) => row.class_key.replace(/\s/g, "").toUpperCase() === key).length ? (
                            <span className="mt-2 block text-sm text-[#9f1239]">
                              {say("Not coming in today")}: {away.filter((row) => row.class_key.replace(/\s/g, "").toUpperCase() === key).map((row) => row.name).join(", ")}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Panel title="Students">
                      <ul className="grid gap-1">
                        {visibleStudents.map((student) => (
                          <li key={student.id}>
                            <button type="button" onClick={() => void openStudent(student)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
                              {student.name} · {student.student_school_id}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                    <Panel title="Visits in this class">
                      <VisitTable visits={visibleVisits} lang={lang} onFollow={toggleFollow} />
                    </Panel>
                  </div>
                )}
              </section>
            ) : null}

            {section === "alerts" ? (
              <section className="grid gap-4">
                <div className="flex items-center gap-2"><GlassTitle as="h1" text={say("Approve")} className="text-2xl font-semibold" /><Live /></div>
                <section className="emergency-panel">
                  <GlassTitle bare text={say("Emergency")} className="text-lg font-semibold" />
                  <p className="text-sm">{say("No message needed. The parent's portal sounds a siren, their phone gets an alert, and you get a button to call them.")}</p>
                  <p className="text-sm font-semibold">{selected ? `${selected.name} · ${selected.student_school_id}` : say("Open the student in Student file first.")}</p>
                  <button type="button" disabled={busy || !selected} onClick={() => void raiseForSelected()} className="emergency-raise">🚨 {say("Raise emergency")}</button>
                  {phoneForm()}
                </section>
                <Panel title={say("Send a note to a parent")}>
                  <form onSubmit={sendNote} className="grid gap-3">
                    <p className="text-sm text-slate-600">{selected ? `${selected.name} · ${selected.student_school_id}` : say("Open the student in Student file, then write the note here.")}</p>
                    <textarea value={noteText} onChange={(event) => setNoteText(event.target.value)} rows={3} placeholder={say("For example: please collect your child, or a change the parent should know.")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    {saved ? <p role="status" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">✓ {saved}</p> : null}
                    {error ? <p role="alert" ref={(node) => { if (node) node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{friendlyError(error)}</p> : null}
                    <button type="submit" disabled={busy} className="rounded-lg bg-[#1e4d3a] py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? say("Sending…") : say("Send to parent")}</button>
                  </form>
                </Panel>
                <Panel title={say("Parent notices waiting for a person")}>
                  {pending.length === 0 ? <p className="text-sm text-slate-500">{say("None waiting in this class view.")}</p> : null}
                  <ul className="grid gap-3">
                    {pending.map((visit) => (
                      <li key={visit.id} className="notice-card rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold">{visit.name || "Student"} · {visit.student_school_id}</p>
                            <p className="text-xs text-slate-600 notice-card-when">{new Date(visit.visited_at).toLocaleString()} · {(visit.symptoms || []).map((item) => say(item)).join(", ") || say(visit.notes || "") || "Visit"}</p>
                          </div>
                          <div className="decision-buttons decision-buttons-slim">
                            <button type="button" disabled={approvingId === visit.id} className="decision-approve" onClick={() => void decide(visit, "approve", (decisionNotes[visit.id] || "").trim())}>
                              {approvingId === visit.id ? say("Working") : say("Approve")}
                            </button>
                            <button type="button" disabled={approvingId === visit.id} className="decision-disapprove" onClick={() => void decide(visit, "disapprove", (decisionNotes[visit.id] || "").trim())}>
                              {say("Disapprove")}
                            </button>
                            <button type="button" disabled={approvingId === visit.id} className="decision-emergency" onClick={() => void decide(visit, "emergency")}>
                              🚨 {say("Emergency")}
                            </button>
                          </div>
                        </div>
                        <input
                          value={decisionNotes[visit.id] || ""}
                          onChange={(event) => setDecisionNotes((current) => ({ ...current, [visit.id]: event.target.value }))}
                          aria-label={say("Note for the parent")}
                          placeholder={say("For example: please collect your child, or a change the parent should know.")}
                          className="notice-card-note mt-2 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                        />
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel title={say("Student reports waiting")}>
                  {reports.length === 0 ? <p className="text-sm text-slate-500">{say("None waiting.")}</p> : null}
                  <ul className="grid gap-2">
                    {reports.filter((report) => inClass(report.class_key)).map((report) => (
                      <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>{report.name || report.student_school_id} · {report.class_key} · {say(report.feeling)}</span>
                        <span className="flex gap-2">
                          <button type="button" className="text-teal-800 underline" onClick={() => void verifyReport({ data: { id: report.id } }).then(refresh).catch((err: Error) => setError(err.message))}>{say("Confirm")}</button>
                          <button type="button" className="text-slate-500 underline" onClick={() => void setReportAside({ data: { id: report.id } }).then(refresh).catch((err: Error) => setError(err.message))}>{say("Set aside")}</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel title={say("Parent replies")}>
                  <p className="mb-3 text-sm text-slate-600">{say("A parent sees every visit. They can reply only after you approve the notice.")}</p>
                  <VisitTable visits={visibleVisits} showParent lang={lang} onFollow={toggleFollow} />
                </Panel>
              </section>
            ) : null}

            {section === "reports" ? (
              <Reports
                classFilter={classFilter}
                today={todayVisits}
                weekly={scopedWeekly}
                monthly={scopedMonthly}
                onExcel={downloadExcel}
                onPdf={downloadPdf}
                sheets={reportRows}
                lang={lang}
              />
            ) : null}

            {section === "intelligence" ? (
              <section className="grid gap-4">
                <div className="flex items-center gap-2"><GlassTitle as="h1" text={say("Pattern review")} className="text-2xl font-semibold" /><Live /></div>
                <p className="text-sm text-slate-600">{say("This compares visit counts. It does not name a disease or declare an outbreak. A person reviews every notice before a parent is told.")}</p>
                {!loaded ? <LoadingCards count={4} /> : null}
                {loaded && classes.length === 0 ? <p className="empty-state">{say("No class has visits yet. When the medical room records a visit, the class appears here with its usual pattern.")}</p> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  {[...classes].sort((left, right) => Number(left.band === "low") - Number(right.band === "low")).map((room) => (
                    <article
                      key={room.classKey}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open the students of class ${room.classKey}`}
                      onClick={() => { setClassFilter(room.classKey); setSection("students"); }}
                      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setClassFilter(room.classKey); setSection("students"); } }}
                      className="privacy-card pattern-card cursor-pointer rounded-2xl border px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <h2 className="font-semibold">Class {room.classKey}</h2>
                        <span className={room.band === "low" ? "band-ok" : "band-watch"}>{room.label}</span>
                      </div>
                      <div className="band-track mt-2 h-2 overflow-hidden rounded-full">
                        <div className={`h-full ${room.band === "low" ? "bg-teal-400" : "bg-amber-400"}`} style={{ width: `${Math.max(8, Math.min(100, (room.distinct3d / Math.max(room.classSize, 1)) * 100))}%` }} />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed">{room.distinct3d} {room.distinct3d === 1 ? "student" : "students"} in 3 days of {room.classSize}. {room.reason}</p>
                      <p className="mt-1 text-sm leading-relaxed">This month: {monthly.find((item) => item.classKey === room.classKey)?.visits ?? 0} visits. This week: {weekly.find((item) => item.classKey === room.classKey)?.visits ?? 0}.</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {section === "parents" ? (
              <section className="grid gap-4">
                <div className="flex items-center gap-2"><GlassTitle as="h1" text={say("Parent connect")} className="text-2xl font-semibold" /><Live /></div>
                <ParentsDesk lang={lang} onCount={setFamilyOpen} />
                <Panel title="Notice history">
                  <p className="mb-3 text-sm text-slate-600">Parents reply from their own login. This list shows what was sent and how they replied.</p>
                  <VisitTable visits={visibleVisits} showParent lang={lang} onFollow={toggleFollow} />
                </Panel>
              </section>
            ) : null}

            {section === "privacy" ? <Privacy lang={lang} /> : null}

            {section === "feedback" ? (
            <Panel title={say("Ease of use")}>
              <p className="text-sm text-slate-600">{say("Optional. 1 is hard, 5 is easy.")}</p>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button key={score} type="button" onClick={() => setEase(score)} className={`score-pip size-9 rounded-lg text-sm font-semibold ${ease === score ? "is-on" : ""}`}>{score}</button>
                ))}
              </div>
              <input value={easeNote} onChange={(event) => setEaseNote(event.target.value)} placeholder={say("Comment, optional")} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <button
                type="button"
                className="mt-2 rounded-lg bg-[#1e4d3a] px-4 py-2 text-sm font-semibold text-white"
                onClick={() => {
                  if (!ease) {
                    setError("Choose a score from 1 to 5.");
                    return;
                  }
                  void recordMeasure({ data: { indicator: "usability", score: ease, note: easeNote } })
                    .then(() => setSaved("Feedback saved."))
                    .catch((err: Error) => setError(err.message));
                }}
              >
                {say("Save feedback")}
              </button>
            </Panel>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}

function classSentence(classKey: string, band: string | undefined, lang: "en" | "hi") {
  const name = classKey || "This class";
  if (lang === "hi") {
    if (band === "high") return `${name} में पिछले सप्ताह से अधिक विज़िट हैं। मेडिकल रूम इसे देख सकता है। यह निदान नहीं है।`;
    if (band === "medium") return `${name} सामान्य से थोड़ा अधिक है। मेडिकल रूम इसे देख सकता है। यह निदान नहीं है।`;
    return `${name} आज सामान्य है। यह निदान नहीं है।`;
  }
  if (band === "high") return `${name} had more visits than last week. The medical room may review it. This is not a diagnosis.`;
  if (band === "medium") return `${name} is a little above usual. The medical room may review it. This is not a diagnosis.`;
  return `${name} is usual today. This is not a diagnosis.`;
}

function Stat({ label, value, note, tone, icon: Icon, selected = false, onSelect }: { label: string; value: string; note: string; tone: "teal" | "blue" | "amber" | "rose"; icon: typeof Users; selected?: boolean; onSelect?: () => void }) {
  const look = { teal: "signin", blue: "updates", amber: "about", rose: "health" }[tone];
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} data-tone={look} className={`stat-card desk-stat flex min-h-28 w-full flex-col justify-between overflow-hidden text-left${selected ? " is-picked" : ""}`}>
      <div className="flex flex-1 flex-col justify-between px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <p className="desk-stat-label text-sm font-semibold">{label}</p>
          <span className="tone-blob grid size-10 shrink-0 place-items-center"><Icon className="size-5" /></span>
        </div>
        <p className="desk-stat-value font-display mt-3 text-4xl">{value}</p>
        <p className="desk-stat-note mt-2 text-xs">{note}</p>
      </div>
    </button>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="desk-panel">
      <div className="desk-panel-head"><GlassTitle bare text={title} className="text-lg font-semibold" /></div>
      {children}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

/** A visit whose student was sent home stores this in its action, so no new column is needed. */
const LEFT_PREFIX = "Left school half day";

function leftSchoolAction(reason: string, collectedBy: string) {
  return `${LEFT_PREFIX} — ${reason}. Collected by ${collectedBy.toLowerCase()}.`;
}

function leftSchool(action?: string | null) {
  return Boolean(action && action.startsWith(LEFT_PREFIX));
}

function leftDetail(action: string) {
  return action.slice(LEFT_PREFIX.length).replace(/^\s*—\s*/, "");
}

function LeftTodayPanel({ visits, lang, onOpen }: { visits: VisitRow[]; lang: "en" | "hi"; onOpen: (visit: VisitRow) => void }) {
  return (
    <Panel title={tr(lang, "Left school today")}>
      {visits.length === 0 ? <p className="text-sm text-slate-500">{tr(lang, "No one has left school early today.")}</p> : (
        <ul className="grid gap-2">
          {visits.map((visit) => (
            <li key={visit.id}>
              <button type="button" onClick={() => onOpen(visit)} className="left-school-row w-full rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-left text-sm text-[#12211c]">
                <span className="block font-semibold">{visit.name || visit.student_school_id} · {visit.class_key}</span>
                <span className="block text-xs text-slate-600">{new Date(visit.visited_at).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" })} · {tr(lang, "Left half day")}</span>
                <span className="mt-1 block">{leftDetail(visit.action)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const VISIT_DRAFT_KEY = "shis-visit-draft";

/** Grey outlines in the shape of cards, shown while the records load, so panels do not jump. */
function LoadingCards({ count }: { count: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="skeleton-card">
          <span className="skeleton-line w-1/3" />
          <span className="skeleton-line w-2/3" />
          <span className="skeleton-line w-1/2" />
        </div>
      ))}
    </div>
  );
}

type VisitDraft = {
  studentId: string;
  symptoms: string[];
  otherSymptom: string;
  injuries: string[];
  otherInjury: string;
  temperature: string;
  unit: "C" | "F";
  notes: string;
  checkAgain: boolean;
  sentHome: boolean;
  homeReason: string;
  collectedBy: string;
};

function VisitTable({ visits, showParent = false, lang = "en", onFollow }: { visits: VisitRow[]; showParent?: boolean; lang?: "en" | "hi"; onFollow?: (visit: VisitRow) => void }) {
  if (visits.length === 0) return <p className="empty-state">{tr(lang, "No visits in this view.")} {tr(lang, "When the medical room saves a visit in Log visit, it appears here.")}</p>;
  const reply = (visit: VisitRow) => (visit.alert_status === "sent" ? `${tr(lang, "Sent")} · ${visit.parent_reply || (lang === "hi" ? tr(lang, visit.parent_ack || "") : ACK_LABEL[visit.parent_ack as keyof typeof ACK_LABEL] || "") || tr(lang, "no reply yet")}` : tr(lang, "Not sent"));
  const record = (visit: VisitRow) => {
    const parts = [...(visit.symptoms || []), ...(visit.injuries || [])].map((item) => tr(lang, item));
    const base = parts.join(", ") || tr(lang, visit.notes || "") || tr(lang, "None");
    return leftSchool(visit.action) ? `${base} · ${tr(lang, "Left half day")}` : base;
  };
  return (
    <>
      <ul className="grid gap-2 lg:hidden">
        {visits.map((visit) => (
          <li key={visit.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <p className="font-semibold">{visit.name || visit.student_school_id}</p>
            <p className="text-xs text-slate-500">{new Date(visit.visited_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")} · {visit.class_key}</p>
            <p className="mt-1 break-words">{record(visit)}</p>
            {onFollow ? <button type="button" className="mt-2 rounded-lg bg-[#f6f3ea] px-2 py-1 text-xs font-semibold text-[#1e4d3a]" onClick={() => onFollow(visit)}>{visit.follow_up ? tr(lang, "Checked to return") : tr(lang, "Check again")}</button> : null}
            {showParent ? <p className="mt-1 text-xs text-slate-500">{reply(visit)}</p> : null}
          </li>
        ))}
      </ul>
      <div className="hidden max-w-full overflow-x-auto lg:block">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="py-2 pr-3">{tr(lang, "When")}</th>
            <th className="py-2 pr-3">{tr(lang, "Student")}</th>
            <th className="py-2 pr-3">{tr(lang, "Class")}</th>
            <th className="py-2 pr-3">{tr(lang, "Record")}</th>
            {onFollow ? <th className="py-2 pr-3">{tr(lang, "Check again")}</th> : null}
            {showParent ? <th className="py-2">{tr(lang, "Parent")}</th> : null}
          </tr>
        </thead>
        <tbody>
          {visits.map((visit) => (
            <tr key={visit.id} className="border-t border-slate-200 text-[#16382c]">
              <td className="py-2 pr-3">{new Date(visit.visited_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")}</td>
              <td className="py-2 pr-3">{visit.name || visit.student_school_id}</td>
              <td className="py-2 pr-3">{visit.class_key}</td>
              <td className="py-2 pr-3">{record(visit)}</td>
              {onFollow ? <td className="py-2 pr-3"><button type="button" className="rounded-lg bg-[#f6f3ea] px-2 py-1 text-xs font-semibold text-[#1e4d3a]" onClick={() => onFollow(visit)}>{visit.follow_up ? tr(lang, "Checked to return") : tr(lang, "Check again")}</button></td> : null}
              {showParent ? <td className="py-2">{reply(visit)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </>
  );
}

function tally(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  const listed = [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 3);
  return listed.length ? listed.map(([name, count]) => `${name} (${count})`).join(", ") : "None recorded";
}

function Reports({
  classFilter,
  today,
  weekly,
  monthly,
  onExcel,
  onPdf,
  sheets,
  lang = "en",
}: {
  classFilter: string;
  today: VisitRow[];
  weekly: ClassReport[];
  monthly: ClassReport[];
  onExcel: (filename: string, sheets: { name: string; rows: string[][] }[]) => void;
  onPdf: (filename: string, title: string, scope: string, sections: { heading: string; rows: string[][] }[]) => void;
  sheets: (items: ClassReport[]) => { summary: string[][]; students: string[][]; rows: string[][] };
  lang?: "en" | "hi";
}) {
  const scope = classFilter ? `Class ${classFilter}` : "All classes";
  const dated = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const daily = [
    ["Date", "Time", "Admission number", "Student", "Class", "Symptoms", "Injuries", "Temperature", "Staff note"],
    ...today.map((visit) => {
      const when = new Date(visit.visited_at);
      return [
        when.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        visit.student_school_id,
        visit.name || visit.student_school_id,
        visit.class_key,
        (visit.symptoms || []).join(", ") || "None",
        (visit.injuries || []).join(", ") || "None",
        visit.temperature || "Not recorded",
        visit.notes || "None",
      ];
    }),
  ];
  return (
    <section className="grid gap-3">
      <div className="flex items-center gap-2"><GlassTitle as="h1" text={tr(lang, "Reports")} className="text-2xl font-semibold" /><Live /></div>
      <p className="text-sm text-slate-600">{tr(lang, "Each file opens as a table. The class buttons above limit the rows.")}</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Panel title={tr(lang, "Daily")}>
          <p className="mb-3 text-sm text-slate-600">{today.length} {tr(lang, "visits today in this view.")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white" onClick={() => onExcel(`SHIS-daily-${classFilter || "all"}.xls`, [{ name: "Daily register", rows: daily }])}>Excel</button>
            <button type="button" className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white" onClick={() => onPdf(`SHIS-daily-${classFilter || "all"}.pdf`, "SHIS daily medical report", `${scope}  |  ${dated}`, [{ heading: "Daily register", rows: daily }])}>PDF</button>
          </div>
        </Panel>
        <ReportCard title={tr(lang, "Weekly")} period="weekly" items={weekly} scope={scope} dated={dated} onExcel={onExcel} onPdf={onPdf} sheets={sheets} />
        <ReportCard title={tr(lang, "Monthly")} period="monthly" items={monthly} scope={scope} dated={dated} onExcel={onExcel} onPdf={onPdf} sheets={sheets} />
      </div>
    </section>
  );
}

function ReportCard({
  title,
  period,
  items,
  scope,
  dated,
  onExcel,
  onPdf,
  sheets,
}: {
  title: string;
  period: string;
  items: ClassReport[];
  scope: string;
  dated: string;
  onExcel: (filename: string, sheets: { name: string; rows: string[][] }[]) => void;
  onPdf: (filename: string, title: string, scope: string, sections: { heading: string; rows: string[][] }[]) => void;
  sheets: (items: ClassReport[]) => { summary: string[][]; students: string[][]; rows: string[][] };
}) {
  const packed = sheets(items);
  const file = `SHIS-${period}-${scope.replace(/\s+/g, "-")}`;
  return (
    <Panel title={title}>
      <p className="mb-3 text-sm text-slate-600">{items.reduce((sum, item) => sum + item.visits, 0)} visits. Excel and PDF use the same three tables: by class, by student, and the visit register.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white" onClick={() => onExcel(`${file}.xls`, [
          { name: "Report", rows: [["Class summary"], ...packed.summary, [""], ["By student"], ...packed.students, [""], ["Visit register"], ...packed.rows] },
          { name: "By class", rows: packed.summary },
          { name: "By student", rows: packed.students },
          { name: "Visit register", rows: packed.rows },
        ])}>Excel</button>
        <button type="button" className="rounded-lg bg-[#1e4d3a] px-3 py-2 text-sm font-semibold text-white" onClick={() => onPdf(`${file}.pdf`, `SHIS ${period} medical report`, `${scope}  |  ${dated}`, [
          { heading: "Class summary", rows: packed.summary },
          { heading: "By student", rows: packed.students },
          { heading: "Visit register", rows: packed.rows },
        ])}>PDF</button>
      </div>
    </Panel>
  );
}

function NotifyControls() {
  const [data, setData] = useState<NotifyRules | null>(null);
  const [pick, setPick] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    try {
      setData(await loadNotifyRules({ data: { at: Date.now() } }));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The list did not load.");
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function flip(scope: "student" | "class", key: string, on: boolean) {
    setMessage("");
    try {
      await setNotifyRule({ data: { scope, key, on } });
      await refresh();
      setMessage(on ? `Parents are now told straight away: ${key}.` : `Back to approve first: ${key}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not save.");
    }
  }

  const isOn = (scope: "student" | "class", key: string) => Boolean(data?.rules.some((rule) => rule.scope === scope && rule.key === key));
  const students = data?.students ?? [];
  const studentRules = (data?.rules ?? []).filter((rule) => rule.scope === "student");

  return (
    <article className="lg-glass rounded-2xl p-4">
      <h2 className="text-sm font-semibold">Parent notices: tell parents straight away</h2>
      <p className="mt-1 text-sm leading-relaxed">
        Off means a visit waits for a person to approve it before the parent sees it. Turn it on for a whole class, or for single students.
      </p>
      {message ? <p className="mt-2 text-sm font-semibold text-[#1e4d3a]" role="status">{message}</p> : null}
      <h3 className="mt-4 text-sm font-semibold">By class</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {(data?.classes ?? []).map((classKey) => (
          <button
            key={classKey}
            type="button"
            aria-pressed={isOn("class", classKey)}
            onClick={() => void flip("class", classKey, !isOn("class", classKey))}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${isOn("class", classKey) ? "bg-[#1e4d3a] text-[#f6f3ea]" : "bg-white/60"}`}
          >
            {classKey} · {isOn("class", classKey) ? "On" : "Off"}
          </button>
        ))}
      </div>
      <h3 className="mt-4 text-sm font-semibold">By student</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select value={pick} onChange={(event) => setPick(event.target.value)} aria-label="Student" className="rounded-xl border px-3 py-2 text-sm">
          <option value="">Choose a student</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>{student.name} · {student.classKey}</option>
          ))}
        </select>
        <button type="button" disabled={!pick} onClick={() => void flip("student", pick, !isOn("student", pick))} className="rounded-full border px-4 py-2 text-sm font-semibold">
          {pick && isOn("student", pick) ? "Turn off" : "Turn on"}
        </button>
      </div>
      {studentRules.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {studentRules.map((rule) => {
            const found = students.find((student) => student.id === rule.key);
            return (
              <li key={rule.key} className="rounded-full bg-white/60 px-3 py-1">
                {found ? `${found.name} · ${found.classKey}` : rule.key}
              </li>
            );
          })}
        </ul>
      ) : null}
    </article>
  );
}

function Privacy({ lang }: { lang: "en" | "hi" }) {
  const controls = [
    ["Access to the medical desk", "The desk is available only after an authorised member of the medical staff has signed in."],
    ["Parent access", "A parent may open only the health record of their own child, using the admission number and the parent password."],
    ["Identification code", "The QR code contains the admission number alone. Medical notes, telephone numbers, and reports are not encoded in it."],
    ["Contact details", "The parent telephone number is displayed only inside the signed-in medical desk. It is not published."],
    ["Parent communication", "A notice is released only after review by authorised medical staff. The notice records that a visit took place. It does not state a diagnosis."],
    ["Audit", "Each medical-room entry is written to the audit log, including the class and the symptoms recorded."],
    ["Database control", "Health tables are not open to the public database role. The application server uses the private database connection."],
    ["Pattern review", "Class summaries compare recorded visits. They do not name a disease, and they do not state that an illness is present."],
  ];
  return (
    <section className="grid gap-4">
      <div>
        <GlassTitle as="h1" text={tr(lang, "Privacy and security")} className="text-2xl font-semibold" />
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{tr(lang, "Student health information is confined to authorised users of this desk. The controls below describe the arrangements presently in operation.")}</p>
      </div>
      <div className="grid gap-3">
        {controls.map(([title, body]) => (
          <article key={title} className="privacy-card rounded-2xl border px-4 py-3 shadow-[0_12px_40px_rgba(8,40,90,0.12)]">
            <h2 className="text-sm font-semibold">{tr(lang, title)}</h2>
            <p className="mt-1 text-sm leading-relaxed">{tr(lang, body)}</p>
          </article>
        ))}
      </div>
      <NotifyControls />
      <p className="text-sm leading-relaxed text-slate-600">{tr(lang, "A separate allergy register, additional emergency contacts, individual staff accounts, and pharmacy stock are not part of the present desk.")}</p>
    </section>
  );
}


function friendlyError(message: string) {
  const text = /failed to fetch|networkerror|load failed/i.test(message) ? "Could not reach the server. Check the internet and try again." : message;
  return text;
}

function ClassPicker({ value, onChange, keys, allLabel }: { value: string; onChange: (next: string) => void; keys: string[]; allLabel: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const options = [{ key: "", label: allLabel }, ...keys.map((key) => ({ key, label: `Class ${key}` }))];
  const current = options.find((item) => item.key === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  const step = (by: number) => {
    const at = options.findIndex((item) => item.key === value);
    const next = options[Math.min(options.length - 1, Math.max(0, at + by))];
    onChange(next.key);
  };

  return (
    <div
      ref={box}
      className="class-picker"
      data-open={open}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
        if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); step(1); }
        if (event.key === "ArrowUp") { event.preventDefault(); setOpen(true); step(-1); }
      }}
    >
      <button type="button" className="class-select" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((now) => !now)}>
        {current.label}
      </button>
      <ul className="class-menu" role="listbox" aria-label={allLabel} aria-hidden={!open}>
        {options.map((item) => (
          <li key={item.key || "all"} role="option" aria-selected={item.key === value}>
            <button type="button" tabIndex={open ? 0 : -1} data-on={item.key === value} onClick={() => { onChange(item.key); setOpen(false); }}>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
