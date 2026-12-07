export type SchoolUpdate = {
  date: string;
  title: string;
  note?: string;
  href?: string;
  image?: string;
  imageAlt?: string;
  /** "tall" for a poster: shown whole instead of cropped to a wide strip. */
  imageShape?: "wide" | "tall" | "photo";
};

export type GalleryImage = { src: string; alt: string };

/** Newest first. Date is YYYY-MM-DD. Leave href off when there is no page or recording. */
export const whatsNew: SchoolUpdate[] = [
  {
    date: "2026-12-07",
    title: "HPV vaccine: a note for parents of girls",
    note: "Following Delhi Directorate of Education and Health Department guidance, the school is helping families learn about the HPV vaccine, which protects against the infections that cause cervical cancer. It is recommended by the WHO and CDC, and there is no evidence that it affects fertility. Girls aged 9–14 (about Classes IV–IX) generally need 2 doses; girls aged 15–18 (about Classes X–XII) generally need 3. The vaccine is free at government health centres, dispensaries and hospitals. Please ask your nearest government health centre or family doctor about the right schedule. A short video by a medical expert answers common questions.",
    href: "https://youtube.com/shorts/VgP17MQKOEg?si=D6KDZt7CV5ll1flk",
    image: "/hpv-family.jpg",
    imageAlt: "A smiling girl sitting between her mother and father",
    imageShape: "photo",
  },
  {
    date: "2026-11-19",
    title: "Delhi launches the Ehsaas 2026 student mental health policy",
    note: "Delhi Government schools are to have a counsellor for every 500 students, plus a 24x7 helpline and district well-being centres for students.",
    href: "https://dailypioneer.com/delhi/delhi-schools-to-get-one-mental-health-counsellor-for-every-500-students",
  },
  {
    date: "2026-09-19",
    title: "Bal Bharati Public School, Pitampura hosts Cancer Awareness on Wheels",
    note: "The Rajiv Gandhi Cancer Institute and Research Centre brought its preventive oncology bus to the school, with the BBPS Pitampura Alumni Association. Screening for breast and cervical cancer, oral and ENT checks for tobacco-related cancers, and blood pressure and blood sugar checks, done privately inside the bus. Anyone with a positive screening is treated free of cost at RGCIRC, Rohini.",
    href: "https://alumni.balbharatipp.org",
    image: "/cancer-awareness-on-wheels.jpg",
    imageAlt: "Poster: Cancer Awareness on Wheels, 19 September 2026, 10 AM to 1 PM, BBPS Pitampura, with Rajiv Gandhi Cancer Institute and Research Centre",
    imageShape: "tall",
  },
  {
    date: "2026-10-17",
    title: "Bal Bharati Public School, Noida hosts Pragyan – The STEAM Confluence",
    note: "Students of Classes VI to VIII presented a morning of science, technology, engineering, arts and maths to their parents. The Guest of Honour was a scientist from the Technology Development Board, Department of Science and Technology.",
    href: "https://bbpsnoida.balbharati.org/",
  },
  {
    date: "2026-09-03",
    title: "“Eat Well Live Well” begins in 75 Delhi CM SHRI schools",
    note: "About 30,000 children learn healthy habits through practical lessons on food, hygiene and physical activity.",
    href: "https://www.devdiscourse.com/article/headlines/3972045-delhi-schools-launch-wellbeing-programme-to-teach-children-healthy-habits",
  },
  {
    date: "2026-09-01",
    title: "Delhi plans medical rooms in 100 government schools",
    note: "A pilot is announced for first aid, rest and basic health support, with a later plan to cover all 1,086 Delhi government schools.",
    href: "https://news.careers360.com/delhi-schools-to-have-medical-rooms-on-pilot-basis/amp",
  },
  {
    date: "2026-08-01",
    title: "Bal Bharati Public School, Pitampura holds a blood donation drive",
    note: "A Rotary mobile blood donation van came to the school. Student volunteers welcomed the donors and helped run the day, and the school received a certificate of appreciation.",
    image: "/blood-drive-van.jpg",
    imageAlt: "Student volunteers with red sashes beside the Rotary mobile blood donation van",
  },
  {
    date: "2026-05-21",
    title: "Bal Bharati Public Schools launch Yog Sankalp across all 26 schools",
    note: "The Child Education Society began a month-long yoga and wellness programme in every Bal Bharati Public School, with short videos on physical, mental and emotional well-being for students and parents. It ends on 21 June, International Day of Yoga.",
    href: "https://educationworld.in/child-education-society-launches-yog-sankalp-across-bal-bharati-schools/",
  },
  {
    date: "2026-05-02",
    title: "Bal Bharati Public School, Noida holds its 21st Investiture Ceremony",
    note: "The new Student Council for 2026–27 took charge. The Chief Guest was a senior urology consultant from Sir Ganga Ram Hospital.",
    href: "https://bbpsnoida.balbharati.org/",
  },
  {
    date: "2026-02-28",
    title: "National HPV vaccination campaign for girls begins",
    note: "The Government of India started a nationwide cervical cancer vaccination drive for adolescent girls, mainly through schools, with the vaccine free at government facilities.",
    href: "https://www.gavi.org/vaccineswork/india-home-25-worlds-cervical-cancer-victims-launches-nationwide-hpv-vaccination",
  },
  {
    date: "2025-11-18",
    title: "Bal Bharati Public School, GRH Marg holds a workshop on antimicrobial resistance",
    note: "The school's Health and Wellness Club explained why antibiotics stop working when they are misused, and why a doctor's advice matters.",
    href: "https://bbpsgr.balbharati.org/workshops/",
  },
];

export const webinars: SchoolUpdate[] = [
  {
    date: "",
    title: "Gut Health: Key to a Healthy Life",
    note: "A talk for students in the school library on gut health and why it matters for a healthy life. Each student was given a probiotic drink afterwards.",
    image: "/gut-health-talk.jpg",
    imageAlt: "Students in the library watching a talk titled Gut Health: Key to a Healthy Life",
  },
  {
    date: "",
    title: "Menstrual Health and Hygiene Management",
    note: "A session for girls in the school library, a CSR initiative of Unicharm India. Each student received a sanitary pad kit, a booklet and a poster on the use and disposal of sanitary napkins.",
    image: "/menstrual-health-posters.jpg",
    imageAlt: "Students hold posters on the use and disposal of sanitary napkins beside the Menstrual Health and Hygiene Management slide",
    imageShape: "photo",
  },
  {
    date: "2026-09-19",
    title: "Cancer Awareness on Wheels — screening at school",
    note: "Saturday, 10 AM to 1 PM at BBPS Pitampura. Rajiv Gandhi Cancer Institute and Research Centre with the BBPS Pitampura Alumni Association: mammography, Pap smear, oral and ENT checks, blood pressure and blood sugar.",
    href: "https://alumni.balbharatipp.org",
    image: "/cancer-awareness-on-wheels.jpg",
    imageAlt: "Poster: Cancer Awareness on Wheels at BBPS Pitampura",
    imageShape: "tall",
  },
  {
    date: "2026-09-29",
    title: "Mental Health: Stronger Minds, Brighter Futures",
    note: "Class 9E assembly, 7:30 AM at the Skating Rink. All sections of Classes 9 and 10.",
  },
  {
    date: "2026-09-20",
    title: "CBSE Talkathon — Nasha Mukt Yuva for Viksit Bharat",
    note: "Sunday, 6:00 PM IST. Substance-abuse prevention. Counselling Department, BBPS Pitampura.",
  },
];

/** Photos shown under Webinars. Only real school photos; add new ones here as events happen. */
export const webinarGallery: GalleryImage[] = [
  { src: "/menstrual-health-kits.jpg", alt: "Students in the library hold up their sanitary pad kits and booklets after the menstrual health session" },
  { src: "/menstrual-health-group.jpg", alt: "The speaker talks to students in the library at the menstrual health session" },
  { src: "/checkup-weight.jpg", alt: "A student stands on the weighing scale at the school health check-up" },
  { src: "/medical-room-students.jpg", alt: "Senior students with a teacher in the school medical room" },
  { src: "/checkup-ears.jpg", alt: "The school doctor looks into a student's ear at the health check-up" },
  { src: "/checkup-bp.jpg", alt: "A student's blood pressure being taken during the school health check-up" },
  { src: "/checkup-eyes.jpg", alt: "A student covers one eye for the eye test at the health check-up" },
  { src: "/staff-blood-test-2.jpg", alt: "A staff member gives a blood sample in the school medical room" },
  { src: "/blood-drive-van.jpg", alt: "Student volunteers beside the Rotary mobile blood donation van, 1 August 2026" },
  { src: "/blood-drive-certificate.jpg", alt: "The school receives a certificate of appreciation at the blood donation drive" },
  { src: "/gut-health-snack.jpg", alt: "Students collect a probiotic drink after the Gut Health talk" },
  { src: "/blood-drive-donor.jpg", alt: "A donor giving blood inside the mobile blood donation van" },
];
