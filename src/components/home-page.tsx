import { Link } from "@tanstack/react-router";
import { PhoneTabs, usePhone } from "@/components/phone-tabs";
import { memo, useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { loadPublicSchoolPhone, loadTopClass } from "@/lib/shis/desk";
import { PrefsMenu } from "@/components/prefs-corner";
import { GlassTitle, LiveLine as LiveWords } from "@/components/live-line";
import { DemoDeskButton } from "@/components/demo-desk";
import { HealthTopicPage } from "@/components/health-corner";
import { webinars, whatsNew, type SchoolUpdate } from "@/data/school-updates";
import { PhotoCarousel } from "@/components/photo-carousel";
import { PHOTO_SETS, slides } from "@/data/school-photos";

const COPY = {
  en: {
    audiences: [
      ["I’m a parent", "Open your own child’s record.", "parent"],
      ["I’m a school nurse / staff", "Record visits and approve notices.", "staff"],
      ["I’m an admin", "Same medical desk as school staff.", "staff"],
    ],
    title: "School health, in one place.",
    welcome: "Welcome to SHIS, the school health portal from Care360 for Bal Bharati Public School. Use your school-issued ID to get started.",
    child: "Go to my child",
    medical: "Go to medical interface",
    login: "Log in to SHIS",
    guide: "Portal preview",
    privacy: "Secure school portal. Only authorised users can see student health data.",
    aboutKicker: "About the portal",
    flowTitle: "How a visit reaches you",
    flow: [
      ["🩺", "Your child visits the medical room", "The school nurse checks them and writes down what happened."],
      ["✅", "A person checks the notice", "Nothing is sent until someone in the medical room approves it."],
      ["📱", "It reaches your phone", "Read the visit, reply, or call the school. All in one place."],
    ],
    chips: [["🔒", "Private by default"], ["✋", "Approved before it is sent"], ["🗣️", "English and हिन्दी"]],
    hubTitle: "Explore the portal",
    pages: "pages",
    aboutTitle: "Read how school health works here, before you sign in.",
    aboutBody: "SHIS is the School Health Intelligence System from Care360 for Bal Bharati Public School. This page is public. A child’s name, photograph, visits, and telephone number stay behind a sign-in.",
    blocksTitle: "What the portal is built from",
    blocks: [
      ["Child record", "One file for each student on the roll: class, known conditions, allergy, and who to call."],
      ["Medical room", "Staff record a visit, a temperature, and a note. An alert is not sent until a person approves it."],
      ["Class pattern", "The desk compares visits in a class with that class’s own recent pace. It never names a disease."],
      ["Parent notice", "A parent opens only their own child, sees every visit, and is asked to look when a notice is approved."],
    ],
    stepsTitle: "How a visit reaches home",
    steps: [
      ["Seen in the medical room", "A student comes to the medical room. Staff open that student’s file."],
      ["A note is written", "Symptoms, an injury, or a temperature may be recorded. This is an observation, not a diagnosis."],
      ["A person decides", "Approve sends the parent an alert. Disapprove can still leave a note, without an alert."],
      ["The parent reads it", "Every visit stays in the log. The newest approved notice is shown first."],
    ],
    openTitle: "How the portal works",
    openItems: [
      "SHIS is for parents and for the medical room.",
      "A visit is written down, then a person approves the notice.",
      "The medical room number is shown here once the school has set it.",
      "A class colour shows a pattern. It is not an illness.",
    ],
    closedTitle: "A sign-in is required for a record",
    closedItems: ["A child’s name, photograph, and medical history", "Visits, temperatures, and staff notes", "A reply to the medical room", "Class reports for the medical desk"],
    principlesTitle: "How records are handled",
    principles: [
      ["Only your child", "A parent password opens the children tied to that password, and no one else."],
      ["A person approves", "The portal does not send an alert on its own. Someone in the medical room approves it."],
      ["Not a diagnosis", "A class flag never says that a disease or an outbreak exists."],
      ["Medicine permission", "Staff see whether a parent has allowed medicine before they record a visit."],
    ],
    faqTitle: "Common questions",
    faqs: [
      ["Is this a diagnosis?", "No. SHIS stores what the medical room observed and whether a class has had more visits than its own recent pace. It does not name an illness."],
      ["Who can see my child’s record?", "A parent, with the admission number and the parent password, and the medical staff after they sign in. The public page does not list students."],
      ["Will I be told about every visit?", "You can read every visit after you sign in. You are asked to look only when the medical room approves a notice."],
      ["What if two children share a phone?", "The same parent password can open each child tied to it. You choose which child after you sign in."],
    ],
    full: "School Health Intelligence System",
    emergency: "Emergency",
    emergencyLine: "Medical room",
    navHome: "Home",
    navLogin: "Log in",
    navOut: "Sign out",
    navGuide: "Portal preview",
    safetyLink: "How SHIS keeps data safe",
    navParent: "Parent",
    navStaff: "Staff",
    callAsk: "Call the medical room?",
    callBody: "This places a call to the school medical room. No sign-in is required.",
    callYes: "Call",
    callNo: "Cancel",
    notReady: "The medical room number is not on file yet.",
    mostTitle: "Which class was seen most",
    mostBody: "This counts students who logged a symptom in the last 3 days. It does not name an illness.",
    mostNone: "No class has more visits than the others today.",
    mostTag: "Most seen",
    mostSign: "Sign in to see your own child’s class.",
    newsTitle: "What's new",
    webinarTitle: "Talks and webinars",
    newsEmpty: "Nothing has been listed yet.",
    viewItem: "View",
    navNews: "What's new",
    navWebinars: "Talks and webinars",
  },
  hi: {
    audiences: [
      ["मैं अभिभावक हूँ", "अपने बच्चे का रिकॉर्ड खोलें।", "parent"],
      ["मैं स्कूल नर्स / स्टाफ हूँ", "विज़िट दर्ज करें और सूचना स्वीकृत करें।", "staff"],
      ["मैं व्यवस्थापक हूँ", "स्कूल स्टाफ वाला वही मेडिकल डेस्क।", "staff"],
    ],
    title: "स्कूल स्वास्थ्य, एक ही स्थान पर।",
    welcome: "SHIS में आपका स्वागत है। यह बाल भारती पब्लिक स्कूल के लिए Care360 का स्वास्थ्य पोर्टल है। स्कूल द्वारा दी गई पहचान संख्या से शुरू करें।",
    child: "मेरे बच्चे पर जाएँ",
    medical: "मेडिकल इंटरफ़ेस पर जाएँ",
    login: "SHIS में प्रवेश करें",
    guide: "पोर्टल पूर्वावलोकन",
    privacy: "सुरक्षित स्कूल पोर्टल। केवल अधिकृत व्यक्ति छात्र का स्वास्थ्य डेटा देख सकते हैं।",
    aboutKicker: "पोर्टल के बारे में",
    flowTitle: "विज़िट की खबर आप तक कैसे पहुँचती है",
    flow: [
      ["🩺", "बच्चा मेडिकल रूम जाता है", "स्कूल नर्स जाँच करती है और जो हुआ उसे लिखती है।"],
      ["✅", "एक व्यक्ति सूचना जाँचता है", "मेडिकल रूम की स्वीकृति के बिना कुछ नहीं भेजा जाता।"],
      ["📱", "सूचना आपके फ़ोन पर", "विज़िट पढ़ें, जवाब दें या स्कूल को फ़ोन करें। सब एक जगह।"],
    ],
    chips: [["🔒", "शुरू से निजी"], ["✋", "भेजने से पहले स्वीकृत"], ["🗣️", "English और हिन्दी"]],
    hubTitle: "पोर्टल देखें",
    pages: "पृष्ठ",
    aboutTitle: "प्रवेश से पहले पढ़ें कि स्कूल स्वास्थ्य यहाँ कैसे काम करता है।",
    aboutBody: "SHIS, Care360 का स्कूल स्वास्थ्य इंटेलिजेंस सिस्टम है, बाल भारती पब्लिक स्कूल के लिए। यह पृष्ठ सार्वजनिक है। बच्चे का नाम, फ़ोटो, विज़िट और फ़ोन नंबर प्रवेश के बाद ही खुलते हैं।",
    blocksTitle: "यह पोर्टल किन भागों से बना है",
    blocks: [
      ["बच्चे का रिकॉर्ड", "हर छात्र की एक फ़ाइल: कक्षा, ज्ञात स्थिति, एलर्जी, और किसे कॉल करना है।"],
      ["मेडिकल रूम", "स्टाफ विज़िट, तापमान और नोट दर्ज करते हैं। सूचना तभी जाती है जब कोई व्यक्ति स्वीकृत करे।"],
      ["कक्षा का पैटर्न", "डेस्क कक्षा की विज़िट की तुलना उसी कक्षा की हाल की गति से करता है। यह किसी बीमारी का नाम नहीं लेता।"],
      ["अभिभावक की सूचना", "अभिभावक केवल अपने बच्चे को खोलते हैं, हर विज़िट देखते हैं, और स्वीकृत सूचना पर ध्यान देने को कहा जाता है।"],
    ],
    stepsTitle: "एक विज़िट घर तक कैसे पहुँचती है",
    steps: [
      ["मेडिकल रूम में देखा गया", "छात्र मेडिकल रूम आता है। स्टाफ उस छात्र की फ़ाइल खोलते हैं।"],
      ["नोट लिखा जाता है", "लक्षण, चोट या तापमान दर्ज हो सकता है। यह अवलोकन है, निदान नहीं।"],
      ["एक व्यक्ति निर्णय लेता है", "स्वीकृति अभिभावक को सूचना भेजती है। अस्वीकृति नोट छोड़ सकती है, सूचना के बिना।"],
      ["अभिभावक पढ़ते हैं", "हर विज़िट लॉग में रहती है। सबसे नई स्वीकृत सूचना पहले दिखती है।"],
    ],
    openTitle: "पोर्टल कैसे काम करता है",
    openItems: [
      "SHIS अभिभावकों और मेडिकल रूम के लिए है।",
      "विज़िट लिखी जाती है, फिर एक व्यक्ति सूचना स्वीकृत करता है।",
      "मेडिकल रूम का नंबर यहाँ दिखेगा जब स्कूल उसे रखेगा।",
      "कक्षा का रंग एक पैटर्न दिखाता है। यह बीमारी नहीं है।",
    ],
    closedTitle: "रिकॉर्ड के लिए प्रवेश ज़रूरी है",
    closedItems: ["बच्चे का नाम, फ़ोटो और चिकित्सा इतिहास", "विज़िट, तापमान और स्टाफ के नोट", "मेडिकल रूम को जवाब", "मेडिकल डेस्क की कक्षा रिपोर्ट"],
    principlesTitle: "रिकॉर्ड कैसे रखे जाते हैं",
    principles: [
      ["केवल आपका बच्चा", "अभिभावक का पासवर्ड केवल उससे जुड़े बच्चों को खोलता है।"],
      ["एक व्यक्ति स्वीकृत करता है", "पोर्टल स्वयं सूचना नहीं भेजता। मेडिकल रूम का कोई व्यक्ति स्वीकृत करता है।"],
      ["निदान नहीं", "कक्षा का संकेत कभी नहीं कहता कि कोई बीमारी या प्रकोप है।"],
      ["दवा की अनुमति", "स्टाफ विज़िट लिखने से पहले देखते हैं कि अभिभावक ने दवा की अनुमति दी है या नहीं।"],
    ],
    faqTitle: "सामान्य प्रश्न",
    faqs: [
      ["क्या यह निदान है?", "नहीं। SHIS वही रखता है जो मेडिकल रूम ने देखा, और क्या कक्षा में विज़िट अपनी हाल की गति से अधिक हैं। यह किसी बीमारी का नाम नहीं लेता।"],
      ["मेरे बच्चे का रिकॉर्ड कौन देख सकता है?", "अभिभावक, प्रवेश संख्या और पासवर्ड से, और साइन इन के बाद मेडिकल स्टाफ। सार्वजनिक पृष्ठ पर छात्रों की सूची नहीं है।"],
      ["क्या हर विज़िट की सूचना मिलेगी?", "प्रवेश के बाद हर विज़िट पढ़ी जा सकती है। ध्यान देने को तभी कहा जाता है जब मेडिकल रूम सूचना स्वीकृत करे।"],
      ["यदि दो बच्चों का फ़ोन एक हो?", "एक ही पासवर्ड उन सभी बच्चों को खोल सकता है। प्रवेश के बाद आप चुनते हैं कि कौन सा बच्चा।"],
    ],
    full: "स्कूल स्वास्थ्य इंटेलिजेंस सिस्टम",
    emergency: "आपात संपर्क",
    emergencyLine: "मेडिकल रूम",
    navHome: "मुख्य पृष्ठ",
    navLogin: "प्रवेश",
    navOut: "बाहर निकलें",
    navGuide: "पूर्वावलोकन",
    safetyLink: "SHIS डेटा को कैसे सुरक्षित रखता है",
    navParent: "अभिभावक",
    navStaff: "स्टाफ",
    callAsk: "मेडिकल रूम को कॉल करें?",
    callBody: "इससे स्कूल के मेडिकल रूम को कॉल लगेगी। प्रवेश की आवश्यकता नहीं है।",
    callYes: "कॉल करें",
    callNo: "रद्द करें",
    notReady: "मेडिकल रूम का नंबर अभी दर्ज नहीं है।",
    mostTitle: "किस कक्षा में सबसे अधिक बच्चे देखे गए",
    mostBody: "यह पिछले 3 दिनों में लक्षण दर्ज कराने वाले विद्यार्थियों की गिनती है। यह किसी बीमारी का नाम नहीं लेता।",
    mostNone: "आज किसी कक्षा में अन्य से अधिक विज़िट नहीं हैं।",
    mostTag: "सबसे अधिक देखे गए",
    mostSign: "अपने बच्चे की कक्षा देखने के लिए प्रवेश करें।",
    newsTitle: "नया क्या है",
    webinarTitle: "वार्ता और वेबिनार",
    newsEmpty: "अभी कुछ सूची में नहीं है।",
    viewItem: "देखें",
    navNews: "नया क्या है",
    navWebinars: "वार्ता और वेबिनार",
  },
} as const;

type IconName = "home" | "login" | "preview" | "parent" | "staff" | "phone" | "out" | "star" | "info" | "news" | "video" | "heart" | "drop" | "food" | "pill" | "mind" | "calendar" | "help" | "people" | "blocks" | "steps" | "lock" | "chart" | "shield" | "question";

function NavIcon({ name }: { name: IconName }) {
  const props = { viewBox: "0 0 24 24", className: "nav-ico", fill: "none", stroke: "currentColor", strokeWidth: 1.8, "aria-hidden": true as const };
  if (name === "star") return <svg {...props}><path d="m12 4 2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.8l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z" /></svg>;
  if (name === "info") return <svg {...props}><circle cx="12" cy="12" r="8" /><path d="M12 11v5M12 8h.01" /></svg>;
  if (name === "news") return <svg {...props}><path d="M5 5h11v14H6a1 1 0 0 1-1-1z" /><path d="M16 9h3v9a1 1 0 0 1-1 1h-2M8 9h5M8 12h5M8 15h3" /></svg>;
  if (name === "video") return <svg {...props}><rect x="3.5" y="6" width="12" height="12" rx="2" /><path d="m15.5 10.5 5-3v9l-5-3" /></svg>;
  if (name === "heart") return <svg {...props}><path d="M12 19.5s-7-4.2-7-9.4A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.5c0 5.2-7 9.4-7 9.4z" /></svg>;
  if (name === "drop") return <svg {...props}><path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z" /></svg>;
  if (name === "food") return <svg {...props}><path d="M4 12h16a8 8 0 0 1-16 0z" /><path d="M9 8c0-2 1-3 3-3M14 8c.5-1.5 1.5-2 3-2" /></svg>;
  if (name === "pill") return <svg {...props}><rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-35 12 12)" /><path d="m10 9.3 4.6 6.6" /></svg>;
  if (name === "mind") return <svg {...props}><path d="M9 20v-3.2A6 6 0 1 1 17.5 12l1.5 3h-2v2a2 2 0 0 1-2 2h-1v1" /></svg>;
  if (name === "calendar") return <svg {...props}><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8 3.5v4M16 3.5v4" /></svg>;
  if (name === "help") return <svg {...props}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></svg>;
  if (name === "people") return <svg {...props}><circle cx="9" cy="9" r="2.6" /><circle cx="16.5" cy="10" r="2.1" /><path d="M4 18.5c.9-2.6 2.6-3.8 5-3.8s4.1 1.2 5 3.8M14.5 15c2.4-.4 4.2.7 5 3" /></svg>;
  if (name === "blocks") return <svg {...props}><rect x="4" y="4" width="7" height="7" rx="1.2" /><rect x="13" y="4" width="7" height="7" rx="1.2" /><rect x="4" y="13" width="7" height="7" rx="1.2" /><rect x="13" y="13" width="7" height="7" rx="1.2" /></svg>;
  if (name === "steps") return <svg {...props}><path d="M5 18h4v-4h4v-4h4V6h2" /></svg>;
  if (name === "lock") return <svg {...props}><rect x="5" y="10.5" width="14" height="9.5" rx="1.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
  if (name === "chart") return <svg {...props}><path d="M5 19V9M10 19V5M15 19v-7M20 19v-4" /></svg>;
  if (name === "shield") return <svg {...props}><path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z" /></svg>;
  if (name === "question") return <svg {...props}><circle cx="12" cy="12" r="8" /><path d="M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.6-2.2 1.9-2.2 3.4M12 16.5h.01" /></svg>;
  if (name === "home") return <svg {...props}><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" /></svg>;
  if (name === "login") return <svg {...props}><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
  if (name === "preview") return <svg {...props}><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 9h8M8 13h5" /></svg>;
  if (name === "parent") return <svg {...props}><circle cx="12" cy="8" r="3" /><path d="M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19" /></svg>;
  if (name === "staff") return <svg {...props}><path d="M8 10V7a4 4 0 0 1 8 0v3" /><rect x="6" y="10" width="12" height="9" rx="1.5" /><path d="M12 13.5v2" /></svg>;
  if (name === "out") return <svg {...props}><path d="M10 4H6v16h4" /><path d="M10 12h9M16 8l4 4-4 4" /></svg>;
  return <svg {...props}><path d="M8 3h2l1 4-2 1a11 11 0 0 0 5 5l1-2 4 1v2a2 2 0 0 1-2 2A14 14 0 0 1 6 5a2 2 0 0 1 2-2z" /></svg>;
}

function LiveLine({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className}>
      <LiveWords text={text} />
    </span>
  );
}

function shownDate(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

export type Group = "updates" | "health" | "about";
type Item = { id: string; icon: IconName; en: string; hi: string };

const GROUPS: { id: Group; icon: IconName; en: string; hi: string; lead: { en: string; hi: string }; items: Item[] }[] = [
  {
    id: "updates",
    icon: "news",
    en: "Updates",
    hi: "अपडेट",
    lead: { en: "News from the medical room, and health talks and webinars at school.", hi: "मेडिकल रूम से समाचार, और स्कूल की स्वास्थ्य वार्ताएँ और वेबिनार।" },
    items: [
      { id: "whats-new", icon: "news", en: "What's new", hi: "नया क्या है" },
      { id: "webinars", icon: "video", en: "Talks and webinars", hi: "वार्ता और वेबिनार" },
    ],
  },
  {
    id: "health",
    icon: "heart",
    en: "Health corner",
    hi: "स्वास्थ्य कोना",
    lead: { en: "General guidance for every family. Not a diagnosis.", hi: "हर परिवार के लिए सामान्य सलाह। निदान नहीं।" },
    items: [
      { id: "blood-bank", icon: "drop", en: "Blood bank", hi: "ब्लड बैंक" },
      { id: "nutrition", icon: "food", en: "Food and nutrition", hi: "भोजन और पोषण" },
      { id: "deworming", icon: "pill", en: "Deworming", hi: "कृमि मुक्ति" },
      { id: "mind", icon: "mind", en: "Mental health", hi: "मानसिक स्वास्थ्य" },
      { id: "camps", icon: "calendar", en: "Health camps", hi: "स्वास्थ्य शिविर" },
      { id: "before-the-doctor", icon: "help", en: "Before the doctor", hi: "डॉक्टर से पहले" },
      { id: "council", icon: "people", en: "Health council", hi: "स्वास्थ्य परिषद" },
    ],
  },
  {
    id: "about",
    icon: "info",
    en: "About SHIS",
    hi: "SHIS के बारे में",
    lead: { en: "How the portal works and how records are kept.", hi: "पोर्टल कैसे काम करता है और रिकॉर्ड कैसे रखे जाते हैं।" },
    items: [
      { id: "built-from", icon: "blocks", en: "What it's built from", hi: "किन भागों से बना" },
      { id: "visit-steps", icon: "steps", en: "How a visit reaches home", hi: "विज़िट घर तक कैसे" },
      { id: "how-it-works", icon: "lock", en: "How it works", hi: "कैसे काम करता है" },
      { id: "most-seen", icon: "chart", en: "Class seen most", hi: "सबसे अधिक देखी कक्षा" },
      { id: "records", icon: "shield", en: "How records are handled", hi: "रिकॉर्ड कैसे रखे जाते हैं" },
      { id: "who-for", icon: "parent", en: "Who it's for", hi: "किसके लिए" },
      { id: "faq", icon: "question", en: "Common questions", hi: "सामान्य प्रश्न" },
    ],
  },
];

export const GROUP_ITEMS: Record<Group, string[]> = {
  updates: GROUPS[0].items.map((item) => item.id),
  health: GROUPS[1].items.map((item) => item.id),
  about: GROUPS[2].items.map((item) => item.id),
};


function UpdateColumn({ id, title, empty, view, items, gallery, hi = false }: { hi?: boolean; id: string; title: string; empty: string; view: string; items: SchoolUpdate[]; gallery?: { src: string; alt: string }[] }) {
  const listed = [...items].sort((left, right) => right.date.localeCompare(left.date));
  // On a phone the list starts with the newest four; the rest open on a tap.
  const phone = usePhone();
  const [all, setAll] = useState(false);
  const cut = phone && !all && listed.length > 5 ? 4 : listed.length;
  return (
    <section id={id} className="cb-panel p-5">
      {title ? <GlassTitle bare text={title} className="font-display text-2xl" /> : null}
      {listed.length === 0 ? <p className="mt-3 text-sm text-[#3d5c4a]">{empty}</p> : (
        <ul className="mt-3 divide-y divide-[#1e4d3a]/15">
          {listed.slice(0, cut).map((item) => (
            <li key={`${item.date}-${item.title}`} className="py-3">
              {item.image ? (
                item.imageShape === "photo"
                  ? <img src={item.image} alt={item.imageAlt || ""} loading="lazy" className="cb-thumb mb-2 aspect-[4/3] w-full max-w-md rounded-xl object-cover object-top" />
                  : item.imageShape === "tall"
                  ? <img src={item.image} alt={item.imageAlt || ""} loading="lazy" className="cb-thumb mb-2 w-full max-w-[16rem] rounded-xl" />
                  : <img src={item.image} alt={item.imageAlt || ""} loading="lazy" className="cb-thumb mb-2 aspect-[16/9] w-full rounded-xl object-cover" />
              ) : null}
              <p className="text-sm font-semibold leading-snug">{item.title}</p>
              {item.date ? <p className="mt-1 text-xs text-[#3d5c4a]">{shownDate(item.date)}</p> : null}
              {item.note ? <p className="update-note mt-1 text-sm leading-snug text-[#3d5c4a]">{item.note}</p> : null}
              {item.href ? <a href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" onClick={(event) => { if (item.href?.startsWith("http") && window.matchMedia("(max-width: 639px)").matches) { event.preventDefault(); window.location.assign(item.href); } }} className="mt-1 inline-block text-sm font-semibold text-[#1e4d3a] underline">{view}</a> : null}
            </li>
          ))}
        </ul>
      )}
      {cut < listed.length ? (
        <button type="button" className="cb-secondary cb-pop mt-2 w-full justify-center" onClick={() => setAll(true)}>
          {hi ? `${listed.length - cut} और देखें` : `Show ${listed.length - cut} more`}
        </button>
      ) : null}
      {gallery && gallery.length > 0 ? (
        <PhotoCarousel className="mt-4" label={hi ? "तस्वीरें" : "Photos"} slides={gallery} />
      ) : null}
    </section>
  );
}

function ClassBoard({ text, hideTitle = false }: { text: { mostTitle: string; mostBody: string; mostNone: string; mostTag: string; mostSign: string }; hideTitle?: boolean }) {
  const [top, setTop] = useState<{ classKey: string; students: number; review: boolean } | null>(null);
  useEffect(() => {
    void loadTopClass()
      .then(setTop)
      .catch(() => setTop(null));
  }, []);
  return (
    <section id="most-seen" className="cb-panel p-5">
      {hideTitle ? null : <GlassTitle bare text={text.mostTitle} className="font-display text-2xl" />}
      <p className="mt-2 text-sm leading-relaxed text-[#3d5c4a]">{text.mostBody}</p>
      {!top ? <p className="mt-3 text-sm">{text.mostNone}</p> : (
        <ul className="mt-3 grid gap-2">
          <li className="flex items-center justify-between gap-3 rounded-xl bg-[#f6f3ea] px-3 py-2 text-sm">
            <span className="font-semibold">{top.classKey}</span>
            <span>{top.students} · {text.mostTag}</span>
          </li>
        </ul>
      )}
      <Link to="/login" search={{ role: "parent" }} className="cb-primary mt-4 inline-flex min-h-11 items-center">{text.mostSign}</Link>
    </section>
  );
}

/** The sign-in page uses the same frame as every other page: side menu, top bar, page banner. */
export type LoginSlot = { role?: "parent" | "staff"; body: ReactNode };

export function HomePage({ group, topic, login }: { group?: Group; topic?: string; login?: LoginSlot } = {}) {
  const [parentIn, setParentIn] = useState(false);
  const [staffIn, setStaffIn] = useState(false);
  const [checked, setChecked] = useState(false);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [callOpen, setCallOpen] = useState(false);
  const [callBlocked, setCallBlocked] = useState(false);
  // The medical room number is set by staff on the desk, so the header always shows the saved one.
  const [schoolPhone, setSchoolPhone] = useState("");
  useEffect(() => {
    void loadPublicSchoolPhone().then((body) => setSchoolPhone(body.phone || "")).catch(() => undefined);
  }, []);

  useEffect(() => {
    const parent = Boolean(sessionStorage.getItem("shis-parent-id"));
    const staff = sessionStorage.getItem("shis-staff") === "open";
    if (parent && staff) sessionStorage.removeItem("shis-staff");
    setParentIn(parent);
    setStaffIn(staff && !parent);
    setChecked(true);
    setLang(localStorage.getItem("shis-lang") === "hi" ? "hi" : "en");
    const onPrefs = (event: Event) => {
      const next = (event as CustomEvent<{ lang?: string }>).detail?.lang;
      setLang(next === "hi" ? "hi" : "en");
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

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    event.currentTarget.style.setProperty("--tilt-x", `${(-y * 7).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${(x * 9).toFixed(2)}deg`);
  };

  const text = COPY[lang];
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const [shownGroup, setShownGroup] = useState<Group>("health");
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    // A new page starts at the top, and the side menu slides shut.
    const main = document.querySelector(".cb-home main");
    if (main) main.scrollTop = 0;
    // On a phone the page tabs scroll sideways: bring this page's tab into view.
    const row = document.querySelector<HTMLElement>(".page-tabs-row");
    const tab = row?.querySelector<HTMLElement>(".is-current");
    if (row && tab) row.scrollLeft += tab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tab.offsetWidth) / 2;
    setOpenGroup(null);
    setNavOpen(false);
  }, [group, topic, login?.role]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);
  useEffect(() => {
    if (openGroup) setShownGroup(openGroup);
    if (!openGroup) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenGroup(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openGroup]);
  const flyout = GROUPS.find((entry) => entry.id === (openGroup ?? shownGroup)) ?? GROUPS[0];

  const page = group ? GROUPS.find((item) => item.id === group) : undefined;
  const item = page?.items.find((entry) => entry.id === topic) ?? page?.items[0];

  const section = (id: string): ReactNode => {
    switch (id) {
      case "whats-new":
        return <UpdateColumn id="whats-new" title="" empty={text.newsEmpty} view={text.viewItem} items={whatsNew} hi={lang === "hi"} />;
      case "webinars":
        return <UpdateColumn id="webinars" title="" empty={text.newsEmpty} view={text.viewItem} items={webinars} gallery={slides(lang, PHOTO_SETS.webinars)} hi={lang === "hi"} />;
      case "built-from":
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            {text.blocks.map(([title, line]) => (
              <article key={title} className="cb-panel p-5">
                <GlassTitle bare as="h3" text={title} className="text-lg font-semibold" />
                <p className="mt-2 text-sm leading-relaxed text-[#3d5c4a]">{line}</p>
              </article>
            ))}
          </div>
        );
      case "visit-steps":
        return (
          <ol className="grid gap-3 sm:grid-cols-2">
            {text.steps.map(([title, line], index) => (
              <li key={title} className="rounded-2xl bg-[#f6f3ea] p-4 ring-1 ring-[#1e4d3a]/10">
                <span className="font-display text-2xl text-[#1e4d3a]">{index + 1}</span>
                <h3 className="mt-2 text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#3d5c4a]">{line}</p>
              </li>
            ))}
          </ol>
        );
      case "how-it-works":
        return (
          <div className="grid gap-3 lg:grid-cols-2">
            <article className="cb-panel p-5">
              <GlassTitle bare text={text.openTitle} className="text-lg font-semibold" />
              <ul className="mt-3 grid gap-2 text-sm leading-relaxed">
                {text.openItems.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </article>
            <article className="cb-panel p-5">
              <GlassTitle bare text={text.closedTitle} className="text-lg font-semibold" />
              <ul className="mt-3 grid gap-2 text-sm leading-relaxed">
                {text.closedItems.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </article>
          </div>
        );
      case "most-seen":
        return <ClassBoard text={text} hideTitle />;
      case "records":
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            {text.principles.map(([title, line]) => (
              <article key={title} className="rounded-2xl bg-[#f6f3ea] p-4 ring-1 ring-[#1e4d3a]/10">
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#3d5c4a]">{line}</p>
              </article>
            ))}
          </div>
        );
      case "who-for":
        return (
          <div className="grid gap-2 sm:grid-cols-3">
            {text.audiences.map(([title, line, role]) => (
              <Link key={title} to="/login" search={{ role }} className="cb-panel cb-pop p-4 text-left">
                <span className="block text-sm font-semibold">{title}</span>
                <span className="mt-1 block text-xs leading-snug text-[#3d5c4a]">{line}</span>
              </Link>
            ))}
          </div>
        );
      case "faq":
        return (
          <div className="grid gap-2">
            {text.faqs.map(([q, a]) => (
              <details key={q} className="faq-item cb-panel">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  const itemLink = (groupId: Group, entry: Item, extra = "") => (
    <Link
      key={entry.id}
      to={`/${groupId}/$topic` as "/health/$topic"}
      params={{ topic: entry.id }}
      className={`${extra}${group === groupId && item?.id === entry.id ? " is-current" : ""}`}
      aria-current={group === groupId && item?.id === entry.id ? "page" : undefined}
      onClick={() => setOpenGroup(null)}
    >
      <NavIcon name={entry.icon} />
      {entry[lang]}
    </Link>
  );

  const index = page && item ? page.items.indexOf(item) : -1;
  const prev = page && index > 0 ? page.items[index - 1] : null;
  const next = page && index >= 0 && index < page.items.length - 1 ? page.items[index + 1] : null;

  return (
    <div className="cb-home flex h-full min-h-0 flex-row overflow-hidden text-[#1c3b2e]">
      <header id="site-menu" className={`site-nav-bar${navOpen ? " is-open" : ""}`}>
        <div className="site-nav-brand">
          <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
          <button type="button" className="site-nav-close" aria-label={lang === "hi" ? "मेन्यू बंद करें" : "Close menu"} onClick={() => setNavOpen(false)}>✕</button>
        </div>
        <nav className="site-nav" aria-label="Site">
          <Link to="/" className={group || login ? undefined : "is-current"}><NavIcon name="home" />{text.navHome}</Link>
          {checked && (parentIn || staffIn) ? (
            <button type="button" className="site-nav-out nav-dup" onClick={() => window.dispatchEvent(new Event("shis-ask-signout"))}>
              <NavIcon name="out" />{text.navOut}
            </button>
          ) : (
            <Link to="/login" className={`nav-dup${login && !login.role ? " is-current" : ""}`}><NavIcon name="login" />{text.navLogin}</Link>
          )}
          <Link to="/guide" className="nav-dup"><NavIcon name="preview" />{text.navGuide}</Link>
          {GROUPS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`side-group-btn${group === entry.id ? " is-in" : ""}${openGroup === entry.id ? " is-open" : ""}`}
              data-tone={entry.id}
              aria-expanded={openGroup === entry.id}
              aria-controls="side-flyout"
              onClick={() => {
                setNavOpen(false);
                setOpenGroup((now) => (now === entry.id ? null : entry.id));
              }}
            >
              <NavIcon name={entry.icon} />
              <span>{entry[lang]}</span>
              <span className="side-group-arrow" aria-hidden="true">›</span>
            </button>
          ))}
          <Link to="/login" search={{ role: "parent" }} className={login?.role === "parent" ? "is-current" : undefined}><NavIcon name="parent" />{text.navParent}</Link>
          <Link to="/login" search={{ role: "staff" }} className={login?.role === "staff" ? "is-current" : undefined}><NavIcon name="staff" />{text.navStaff}</Link>
          <PrefsMenu />
        </nav>
        <button type="button" className="site-nav-contact" onClick={() => { setCallBlocked(false); setCallOpen(true); }}>
          <NavIcon name="phone" />
          <span>
            <span className="emergency-kicker">{text.emergency}</span>
            <span className="emergency-line">{text.emergencyLine}</span>
            {schoolPhone ? <span className="site-nav-number">{schoolPhone}</span> : null}
          </span>
        </button>
      </header>
      <div className={`site-nav-backdrop${navOpen ? " is-open" : ""}`} aria-hidden="true" onClick={() => setNavOpen(false)} />
      <nav className="phone-dock" aria-label={lang === "hi" ? "मुख्य भाग" : "Main sections"}>
        <Link to="/" className={group || login ? undefined : "is-current"}><NavIcon name="home" /><span>{text.navHome}</span></Link>
        {GROUPS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            data-tone={entry.id}
            className={`${group === entry.id ? "is-current" : ""}${openGroup === entry.id ? " is-open" : ""}`}
            aria-expanded={openGroup === entry.id}
            aria-controls="side-flyout"
            onClick={() => {
              setNavOpen(false);
              setOpenGroup((now) => (now === entry.id ? null : entry.id));
            }}
          >
            <NavIcon name={entry.icon} />
            <span>{entry[lang]}</span>
          </button>
        ))}
        <button type="button" className="phone-dock-call" onClick={() => { setCallBlocked(false); setCallOpen(true); }}>
          <NavIcon name="phone" /><span>{lang === "hi" ? "कॉल" : "Call"}</span>
        </button>
      </nav>
      <div className={`side-flyout-backdrop${openGroup ? " is-open" : ""}`} aria-hidden="true" onClick={() => setOpenGroup(null)} />
      <aside id="side-flyout" className={`side-flyout${openGroup ? " is-open" : ""}`} data-tone={flyout.id} aria-label={flyout[lang]}>
        <div className="side-flyout-head">
          <span className="tone-blob" aria-hidden="true"><NavIcon name={flyout.icon} /></span>
          <div className="min-w-0">
            <p className="side-flyout-title">{flyout[lang]}</p>
            <p className="side-flyout-lead">{flyout.lead[lang]}</p>
          </div>
          <button type="button" className="side-flyout-close" aria-label={lang === "hi" ? "बंद करें" : "Close"} onClick={() => setOpenGroup(null)}>✕</button>
        </div>
        <nav className="side-flyout-list">
          {flyout.items.map((sub, at) => (
            <span key={sub.id} className="side-flyout-row" style={{ "--at": at } as React.CSSProperties}>
              {itemLink(flyout.id, sub, "side-flyout-link")}
            </span>
          ))}
        </nav>
      </aside>
      {callOpen ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-[#1c3b2e]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="call-title">
          <div className="signout-sheet w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <p id="call-title" className="font-display text-2xl">{text.callAsk}</p>
            <p className="mt-2 text-sm">{text.callBody}</p>
            {callBlocked ? <p className="mt-2 text-sm font-semibold">{text.notReady}</p> : null}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="signout-cancel rounded-full border border-[#1e4d3a] py-2 text-sm font-semibold" onClick={() => setCallOpen(false)}>
                {text.callNo}
              </button>
              <button
                type="button"
                className="signout-go rounded-full py-2 text-sm font-semibold"
                onClick={() => {
                  const digits = schoolPhone.replace(/\D/g, "");
                  if (digits.length < 7) {
                    setCallBlocked(true);
                    return;
                  }
                  window.location.href = `tel:${digits}`;
                }}
              >
                {text.callYes}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="home-topbar lg-glass">
        <Link to="/" className="home-topbar-brand">
          <img src="/care360-logo.png" alt="Care360" />
          <span><strong>SHIS</strong><small>School Health Intelligence System</small></span>
        </Link>
        <nav className="home-topbar-actions" aria-label="Quick links">
          <Link to="/guide" className="topbar-wide"><NavIcon name="preview" />{text.navGuide}</Link>
          <Link to="/updates/$topic" params={{ topic: "whats-new" }} className="topbar-wide"><NavIcon name="news" />{text.navNews}</Link>
          {checked && (parentIn || staffIn) ? (
            <button type="button" className="home-topbar-out" onClick={() => window.dispatchEvent(new Event("shis-ask-signout"))}>
              <NavIcon name="out" />{text.navOut}
            </button>
          ) : (
            <Link to="/login" className="home-topbar-login"><NavIcon name="login" />{text.navLogin}</Link>
          )}
          <button
            type="button"
            className="home-topbar-menu"
            aria-expanded={navOpen}
            aria-controls="site-menu"
            onClick={() => { setOpenGroup(null); setNavOpen(true); }}
          >
            <svg viewBox="0 0 24 24" className="nav-ico" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            <span>{lang === "hi" ? "मेन्यू" : "Menu"}</span>
          </button>
        </nav>
      </header>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-6 sm:px-8">
        <div className="mx-auto grid max-w-5xl gap-8 pb-10">
          {login ? (
            <>
              <nav className="page-trail" aria-label={lang === "hi" ? "आप यहाँ हैं" : "You are here"}>
                <Link to="/">{text.navHome}</Link>
                <span aria-hidden="true">›</span>
                <span>{login.role === "staff" ? text.navStaff : login.role === "parent" ? text.navParent : text.navLogin}</span>
              </nav>
              <section className="grid gap-4">
                <div className="tone-banner tone-hero" data-tone="signin">
                  <span className="tone-blob tone-blob-lg" aria-hidden="true"><NavIcon name={login.role === "staff" ? "staff" : login.role === "parent" ? "parent" : "login"} /></span>
                  <div className="min-w-0">
                    <p className="warm-label tone-kicker">{lang === "hi" ? "प्रवेश" : "Sign in"}</p>
                    <div className="mt-1">
                      <GlassTitle
                        as="h1"
                        className="font-display text-3xl leading-tight text-[#1c3b2e]"
                        text={login.role === "staff"
                          ? lang === "hi" ? "मेडिकल रूम स्टाफ़" : "Medical room staff"
                          : login.role === "parent"
                            ? lang === "hi" ? "अभिभावक पोर्टल" : "Parent portal"
                            : lang === "hi" ? "SHIS में प्रवेश करें" : "Log in to SHIS"}
                      />
                    </div>
                    <p className="mt-2 text-sm text-[#3d5c4a]">
                      {login.role === "staff"
                        ? lang === "hi" ? "स्कूल नर्स और व्यवस्थापक के लिए।" : "For the school nurses and admins."
                        : lang === "hi" ? "स्कूल द्वारा दी गई पहचान और पासवर्ड से। अभिभावक केवल अपने बच्चे का रिकॉर्ड देखते हैं।" : "With the ID and password the school gave you. A parent sees only their own child."}
                    </p>
                  </div>
                </div>
                {login.body}
              </section>
            </>
          ) : page && item ? (
            <>
              <nav className="page-trail" aria-label={lang === "hi" ? "आप यहाँ हैं" : "You are here"}>
                <Link to="/">{text.navHome}</Link>
                <span aria-hidden="true">›</span>
                <span>{page[lang]}</span>
              </nav>
              <div className="page-tabs-row" role="tablist" aria-label={page[lang]} data-tone={page.id}>
                {page.items.map((sub) => itemLink(page.id, sub, "page-tab"))}
              </div>
              {page.id === "health" ? (
                <HealthTopicPage lang={lang} id={item.id} />
              ) : (
                <section className="grid gap-4">
                  <div className="tone-banner tone-hero has-photos" data-tone={page.id}>
                    <span className="tone-blob tone-blob-lg" aria-hidden="true"><NavIcon name={item.icon} /></span>
                    <div className="min-w-0">
                      <p className="warm-label tone-kicker">{page[lang]}</p>
                      <div className="mt-1"><GlassTitle as="h1" text={item[lang]} className="font-display text-3xl leading-tight text-[#1c3b2e]" /></div>
                    </div>
                    <PhotoCarousel key={page.id} className="is-thumb" captions={false} label={lang === "hi" ? "स्कूल की तस्वीरें" : "School photos"} slides={slides(lang, page.id === "about" ? PHOTO_SETS.about : PHOTO_SETS.updates)} />
                  </div>
                  {section(item.id)}
                </section>
              )}
              <div className="page-steps">
                {prev ? itemLink(page.id, prev, "cb-secondary cb-pop page-step") : <span />}
                {next ? itemLink(page.id, next, "cb-secondary cb-pop page-step is-next") : null}
              </div>
            </>
          ) : (
            <>
          <PhoneTabs
            label={lang === "hi" ? "होम के भाग" : "Home sections"}
            panes={[
              { id: "welcome", icon: "🏫", label: lang === "hi" ? "स्वागत" : "Welcome", body: (
          <section id="welcome" className="warm-hero">
            <span className="warm-dot warm-dot-a" aria-hidden="true" />
            <span className="warm-dot warm-dot-b" aria-hidden="true" />
            <div className="warm-hero-text">
              <p className="warm-kicker"><span aria-hidden="true">🏫</span> BAL BHARATI PUBLIC SCHOOL</p>
              <div className="cb-live mt-4" onPointerMove={lean} onPointerLeave={(event) => { event.currentTarget.style.setProperty("--tilt-x", "0deg"); event.currentTarget.style.setProperty("--tilt-y", "0deg"); }}>
                <h1 className="font-display text-4xl leading-[1.05] tracking-tight sm:text-[3.4rem]">
                  <LiveLine text={text.title} />
                </h1>
                <svg className="warm-squiggle" viewBox="0 0 220 16" aria-hidden="true"><path d="M3 11c22-8 40-8 58-2s34 7 52 0 38-8 56-1 28 6 48-1" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-[#24332d] sm:text-lg">
                  <LiveLine text={text.welcome} />
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {parentIn && !staffIn ? <Link to="/login" className="cb-primary cb-pop min-h-12 justify-center">{text.child}</Link> : null}
                {staffIn && !parentIn ? <Link to="/console" className="cb-primary cb-pop min-h-12 justify-center">{text.medical}</Link> : null}
                {checked && (parentIn || staffIn) && !(parentIn && staffIn) ? null : (
                  <Link to="/login" className="cb-primary cb-pop min-h-12 justify-center">{text.login}</Link>
                )}
                <Link to="/guide" className="cb-secondary cb-pop min-h-12 justify-center">{text.guide}</Link>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <DemoDeskButton className="home-demo-link" />
                <Link to="/safety" className="home-demo-link">{text.safetyLink}</Link>
              </div>
              <ul className="warm-chips" aria-label={text.privacy}>
                {text.chips.map(([icon, label]) => (
                  <li key={label}><span aria-hidden="true">{icon}</span>{label}</li>
                ))}
              </ul>
            </div>
            <figure className="warm-photos">
              <PhotoCarousel className="warm-carousel is-tall" label={lang === "hi" ? "स्कूल की तस्वीरें" : "Moments from our school"} slides={slides(lang, PHOTO_SETS.home)} />
              <figcaption className="warm-photo-note">
                <span>🩺 {lang === "hi" ? "विज़िट दर्ज" : "Visit recorded"}</span>
                <span>✅ {lang === "hi" ? "स्वीकृत" : "Approved"}</span>
                <span>📱 {lang === "hi" ? "अभिभावक को सूचना" : "Parent told"}</span>
              </figcaption>
            </figure>
          </section>
              ) },
              { id: "how", icon: "🔁", label: lang === "hi" ? "कैसे काम करता है" : "How it works", body: (
          <section id="about" className="warm-steps">
            <div>
              <p className="warm-label">{text.aboutKicker}</p>
              <div className="mt-1"><GlassTitle text={text.flowTitle} className="font-display text-3xl leading-tight" /></div>
              <p className="mt-2 max-w-3xl text-[0.95rem] leading-relaxed text-[#3d5c4a]">{text.aboutBody}</p>
            </div>
            <ol className="warm-step-row">
              {text.flow.map(([icon, title, line], at) => (
                <li key={title} className="warm-step" data-tone={["health", "updates", "about"][at]}>
                  <span className="warm-step-num" aria-hidden="true">{at + 1}</span>
                  <span className="warm-step-icon" aria-hidden="true">{icon}</span>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-sm text-[#3d5c4a]">{line}</p>
                </li>
              ))}
            </ol>
          </section>
              ) },
              { id: "explore", icon: "🧭", label: lang === "hi" ? "खोजें" : "Explore", body: (
          <section className="grid gap-4">
            <div className="flex items-end justify-between gap-3">
              <GlassTitle text={text.hubTitle} className="font-display text-3xl" />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {GROUPS.map((entry) => (
                <article key={entry.id} className="tone-card" data-tone={entry.id}>
                  <div className="tone-card-head">
                    <span className="tone-blob" aria-hidden="true"><NavIcon name={entry.icon} /></span>
                    <div>
                      <h3 className="text-xl font-semibold">{entry[lang]}</h3>
                      <p className="text-xs font-semibold opacity-80">{entry.items.length} {text.pages}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-[#3d5c4a]">{entry.lead[lang]}</p>
                  <div className="tone-links">{entry.items.map((sub) => itemLink(entry.id, sub, "tone-link"))}</div>
                </article>
              ))}
            </div>
          </section>
              ) },
            ]}
          />

          <p className="text-sm text-[#3d5c4a]">{text.full}. {text.privacy}</p>
            </>
          )}
        </div>
      </main>
      </div>
    </div>
  );
}
