import type { Slide } from "@/components/photo-carousel";

type Lang = "en" | "hi";

/** The real school photos the site uses, one of each moment (no near-repeats), with a caption in both languages. */
const PHOTOS = {
  gutTalk: { src: "/gut-health-talk.jpg", en: "Gut Health talk in the school library", hi: "स्कूल पुस्तकालय में पेट की सेहत पर वार्ता" },
  gutSnack: { src: "/gut-health-snack.jpg", en: "A probiotic drink for every student after the talk", hi: "वार्ता के बाद हर छात्र को प्रोबायोटिक पेय" },
  bloodVan: { src: "/blood-drive-van.jpg", en: "Student volunteers at the blood donation drive", hi: "रक्तदान शिविर में छात्र स्वयंसेवक" },
  bloodDonor: { src: "/blood-drive-donor.jpg", en: "A donor gives blood in the Rotary mobile van", hi: "रोटरी मोबाइल वैन में रक्तदान" },
  bloodCert: { src: "/blood-drive-certificate.jpg", en: "The school receives a certificate of appreciation", hi: "स्कूल को प्रशंसा पत्र" },
  checkupHeight: { src: "/checkup-height.jpg", en: "Height check at the student health check-up", hi: "स्वास्थ्य जाँच में लंबाई की जाँच" },
  checkupWeight: { src: "/checkup-weight.jpg", en: "Weight check in the medical room", hi: "मेडिकल रूम में वज़न की जाँच" },
  checkupEyes: { src: "/checkup-eyes.jpg", en: "Eye test, one eye at a time", hi: "आँखों की जाँच, एक-एक आँख" },
  checkupEars: { src: "/checkup-ears.jpg", en: "The school doctor checks a student's ear", hi: "स्कूल डॉक्टर कान की जाँच करते हुए" },
  checkupBp: { src: "/checkup-bp.jpg", en: "Blood pressure check while classmates wait", hi: "ब्लड प्रेशर की जाँच, साथी इंतज़ार में" },
  staffTest: { src: "/staff-blood-test-2.jpg", en: "Blood tests for teachers and staff at school", hi: "स्कूल में शिक्षकों और कर्मचारियों की रक्त जाँच" },
  staffSmile: { src: "/staff-blood-test-3.jpg", en: "A smiling teacher gives a blood sample", hi: "मुस्कुराते हुए एक शिक्षिका रक्त नमूना देती हैं" },
  menstrualPosters: { src: "/menstrual-health-posters.jpg", en: "Menstrual Health and Hygiene session, with Unicharm India", hi: "यूनिचार्म इंडिया के साथ मासिक धर्म स्वास्थ्य सत्र" },
  menstrualKits: { src: "/menstrual-health-kits.jpg", en: "Every girl went home with a kit and a booklet", hi: "हर छात्रा को किट और पुस्तिका मिली" },
  deworming: { src: "/deworming-day-1.jpg", en: "National Deworming Day: tablets given in class", hi: "राष्ट्रीय कृमि मुक्ति दिवस: कक्षा में गोली" },
  mindFriends: { src: "/mental-health-friends-session.jpg", en: "Class session on friendship and the strengths you have, 22 September 2026", hi: "दोस्ती और अपनी खूबियों पर कक्षा सत्र, 22 सितंबर 2026" },
  medicalRoom: { src: "/medical-room-students.jpg", en: "Senior students with a teacher in the medical room", hi: "मेडिकल रूम में शिक्षिका के साथ वरिष्ठ छात्राएँ" },
} as const;

type Key = keyof typeof PHOTOS;

export function slides(lang: Lang, keys: Key[]): Slide[] {
  return keys.map((key) => ({ src: PHOTOS[key].src, alt: PHOTOS[key][lang], caption: PHOTOS[key][lang] }));
}

/** Which photos each banner shows. */
export const PHOTO_SETS = {
  home: ["gutTalk", "checkupBp", "menstrualPosters", "bloodVan", "deworming", "checkupEars"],
  updates: ["bloodVan", "menstrualKits", "gutTalk", "staffSmile"],
  about: ["medicalRoom", "checkupEars", "staffTest", "checkupHeight"],
  signin: ["gutSnack", "checkupBp", "menstrualKits", "medicalRoom"],
  parentCheckups: ["checkupHeight", "checkupBp", "checkupEyes", "checkupEars"],
  webinars: ["menstrualKits", "gutSnack", "bloodCert", "checkupEyes", "staffTest", "medicalRoom"],
  health: {
    "blood-bank": ["bloodDonor", "bloodCert"],
    nutrition: ["checkupWeight", "checkupHeight"],
    deworming: ["deworming"],
    mind: ["mindFriends", "medicalRoom"],
    camps: ["bloodVan", "menstrualPosters"],
    "before-the-doctor": ["checkupEars", "checkupEyes"],
    council: ["medicalRoom", "menstrualPosters"],
  } as Record<string, Key[]>,
} satisfies Record<string, Key[] | Record<string, Key[]>>;
