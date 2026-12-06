export type SchoolUpdate = {
  date: string;
  title: string;
  note?: string;
  href?: string;
  image?: string;
  imageAlt?: string;
};

export type GalleryImage = { src: string; alt: string };

/** Newest first. Date is YYYY-MM-DD. Leave href off when there is no page or recording. */
export const whatsNew: SchoolUpdate[] = [];

export const webinars: SchoolUpdate[] = [
  {
    date: "2026-09-29",
    title: "Mental Health: Stronger Minds, Brighter Futures",
    note: "Class 9E assembly, 7:30 AM at the Skating Rink. All sections of Classes 9 and 10.",
    image: "/login-class.jpg",
    imageAlt: "Students in a classroom",
  },
  {
    date: "2026-09-20",
    title: "CBSE Talkathon — Nasha Mukt Yuva for Viksit Bharat",
    note: "Sunday, 6:00 PM IST. Substance-abuse prevention. Counselling Department, BBPS Pitampura.",
    image: "/login-clinic.jpg",
    imageAlt: "School medical room",
  },
];

/** Photos shown under Webinars. The placeholders are swapped for real photos later. */
export const webinarGallery: GalleryImage[] = [
  { src: "/hero-campus.jpg", alt: "School campus" },
  { src: "/login-room.jpg", alt: "Medical room" },
  { src: "/webinars/placeholder-1.svg", alt: "Photo coming soon" },
  { src: "/webinars/placeholder-2.svg", alt: "Photo coming soon" },
  { src: "/webinars/placeholder-3.svg", alt: "Photo coming soon" },
];
