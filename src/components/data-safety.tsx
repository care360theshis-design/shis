import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GlassTitle } from "@/components/live-line";

type Section = { title: string; points: string[] };

const EN: { title: string; intro: string; sections: Section[]; note: string; print: string; home: string } = {
  title: "How SHIS keeps data safe",
  intro:
    "SHIS is the School Health Intelligence System from Care360 for Bal Bharati Public School. This page is for teachers and parents who want to know who can see a child's health record, and what the system will and will not do.",
  sections: [
    {
      title: "Who can see what",
      points: [
        "A parent sees only their own child: visits, notices, and the class pattern for that child's class.",
        "The medical room staff see the students of the school and the visits they record.",
        "The public home page shows no names, photographs, visits or telephone numbers.",
        "The demo desk for reviewers hides names, phones and photos, and cannot save anything.",
      ],
    },
    {
      title: "Before a parent is told",
      points: [
        "A visit is recorded by a person in the medical room.",
        "A notice reaches a parent only after a staff member approves it, unless the school has chosen to notify that parent straight away.",
        "Parents can reply Seen, Contacted school or Call, or write their own reply.",
      ],
    },
    {
      title: "Not a diagnosis",
      points: [
        "SHIS records what the medical room saw. It does not name an illness.",
        "A class colour (green, amber, red) compares visit counts with that class's usual pace. It is not an outbreak warning.",
        "A note such as Bunking or Must see a doctor is chosen by a person, never by the system.",
      ],
    },
    {
      title: "Signing in",
      points: [
        "Parents sign in with the child's admission number and the parent password from the school.",
        "Staff sign in with the medical room login. Passwords are checked on the server.",
        "After a few wrong tries a quick question is asked. After 5 wrong passwords an ID is locked for 5 minutes.",
        "Closing Sign out ends the session on that phone or computer.",
      ],
    },
    {
      title: "Where the data lives",
      points: [
        "Records are kept in the school's database (Supabase, Singapore region) and the site runs on Vercel.",
        "Every visit and approval is written to an audit log.",
        "Removing a student from the roll keeps their past visits for the school's records but hides them from lists.",
      ],
    },
  ],
  note: "All records in this version of SHIS are sample data for review. No real student is shown.",
  print: "Print this page",
  home: "Home",
};

const HI: typeof EN = {
  title: "SHIS डेटा को कैसे सुरक्षित रखता है",
  intro:
    "SHIS, Care360 द्वारा बाल भारती पब्लिक स्कूल के लिए स्कूल स्वास्थ्य प्रणाली है। यह पेज शिक्षकों और अभिभावकों के लिए है जो जानना चाहते हैं कि बच्चे का स्वास्थ्य रिकॉर्ड कौन देख सकता है, और प्रणाली क्या करती है और क्या नहीं।",
  sections: [
    {
      title: "कौन क्या देख सकता है",
      points: [
        "अभिभावक केवल अपने बच्चे को देखते हैं: विज़िट, सूचनाएँ, और उसी कक्षा का पैटर्न।",
        "मेडिकल रूम स्टाफ स्कूल के विद्यार्थी और अपनी दर्ज विज़िट देखता है।",
        "सार्वजनिक होम पेज पर कोई नाम, फ़ोटो, विज़िट या फ़ोन नंबर नहीं है।",
        "समीक्षकों के लिए डेमो डेस्क में नाम, फ़ोन और फ़ोटो छिपे हैं, और कुछ सहेजा नहीं जा सकता।",
      ],
    },
    {
      title: "अभिभावक को बताने से पहले",
      points: [
        "विज़िट मेडिकल रूम का व्यक्ति दर्ज करता है।",
        "सूचना अभिभावक तक तभी पहुँचती है जब स्टाफ उसे स्वीकृत करे, जब तक स्कूल ने उस अभिभावक को तुरंत बताने का चुनाव न किया हो।",
        "अभिभावक देखा, स्कूल से संपर्क किया या कॉल करें चुन सकते हैं, या अपना जवाब लिख सकते हैं।",
      ],
    },
    {
      title: "यह निदान नहीं है",
      points: [
        "SHIS वही दर्ज करता है जो मेडिकल रूम ने देखा। यह किसी बीमारी का नाम नहीं देता।",
        "कक्षा का रंग (हरा, पीला, लाल) विज़िट की संख्या को उस कक्षा की सामान्य गति से मिलाता है। यह महामारी की चेतावनी नहीं है।",
        "अनुपस्थित होने का संदेह या डॉक्टर को दिखाएँ जैसा नोट एक व्यक्ति चुनता है, प्रणाली नहीं।",
      ],
    },
    {
      title: "प्रवेश",
      points: [
        "अभिभावक बच्चे के प्रवेश संख्या और स्कूल से मिले पासवर्ड से प्रवेश करते हैं।",
        "स्टाफ मेडिकल रूम लॉगिन से प्रवेश करता है। पासवर्ड सर्वर पर जाँचे जाते हैं।",
        "कुछ गलत प्रयासों के बाद एक छोटा प्रश्न पूछा जाता है। 5 गलत पासवर्ड के बाद वह आईडी 5 मिनट के लिए बंद होती है।",
        "बाहर निकलें उस फ़ोन या कंप्यूटर पर सत्र बंद करता है।",
      ],
    },
    {
      title: "डेटा कहाँ रहता है",
      points: [
        "रिकॉर्ड स्कूल के डेटाबेस (Supabase, सिंगापुर) में रहते हैं और साइट Vercel पर चलती है।",
        "हर विज़िट और स्वीकृति ऑडिट लॉग में लिखी जाती है।",
        "किसी विद्यार्थी को सूची से हटाने पर उसकी पुरानी विज़िट स्कूल के रिकॉर्ड में रहती हैं पर सूचियों में नहीं दिखतीं।",
      ],
    },
  ],
  note: "SHIS के इस संस्करण के सभी रिकॉर्ड समीक्षा के लिए नमूना डेटा हैं। कोई असली विद्यार्थी नहीं दिखाया गया है।",
  print: "यह पेज प्रिंट करें",
  home: "होम",
};

/** A one-page, printable explanation of who sees what in SHIS. */
export function DataSafety() {
  const [hindi, setHindi] = useState(false);
  useEffect(() => {
    setHindi(localStorage.getItem("shis-lang") === "hi");
  }, []);
  const text = hindi ? HI : EN;

  return (
    <div className="safety-page lg-app h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto grid max-w-3xl gap-5 pb-10">
        <div className="safety-actions flex flex-wrap items-center justify-between gap-2">
          <Link to="/" className="lg-chip px-3 py-1.5 text-sm font-semibold">{text.home}</Link>
          <button type="button" onClick={() => window.print()} className="cb-primary px-4 py-2 text-sm font-semibold">{text.print}</button>
        </div>
        <header className="cb-panel p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#1e4d3a]">BAL BHARATI PUBLIC SCHOOL · CARE360</p>
          <GlassTitle bare as="h1" text={text.title} className="font-display mt-2 text-3xl leading-tight sm:text-4xl" />
          <p className="mt-3 text-base leading-relaxed">{text.intro}</p>
        </header>
        {text.sections.map((section) => (
          <section key={section.title} className="cb-panel safety-section p-5">
            <GlassTitle bare text={section.title} className="font-display text-xl" />
            <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-sm leading-relaxed">
              {section.points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </section>
        ))}
        <p className="empty-state">{text.note}</p>
      </div>
    </div>
  );
}
