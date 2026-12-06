export type SchoolUpdate = {
  date: string;
  title: string;
  note?: string;
  href?: string;
};

/** Newest first. Date is YYYY-MM-DD. Leave href off when there is no page or recording. */
export const whatsNew: SchoolUpdate[] = [];

export const webinars: SchoolUpdate[] = [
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
