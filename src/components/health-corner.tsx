import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BmiPie } from "@/components/bmi-pie";
import { CounselBookingCard } from "@/components/counsel-booking";
import { PhoneTabs, usePhone } from "@/components/phone-tabs";
import { HealthHelper } from "@/components/care-panel";
import { GlassTitle } from "@/components/live-line";
import { HEALTH_FORMS, buildFormPdf } from "@/lib/shis/health-forms";
import { loadPublicCamps } from "@/lib/shis/desk";

type Lang = "en" | "hi";
type Topic = { id: string; icon: string; title: string; lead: string; groups: [string, string[]][]; signIn?: string };

const COPY: Record<Lang, { title: string; intro: string; topics: Topic[]; helperTitle: string; helperLead: string; councilTitle: string; councilLead: string; signIn: string; more: string }> = {
  en: {
    title: "Health corner",
    intro: "Open to everyone. General guidance from the school's medical room, not a diagnosis. For your own child, sign in.",
    more: "Read more",
    signIn: "Sign in to see your child's record",
    topics: [
      {
        id: "blood-bank",
        icon: "🩸",
        title: "School blood bank",
        lead: "The school keeps a blood bank and a list of willing donors from staff and parents, so help is ready in an emergency.",
        groups: [
          ["Who can give blood", ["Adults aged 18 to 65 who weigh at least 45 kg and feel well on the day.", "At least 3 months since the last donation.", "Students do not donate. The list is for staff and parents who choose to join."]],
          ["How to join or ask for blood", ["Visit or call the medical room to add your name and blood group to the donor list.", "In an emergency, the medical room contacts matching donors and the nearest licensed blood centre.", "Blood groups are kept only inside the signed-in medical desk, never on this page."]],
          ["On donation day", ["Eat a normal meal and drink water first.", "Rest for 10 to 15 minutes afterwards and avoid heavy exercise that day."]],
        ],
      },
      {
        id: "nutrition",
        icon: "🥗",
        title: "Food safety and nutrition",
        lead: "A balanced tiffin and clean hands do more for a child's day than any supplement.",
        groups: [
          ["A balanced tiffin", ["A cereal or roti, a pulse, egg, paneer or curd, and a vegetable or fruit.", "Try for different colours on the plate across the week.", "Water from home in a clean bottle. Six to eight glasses a day, more in summer."]],
          ["Less of", ["Food high in fat, sugar or salt: chips, fried snacks, sweets, sugary and cold drinks.", "By FSSAI rules (2020), such food is not sold in school canteens or within 50 metres of the school gate."]],
          ["Food safety", ["Wash hands with soap before eating and after the toilet.", "Pack tiffin fresh; cooked food left warm for hours can spoil, especially in summer.", "Check the date on packed food.", "A child with a food allergy should not share tiffin. Tell the medical room about the allergy."]],
        ],
      },
      {
        id: "deworming",
        icon: "💊",
        title: "Deworming",
        lead: "Worms spread through soil and dirty hands and can cause tiredness, poor appetite and anaemia. One tablet twice a year protects children.",
        groups: [
          ["National Deworming Day", ["Held on 10 February and 10 August across India, in schools and anganwadis.", "Each child chews one albendazole 400 mg tablet (half a tablet for ages 1 to 2), free of cost.", "It is given after a meal, under a teacher's eye."]],
          ["After the tablet", ["Mild nausea or stomach ache can happen and passes quickly.", "A child who is ill that day takes it later, on the mop-up day."]],
          ["Keep worms away", ["Wash hands with soap, keep nails short, wear footwear outdoors.", "Drink clean water and wash fruit and vegetables."]],
        ],
        signIn: "Your child's deworming dates are in the parent portal.",
      },
      {
        id: "mind",
        icon: "🧠",
        title: "Mental health",
        lead: "Feelings matter as much as fevers. Children do best when an adult notices early and listens.",
        groups: [
          ["Signs to notice", ["Changes in sleep or appetite, or being tired all the time.", "Pulling away from friends, family or things they enjoyed.", "Sudden anger, worry, tearfulness or falling marks.", "Talk of hopelessness or of hurting themselves: act the same day."]],
          ["How to help", ["Listen without judging; ask how they feel and let them finish.", "Keep a steady routine: sleep, meals, play and less screen time at night.", "In exam season, break study into short blocks with breaks.", "Talk to the class teacher or the school counsellor; it is confidential."]],
          ["Free help, any time", ["Tele-MANAS (Government of India): 14416 or 1-800-891-4416, free, 24 hours, in many Indian languages.", "In an emergency call 112."]],
        ],
      },
    ],
    helperTitle: "Before you see a doctor",
    helperLead: "First steps for fever, vomiting, nosebleeds, injuries and more. Information only.",
    councilTitle: "Health regulatory council",
    councilLead: "SHIS and the school's health guidance are reviewed by the council.",
  },
  hi: {
    title: "स्वास्थ्य कोना",
    intro: "सबके लिए खुला। स्कूल के मेडिकल रूम की सामान्य सलाह, निदान नहीं। अपने बच्चे के लिए साइन इन करें।",
    more: "और पढ़ें",
    signIn: "अपने बच्चे का रिकॉर्ड देखने के लिए साइन इन करें",
    topics: [
      {
        id: "blood-bank",
        icon: "🩸",
        title: "स्कूल ब्लड बैंक",
        lead: "स्कूल एक ब्लड बैंक और स्टाफ व अभिभावकों में से इच्छुक दाताओं की सूची रखता है, ताकि आपातकाल में मदद तैयार रहे।",
        groups: [
          ["कौन रक्तदान कर सकता है", ["18 से 65 वर्ष के वयस्क, कम से कम 45 किलो वज़न, और उस दिन स्वस्थ।", "पिछले दान को कम से कम 3 महीने हो चुके हों।", "विद्यार्थी रक्तदान नहीं करते। सूची स्टाफ और इच्छुक अभिभावकों के लिए है।"]],
          ["जुड़ें या रक्त माँगें", ["दाता सूची में नाम और ब्लड ग्रुप जोड़ने के लिए मेडिकल रूम आएँ या कॉल करें।", "आपातकाल में मेडिकल रूम मेल खाते दाताओं और निकटतम लाइसेंस प्राप्त ब्लड सेंटर से संपर्क करता है।", "ब्लड ग्रुप केवल साइन-इन मेडिकल डेस्क में रहते हैं, इस पेज पर कभी नहीं।"]],
          ["दान के दिन", ["पहले सामान्य भोजन करें और पानी पिएँ।", "बाद में 10 से 15 मिनट आराम करें और उस दिन भारी व्यायाम न करें।"]],
        ],
      },
      {
        id: "nutrition",
        icon: "🥗",
        title: "खाद्य सुरक्षा और पोषण",
        lead: "संतुलित टिफ़िन और साफ़ हाथ बच्चे के दिन के लिए किसी भी सप्लीमेंट से ज़्यादा करते हैं।",
        groups: [
          ["संतुलित टिफ़िन", ["अनाज या रोटी, दाल, अंडा, पनीर या दही, और सब्ज़ी या फल।", "हफ़्ते भर थाली में अलग-अलग रंग रखें।", "घर से साफ़ बोतल में पानी। दिन में 6 से 8 गिलास, गर्मी में ज़्यादा।"]],
          ["कम करें", ["ज़्यादा वसा, चीनी या नमक वाला खाना: चिप्स, तले स्नैक्स, मिठाई, मीठे और ठंडे पेय।", "FSSAI नियम (2020) के अनुसार ऐसा खाना स्कूल कैंटीन में और स्कूल गेट के 50 मीटर के भीतर नहीं बिकता।"]],
          ["खाद्य सुरक्षा", ["खाने से पहले और शौचालय के बाद साबुन से हाथ धोएँ।", "टिफ़िन ताज़ा पैक करें; पका खाना घंटों गर्म रहने पर ख़राब हो सकता है, ख़ासकर गर्मी में।", "पैक्ड खाने की तारीख़ देखें।", "खाद्य एलर्जी वाला बच्चा टिफ़िन साझा न करे। मेडिकल रूम को एलर्जी बताएँ।"]],
        ],
      },
      {
        id: "deworming",
        icon: "💊",
        title: "कृमि मुक्ति (डीवर्मिंग)",
        lead: "कीड़े मिट्टी और गंदे हाथों से फैलते हैं और थकान, भूख की कमी व खून की कमी कर सकते हैं। साल में दो बार एक गोली बच्चों की रक्षा करती है।",
        groups: [
          ["राष्ट्रीय कृमि मुक्ति दिवस", ["पूरे भारत में 10 फ़रवरी और 10 अगस्त को, स्कूलों और आंगनवाड़ियों में।", "हर बच्चा एल्बेंडाज़ोल 400 mg की एक गोली चबाता है (1 से 2 वर्ष के लिए आधी), मुफ़्त।", "यह भोजन के बाद, शिक्षक की निगरानी में दी जाती है।"]],
          ["गोली के बाद", ["हल्की मतली या पेट दर्द हो सकता है और जल्दी ठीक हो जाता है।", "उस दिन बीमार बच्चा बाद में, मॉप-अप दिवस पर गोली लेता है।"]],
          ["कीड़ों से बचाव", ["साबुन से हाथ धोएँ, नाखून छोटे रखें, बाहर जूते-चप्पल पहनें।", "साफ़ पानी पिएँ और फल-सब्ज़ियाँ धोएँ।"]],
        ],
        signIn: "आपके बच्चे की डीवर्मिंग तारीख़ें अभिभावक पोर्टल में हैं।",
      },
      {
        id: "mind",
        icon: "🧠",
        title: "मानसिक स्वास्थ्य",
        lead: "भावनाएँ बुखार जितनी ही मायने रखती हैं। जब कोई बड़ा जल्दी ध्यान दे और सुने, बच्चे बेहतर करते हैं।",
        groups: [
          ["ध्यान देने वाले संकेत", ["नींद या भूख में बदलाव, या हर समय थकान।", "दोस्तों, परिवार या पसंद की चीज़ों से दूरी।", "अचानक ग़ुस्सा, चिंता, रोना या अंक गिरना।", "निराशा या ख़ुद को चोट पहुँचाने की बात: उसी दिन क़दम उठाएँ।"]],
          ["कैसे मदद करें", ["बिना टोके सुनें; पूछें कि कैसा लग रहा है और पूरी बात सुनें।", "नियमित दिनचर्या: नींद, भोजन, खेल और रात में कम स्क्रीन।", "परीक्षा के समय पढ़ाई को छोटे हिस्सों और ब्रेक में बाँटें।", "कक्षा शिक्षक या स्कूल काउंसलर से बात करें; यह गोपनीय है।"]],
          ["मुफ़्त मदद, कभी भी", ["टेली-मानस (भारत सरकार): 14416 या 1-800-891-4416, मुफ़्त, 24 घंटे, कई भारतीय भाषाओं में।", "आपातकाल में 112 पर कॉल करें।"]],
        ],
      },
    ],
    helperTitle: "डॉक्टर को दिखाने से पहले",
    helperLead: "बुखार, उल्टी, नकसीर, चोट आदि के पहले क़दम। केवल जानकारी।",
    councilTitle: "स्वास्थ्य नियामक परिषद",
    councilLead: "SHIS और स्कूल की स्वास्थ्य सलाह की समीक्षा परिषद करती है।",
  },
};

export const COUNCIL = ["Kajol Sachdeva", "Preeti Khanna", "R. Raman", "Saurabh Sardana", "Upasna Dembla"];

const CAMP_ICON: Record<string, string> = { eye: "👁️", dental: "🦷", vaccination: "💉", checkup: "🩺", counsellor: "💬", other: "📋" };

/** The Health corner menu: one page each. */
export const HEALTH_TOPICS: { id: string; icon: string; en: string; hi: string }[] = [
  { id: "blood-bank", icon: "🩸", en: "Blood bank", hi: "ब्लड बैंक" },
  { id: "nutrition", icon: "🥗", en: "Food and nutrition", hi: "भोजन और पोषण" },
  { id: "deworming", icon: "💊", en: "Deworming", hi: "कृमि मुक्ति" },
  { id: "mind", icon: "🧠", en: "Mental health", hi: "मानसिक स्वास्थ्य" },
  { id: "camps", icon: "🗓️", en: "Health camps", hi: "स्वास्थ्य शिविर" },
  { id: "before-the-doctor", icon: "🩺", en: "Before the doctor", hi: "डॉक्टर से पहले" },
  { id: "council", icon: "👥", en: "Health council", hi: "स्वास्थ्य परिषद" },
];

function Camps({ lang }: { lang: Lang }) {
  const [camps, setCamps] = useState<{ title: string; kind: string; campOn: string; classes: string }[] | null>(null);
  useEffect(() => {
    void loadPublicCamps()
      .then((body) => setCamps(body.camps ?? []))
      .catch(() => setCamps([]));
  }, []);
  return (
    <article className="cb-panel p-6">
      <p className="text-sm text-[#3d5c4a]">
        {lang === "hi"
          ? "आँख, दाँत और टीकाकरण शिविर, जाँच और काउंसलर सत्र। अभिभावक पोर्टल के सहमति टैब में हाँ या ना कहें।"
          : "Eye, dental and vaccination camps, check-ups and counsellor sessions. Parents give or refuse consent in the Consent tab of the parent portal."}
      </p>
      {camps === null ? <div className="skeleton-line mt-3" /> : camps.length === 0 ? (
        <p className="mt-3 text-sm">{lang === "hi" ? "अभी कोई शिविर घोषित नहीं है। घोषणा होने पर यहाँ दिखेगा।" : "No camp is announced right now. It shows here when the medical room posts one."}</p>
      ) : null}
      <ul className="council-list">
        {(camps ?? []).map((camp) => (
          <li key={`${camp.title}-${camp.campOn}`}>
            <span className="corner-icon" aria-hidden="true">{CAMP_ICON[camp.kind] || "📋"}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{camp.title}</span>
              <span className="block text-xs">
                {new Date(camp.campOn).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" })} · {camp.classes || (lang === "hi" ? "पूरा स्कूल" : "Whole school")}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <Link to="/login" search={{ role: "parent" } as never} className="corner-signin mt-4">🔒 {lang === "hi" ? "सहमति देने के लिए साइन इन करें" : "Sign in to give consent"}</Link>
    </article>
  );
}

/** Real photos and posters from events at school, shown on the topic they belong to. */
function SchoolPhotos({ lang, kicker, title, lead, photos, tall = false, wide = false }: { lang: Lang; kicker: { en: string; hi: string }; title: { en: string; hi: string }; lead: { en: string; hi: string }; photos: { src: string; alt: string }[]; tall?: boolean; wide?: boolean }) {
  return (
    <article className="cb-panel school-photos p-6" data-tone="health">
      <p className="warm-label tone-kicker">{kicker[lang]}</p>
      <h2 className="mt-1 text-lg font-semibold">{title[lang]}</h2>
      <p className="mt-1 text-sm text-[#3d5c4a]">{lead[lang]}</p>
      <div className={`school-photos-grid${tall ? " is-tall" : ""}${wide ? " is-wide" : ""}`}>
        {photos.map((photo) => (
          <a key={photo.src} href={photo.src} target="_blank" rel="noopener noreferrer">
            <img src={photo.src} alt={photo.alt} loading="lazy" />
          </a>
        ))}
      </div>
    </article>
  );
}

const BLOOD_DRIVE = {
  kicker: { en: "At our school", hi: "हमारे स्कूल में" },
  title: { en: "Blood donation drive · 1 August 2026", hi: "रक्तदान शिविर · 1 अगस्त 2026" },
  lead: {
    en: "A Rotary mobile blood donation van came to school. Student volunteers welcomed the donors, and the school received a certificate of appreciation.",
    hi: "रोटरी की मोबाइल रक्तदान वैन स्कूल आई। छात्र स्वयंसेवकों ने दाताओं का स्वागत किया और स्कूल को प्रशंसा पत्र मिला।",
  },
  photos: [
    { src: "/blood-drive-van.jpg", alt: "Student volunteers beside the Rotary mobile blood donation van" },
    { src: "/blood-drive-donor.jpg", alt: "A donor giving blood inside the van" },
    { src: "/blood-drive-certificate.jpg", alt: "The school receives a certificate of appreciation" },
  ],
};

const GUT_TALK = {
  kicker: { en: "At our school", hi: "हमारे स्कूल में" },
  title: { en: "Gut Health: Key to a Healthy Life", hi: "पेट की सेहत: स्वस्थ जीवन की कुंजी" },
  lead: {
    en: "A talk for students in the school library on gut health and why it matters for a healthy life. Each student was given a probiotic drink afterwards.",
    hi: "स्कूल पुस्तकालय में छात्रों के लिए पेट की सेहत और स्वस्थ जीवन में उसकी भूमिका पर एक वार्ता। बाद में हर छात्र को प्रोबायोटिक पेय दिया गया।",
  },
  photos: [
    { src: "/gut-health-talk.jpg", alt: "Students watching the Gut Health talk in the library" },
    { src: "/gut-health-snack.jpg", alt: "Students collect a probiotic drink after the talk" },
  ],
};

const CANCER_BUS = {
  kicker: { en: "Screening at school", hi: "स्कूल में जाँच" },
  title: { en: "Cancer Awareness on Wheels · 19 September 2026", hi: "कैंसर जागरूकता ऑन व्हील्स · 19 सितंबर 2026" },
  lead: {
    en: "Rajiv Gandhi Cancer Institute and Research Centre's preventive oncology bus at BBPS Pitampura, with the Alumni Association. Anyone with a positive screening is treated free at RGCIRC, Rohini.",
    hi: "राजीव गांधी कैंसर संस्थान एवं अनुसंधान केंद्र की जाँच बस, BBPS पीतमपुरा में, पूर्व छात्र संघ के साथ। जाँच में कुछ मिलने पर RGCIRC, रोहिणी में मुफ़्त इलाज।",
  },
  photos: [{ src: "/cancer-awareness-on-wheels.jpg", alt: "Poster: Cancer Awareness on Wheels, 19 September 2026, 10 AM to 1 PM, BBPS Pitampura" }],
};

const CHECKUP_DAY = {
  kicker: { en: "In our medical room", hi: "हमारे मेडिकल रूम में" },
  title: { en: "Student health check-up", hi: "छात्रों की स्वास्थ्य जाँच" },
  lead: {
    en: "Class by class, students line up for height, weight, eyes, ears and blood pressure. The readings go on each child's card, and parents see them under Check-ups.",
    hi: "कक्षा दर कक्षा, छात्र लंबाई, वज़न, आँख, कान और ब्लड प्रेशर की जाँच के लिए आते हैं। नतीजे हर बच्चे के कार्ड पर दर्ज होते हैं, और अभिभावक उन्हें 'जाँच' में देखते हैं।",
  },
  photos: [
    { src: "/checkup-height.jpg", alt: "A student's height being measured against the wall" },
    { src: "/checkup-weight.jpg", alt: "A student standing on the weighing scale" },
    { src: "/checkup-eyes.jpg", alt: "A student covers one eye for the eye test" },
    { src: "/checkup-ears.jpg", alt: "The school doctor looks into a student's ear with a torch" },
    { src: "/checkup-bp.jpg", alt: "A student's blood pressure being taken while classmates wait" },
    { src: "/checkup-queue.jpg", alt: "Students line up while the doctor checks a classmate" },
  ],
};

const STAFF_TESTS = {
  kicker: { en: "For our teachers and staff", hi: "शिक्षकों और कर्मचारियों के लिए" },
  title: { en: "Blood tests for staff", hi: "कर्मचारियों के लिए रक्त जाँच" },
  lead: {
    en: "The medical room looks after the adults too. A lab team comes to school and takes blood samples from teachers and staff for their tests.",
    hi: "मेडिकल रूम बड़ों का भी ध्यान रखता है। लैब की टीम स्कूल आकर शिक्षकों और कर्मचारियों की जाँच के लिए रक्त नमूना लेती है।",
  },
  photos: [
    { src: "/staff-blood-test-1.jpg", alt: "A teacher waits as the lab technician gets ready to take a sample" },
    { src: "/staff-blood-test-2.jpg", alt: "A staff member gives a blood sample while a colleague keeps the register" },
    { src: "/staff-blood-test-4.jpg", alt: "A staff member gives a blood sample in the medical room" },
    { src: "/staff-blood-test-3.jpg", alt: "A smiling teacher gives a blood sample" },
    { src: "/staff-blood-test-5.jpg", alt: "A staff member gets ready for a blood test" },
  ],
};

const DEWORMING_DAY = {
  kicker: { en: "At our school", hi: "हमारे स्कूल में" },
  title: { en: "National Deworming Day in class", hi: "कक्षा में राष्ट्रीय कृमि मुक्ति दिवस" },
  lead: {
    en: "Each child is given the deworming tablet in class, after a short talk on the 9 ways to prevent worm infection.",
    hi: "कृमि संक्रमण से बचने के 9 तरीकों पर छोटी बातचीत के बाद, हर बच्चे को कक्षा में कृमि मुक्ति की गोली दी जाती है।",
  },
  photos: [
    { src: "/deworming-day-1.jpg", alt: "A teacher hands out deworming tablets to junior students in front of the National Deworming Day slide" },
    { src: "/deworming-day-2.jpg", alt: "Junior students hold out their hands for the deworming tablet" },
  ],
};

/** The tab name for the part of a page that does something (chart, booking, list). */
const TOOL: Record<string, { icon: string; en: string; hi: string }> = {
  nutrition: { icon: "📊", en: "BMI chart", hi: "BMI चार्ट" },
  mind: { icon: "🗓", en: "Book", hi: "समय लें" },
  camps: { icon: "🏕", en: "Camps", hi: "शिविर" },
  "blood-bank": { icon: "📷", en: "Photos", hi: "तस्वीरें" },
  deworming: { icon: "📷", en: "Photos", hi: "तस्वीरें" },
  "before-the-doctor": { icon: "🩺", en: "Helper", hi: "सहायक" },
  council: { icon: "👥", en: "Members", hi: "सदस्य" },
};

/** One Health corner page. Public guidance only; no child's data is shown here. */
export function HealthTopicPage({ lang, id }: { lang: Lang; id: string }) {
  const text = COPY[lang];
  const menu = HEALTH_TOPICS.find((item) => item.id === id) ?? HEALTH_TOPICS[0];
  const topic = text.topics.find((item) => item.id === menu.id);

  const hi = lang === "hi";
  const phone = usePhone();
  const article = topic ? (
    <article className="cb-panel corner-card tone-article p-6" data-tone="health">
      <p className="text-base leading-relaxed text-[#24332d]">{topic.lead}</p>
      {topic.groups.map(([heading, lines], groupIndex) => {
        const list = <ul className="corner-first">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
        if (groupIndex === 0) return <div key={heading}>{list}</div>;
        if (phone) {
          return (
            <details key={heading} className="phone-fold">
              <summary>{heading}</summary>
              {list}
            </details>
          );
        }
        return (
          <div key={heading}>
            <p className="corner-h">{heading}</p>
            {list}
          </div>
        );
      })}
      {topic.signIn ? (
        <Link to="/login" search={{ role: "parent" } as never} className="corner-signin">
          🔒 {topic.signIn}
        </Link>
      ) : null}
    </article>
  ) : null;

  const tool =
    menu.id === "nutrition" ? (
      <>
        <BmiPie lang={lang} />
        <SchoolPhotos lang={lang} {...GUT_TALK} />
      </>
    )
    : menu.id === "mind" ? <CounselBookingCard lang={lang} />
    : menu.id === "camps" ? (
      <>
        <Camps lang={lang} />
        <SchoolPhotos lang={lang} {...CHECKUP_DAY} />
        <SchoolPhotos lang={lang} {...STAFF_TESTS} />
        <SchoolPhotos lang={lang} {...CANCER_BUS} tall />
      </>
    )
    : menu.id === "blood-bank" ? <SchoolPhotos lang={lang} {...BLOOD_DRIVE} />
    : menu.id === "deworming" ? <SchoolPhotos lang={lang} {...DEWORMING_DAY} wide />
    : menu.id === "before-the-doctor" ? (
      <article className="cb-panel p-6">
        <p className="mb-3 text-sm text-[#3d5c4a]">{text.helperLead}</p>
        <HealthHelper lang={lang} />
      </article>
    )
    : menu.id === "council" ? (
      <article className="cb-panel council p-6">
        <p className="text-sm text-[#3d5c4a]">{text.councilLead}</p>
        <ul className="council-list">
          {COUNCIL.map((name) => (
            <li key={name}>
              <span className="council-initials" aria-hidden="true">{name.replace(/\./g, "").split(" ").map((part) => part[0]).join("").slice(0, 2)}</span>
              <span className="font-semibold">{name}</span>
            </li>
          ))}
        </ul>
      </article>
    )
    : null;

  return (
    <section className="grid gap-4">
      <div className="tone-banner tone-hero" data-tone="health">
        <span className="tone-blob tone-blob-lg" aria-hidden="true">{menu.icon}</span>
        <div className="min-w-0">
          <p className="warm-label tone-kicker">{text.title}</p>
          <div className="mt-1"><GlassTitle as="h1" text={topic ? topic.title : menu.id === "before-the-doctor" ? text.helperTitle : menu.id === "council" ? text.councilTitle : menu[lang]} className="font-display text-3xl leading-tight text-[#1c3b2e]" /></div>
          <p className="mt-2 text-sm text-[#3d5c4a]">{text.intro}</p>
        </div>
      </div>

      <PhoneTabs
        label={hi ? "इस पेज के भाग" : "Parts of this page"}
        panes={[
          { id: "read", icon: "📖", label: hi ? "पढ़ें" : "Read", body: article },
          { id: "tool", icon: TOOL[menu.id]?.icon ?? "", label: TOOL[menu.id]?.[lang] ?? "", body: tool },
          { id: "form", icon: "📄", label: hi ? "फ़ॉर्म" : "Form", body: HEALTH_FORMS[menu.id] ? <FormCard lang={lang} id={menu.id} /> : null },
        ]}
      />
    </section>
  );
}

/** A printable form for this topic. No sign-in: download, print, fill in by hand, return to school. */
function FormCard({ lang, id }: { lang: Lang; id: string }) {
  const form = HEALTH_FORMS[id];
  const hi = lang === "hi";
  const file = `SHIS-${form.id}-form.pdf`;
  const save = () => {
    const url = URL.createObjectURL(buildFormPdf(form));
    const link = document.createElement("a");
    link.href = url;
    link.download = file;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const print = () => {
    const url = URL.createObjectURL(buildFormPdf(form));
    const opened = window.open(url, "_blank");
    if (!opened) window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  return (
    <article className="form-card" data-tone="health">
      <span className="form-card-icon" aria-hidden="true">📄</span>
      <div className="min-w-0 flex-1">
        <p className="warm-label tone-kicker">{hi ? "प्रिंट करने योग्य फ़ॉर्म" : "Printable form"}</p>
        <h2 className="mt-1 text-lg font-semibold">{form.title}</h2>
        <p className="mt-1 text-sm text-[#3d5c4a]">{form.summary[lang]}</p>
        <p className="mt-1 text-xs text-[#3d5c4a]">
          {hi
            ? "प्रवेश की ज़रूरत नहीं। डाउनलोड करें, प्रिंट करें, भरें, हस्ताक्षर करें और मेडिकल रूम में जमा करें। फ़ॉर्म अंग्रेज़ी में है।"
            : "No sign-in needed. Download, print, fill in by hand, sign, and hand it to the medical room."}
        </p>
      </div>
      <div className="form-card-actions">
        <button type="button" className="cb-primary cb-pop justify-center" onClick={save}>⬇ {hi ? "PDF डाउनलोड करें" : "Download PDF"}</button>
        <button type="button" className="cb-secondary cb-pop justify-center" onClick={print}>🖨 {hi ? "प्रिंट के लिए खोलें" : "Open to print"}</button>
      </div>
    </article>
  );
}
