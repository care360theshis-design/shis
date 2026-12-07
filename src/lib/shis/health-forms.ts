/**
 * Printable health forms for the Health corner. Anyone can download them without signing in,
 * fill them in by hand, sign, and send them back to the medical room.
 * The PDF is built in the browser, so nothing is sent to a server.
 */

export type FormSection = {
  heading: string;
  fields?: string[];
  checks?: string[];
  choice?: string[];
  lines?: number;
  note?: string;
  /** Already filled in: label and value, printed in bold. */
  filled?: [string, string][];
};

export type HealthForm = {
  id: string;
  title: string;
  summary: { en: string; hi: string };
  intro: string;
  sections: FormSection[];
  declaration: string;
  signatures: string[];
};

const STUDENT: FormSection = {
  heading: "Student",
  fields: ["Student's full name", "Class and section", "Admission number", "Date of birth"],
};

export const HEALTH_FORMS: Record<string, HealthForm> = {
  "blood-bank": {
    id: "blood-bank",
    title: "Blood donor registration and consent",
    summary: { en: "Join the school's list of willing blood donors (staff and parents).", hi: "स्कूल की रक्तदाता सूची में नाम जोड़ें (स्टाफ़ और अभिभावक)।" },
    intro: "For staff and parents who would like to be called if a student or colleague needs blood in an emergency. Students do not donate.",
    sections: [
      {
        heading: "Donor",
        fields: ["Full name", "Staff member, or parent of (name, class)", "Age", "Weight (kg)", "Blood group, if known", "Phone number", "Best time to call"],
      },
      {
        heading: "Please tick any that apply to you",
        checks: [
          "I have had a fever, cold or infection in the last 2 weeks",
          "I have given blood in the last 3 months",
          "I am pregnant or breastfeeding",
          "I have had a tattoo or piercing in the last 12 months",
          "I take medicine every day (write it below)",
        ],
        lines: 1,
      },
    ],
    declaration:
      "I agree to be on the school's list of willing blood donors. I understand the medical room may call me in an emergency, that I can say no at any time, and that a licensed blood centre will check me again before any donation. I can ask to be taken off the list at any time.",
    signatures: ["Signature", "Date"],
  },
  nutrition: {
    id: "nutrition",
    title: "Food allergy and diet information",
    summary: { en: "Tell the school about your child's food allergies and diet.", hi: "बच्चे की खाने की एलर्जी और आहार के बारे में बताएँ।" },
    intro: "Helps the class teacher, canteen and medical room keep your child safe at lunch, on trips and at events.",
    sections: [
      STUDENT,
      {
        heading: "Food allergies (tick all that apply)",
        checks: ["Peanuts or tree nuts", "Milk", "Egg", "Wheat or gluten", "Soy", "Fish or shellfish", "Other (write below)"],
        lines: 1,
      },
      { heading: "What happens if your child eats it?", lines: 2 },
      { heading: "How serious is it?", choice: ["Mild (rash, itching)", "Serious (breathing trouble; needs an adrenaline pen)"] },
      { heading: "Diet", choice: ["Vegetarian", "Jain", "Vegan", "No restriction"], fields: ["Medicine kept for the allergy, if any"] },
    ],
    declaration:
      "The information above is correct. I will tell the medical room if anything changes. I agree that the school may share it with my child's class teacher and canteen staff to keep my child safe.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  },
  deworming: {
    id: "deworming",
    title: "Deworming consent (albendazole)",
    summary: { en: "Consent for the deworming tablet on National Deworming Day.", hi: "राष्ट्रीय कृमि मुक्ति दिवस पर गोली के लिए सहमति।" },
    intro:
      "On National Deworming Day each child is offered one chewable albendazole tablet, chewed in school under a teacher's eye. Mild stomach pain or nausea can happen and usually passes quickly.",
    sections: [
      STUDENT,
      {
        heading: "Please tick any that apply",
        checks: [
          "My child is unwell or has a fever this week",
          "My child has had a deworming tablet in the last 6 months",
          "My child has had a reaction to albendazole or another medicine",
        ],
      },
      { heading: "Your decision", choice: ["I agree to my child taking the tablet", "I do not agree"] },
    ],
    declaration:
      "I have read the information above. I understand that a child who is unwell on the day will be offered the tablet on the mop-up day instead.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  },
  mind: {
    id: "mind",
    title: "School counsellor session consent",
    summary: { en: "Consent for your child to meet the school counsellor.", hi: "बच्चे के स्कूल काउंसलर से मिलने की सहमति।" },
    intro: "The school counsellor is trained to listen and help with worries, stress, friendships, exams and feelings.",
    sections: [
      STUDENT,
      { heading: "Anything you would like the counsellor to know (optional)", lines: 3 },
      {
        heading: "Your decision",
        choice: ["Yes, for one session", "Yes, for regular sessions this term", "I do not agree"],
      },
      { heading: "How would you like to hear from the counsellor?", choice: ["Phone call", "Meeting in school", "Note in the school diary"] },
    ],
    declaration:
      "I understand that what my child says in sessions stays private, unless the counsellor believes my child or someone else may be harmed. Then I and the principal will be told. I can withdraw my consent at any time.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  },
  camps: {
    id: "camps",
    title: "Health camp consent",
    summary: { en: "Consent for eye, dental, vaccination or general check-up camps.", hi: "आँख, दाँत, टीकाकरण या सामान्य जाँच शिविर की सहमति।" },
    intro: "Health camps are run in school by qualified doctors, dentists and nurses. Results are shared with you.",
    sections: [
      STUDENT,
      {
        heading: "Camp (tick one)",
        checks: ["Eye check-up", "Dental check-up", "Vaccination (name the vaccine below)", "General health check", "Other (write below)"],
        fields: ["Vaccine or camp name", "Date of the camp"],
      },
      {
        heading: "Health notes",
        fields: ["Allergies", "Medicines taken every day", "Any reaction to a vaccine before"],
      },
      { heading: "Your decision", choice: ["I agree", "I do not agree"] },
    ],
    declaration:
      "I agree to my child being checked at the camp named above. I understand that no medicine or vaccine will be given unless it is named on this form, and that the results will be shared with me.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  },
  "before-the-doctor": {
    id: "before-the-doctor",
    title: "Medicine in school authorisation",
    summary: { en: "Ask the medical room to give your child a medicine during school.", hi: "स्कूल में बच्चे को दवा देने के लिए मेडिकल रूम को अनुमति दें।" },
    intro: "Use this form when your child needs a medicine during school hours. One form for each medicine.",
    sections: [
      STUDENT,
      {
        heading: "Medicine",
        fields: ["Name of the medicine", "Strength (for example 250 mg / 5 ml)", "Dose to give", "Time(s) to give", "From date", "To date", "Reason", "Prescribed by (doctor's name)"],
      },
      { heading: "Storage", choice: ["Room temperature", "Fridge"] },
      {
        heading: "Please tick",
        checks: ["The medicine is in its original labelled pack with my child's name on it", "A copy of the prescription is attached"],
      },
    ],
    declaration:
      "I ask the school medical room to give the medicine above exactly as written. I will tell the medical room straight away if the dose changes or the medicine stops.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  },
  council: {
    id: "council",
    title: "Student health council volunteer form",
    summary: { en: "Sign up to help on the student health council.", hi: "छात्र स्वास्थ्य परिषद में मदद के लिए नाम दें।" },
    intro: "Student health council members help classmates stay healthy. They never give medicine or first aid without a teacher or nurse.",
    sections: [
      { ...STUDENT, fields: [...(STUDENT.fields ?? []), "House"] },
      {
        heading: "I would like to help with (tick any)",
        checks: [
          "Health monitor for my class",
          "First-aid helper (after training)",
          "Clean water and hand-washing drive",
          "Healthy tiffin awareness",
          "Peer support buddy",
        ],
      },
      { heading: "Why I would like to join", lines: 3 },
    ],
    declaration:
      "I (parent or guardian) agree to my child taking part in the student health council. Duties are during school hours and do not include giving medicine or first aid without a teacher or nurse.",
    signatures: ["Student signature", "Parent or guardian signature", "Class teacher", "Date"],
  },
};

/** "08:40" -> "8:40 am". */
export function slotLabel(slot: string) {
  const [h, m] = slot.split(":").map(Number);
  return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
}

/** The slip printed after booking a counsellor: the appointment, and the parent's consent. */
export function counselSlipForm(slip: { ref: string; studentName: string; classNumber: string; section: string; counsellor: string; date: string; slot: string }): HealthForm {
  const when = new Date(`${slip.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return {
    id: `counsel-${slip.ref}`,
    title: "Counsellor appointment slip and consent",
    summary: { en: "", hi: "" },
    intro:
      "This appointment was booked online through SHIS. Please sign the consent below. The student brings this slip to the counsellor's room at the time shown.",
    sections: [
      {
        heading: "Appointment",
        filled: [
          ["Student's name", slip.studentName],
          ["Class", slip.classNumber],
          ["Section", slip.section],
          ["Counsellor", slip.counsellor],
          ["Date", when],
          ["Time", slotLabel(slip.slot)],
          ["Booking reference", slip.ref],
        ],
      },
      { heading: "Anything you would like the counsellor to know (optional)", lines: 2 },
      { heading: "Your decision", choice: ["I agree to this appointment", "I do not agree"] },
    ],
    declaration:
      "I agree to my child meeting the school counsellor named above. I understand that what my child says stays private, unless the counsellor believes my child or someone else may be harmed. Then I and the principal will be told. I can withdraw my consent at any time.",
    signatures: ["Parent or guardian signature", "Name", "Phone", "Date"],
  };
}

// ---------- A small A4 PDF writer (built-in Helvetica, so English text only) ----------

const W = 595;
const H = 842;
const LEFT = 48;
const RIGHT = W - 48;

function esc(value: string) {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrap(value: string, size: number, width: number) {
  const max = Math.max(10, Math.floor(width / (size * 0.5)));
  const out: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/)) {
    if ((line + " " + word).trim().length > max) {
      if (line) out.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) out.push(line);
  return out;
}

export function buildFormPdf(form: HealthForm) {
  const pages: string[] = [];
  let ops: string[] = [];
  let y = 0;

  const text = (value: string, x: number, yy: number, size: number, bold = false) =>
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${esc(value)}) Tj ET`);
  const ink = (r: number, g: number, b: number) => ops.push(`${r} ${g} ${b} rg ${r} ${g} ${b} RG`);
  const rule = (x1: number, yy: number, x2: number) => ops.push(`0.6 w ${x1.toFixed(1)} ${yy.toFixed(1)} m ${x2.toFixed(1)} ${yy.toFixed(1)} l S`);
  const box = (x: number, yy: number) => ops.push(`0.8 w ${x} ${yy} 9 9 re S`);
  const circle = (x: number, yy: number) => {
    const r = 4.5;
    const k = 0.5523 * r;
    const cx = x + r;
    const cy = yy + r;
    ops.push(
      `0.8 w ${cx + r} ${cy} m ${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} c ${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} c ${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} c ${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} c S`,
    );
  };

  function page() {
    if (ops.length) pages.push(ops.join("\n"));
    ops = [];
    ink(0.118, 0.302, 0.227);
    ops.push(`0 ${H - 64} ${W} 64 re f`);
    ink(1, 1, 1);
    text("BAL BHARATI PUBLIC SCHOOL  |  SCHOOL MEDICAL ROOM", LEFT, H - 26, 9, true);
    text(form.title, LEFT, H - 48, 17, true);
    ink(0.35, 0.4, 0.38);
    text("Return the signed form to the school medical room. Keep a copy for yourself.", LEFT, 26, 8);
    text(`SHIS form: ${form.id}`, RIGHT - 118, 26, 8);
    y = H - 92;
  }

  function need(height: number) {
    if (y - height < 60) page();
  }

  page();
  ink(0.14, 0.2, 0.18);
  for (const line of wrap(form.intro, 10, RIGHT - LEFT)) {
    text(line, LEFT, y, 10);
    y -= 14;
  }
  y -= 8;

  for (const section of form.sections) {
    need(40);
    ink(0.118, 0.302, 0.227);
    text(section.heading.toUpperCase(), LEFT, y, 9.5, true);
    y -= 6;
    rule(LEFT, y, RIGHT);
    y -= 17;
    ink(0.14, 0.2, 0.18);
    for (const label of section.checks ?? []) {
      need(16);
      box(LEFT, y - 1);
      text(label, LEFT + 16, y, 10);
      y -= 16;
    }
    if (section.choice?.length) {
      need(18);
      let x = LEFT;
      for (const option of section.choice) {
        const width = option.length * 5.2 + 30;
        if (x + width > RIGHT) {
          x = LEFT;
          y -= 18;
          need(18);
        }
        circle(x, y - 1);
        text(option, x + 15, y, 10);
        x += width;
      }
      y -= 20;
    }
    for (const [label, value] of section.filled ?? []) {
      need(20);
      text(`${label}:`, LEFT, y, 10);
      text(value, LEFT + 150, y, 11, true);
      rule(LEFT + 150, y - 3, RIGHT);
      y -= 21;
    }
    for (const label of section.fields ?? []) {
      need(20);
      text(`${label}:`, LEFT, y, 10);
      rule(LEFT + label.length * 4.9 + 10, y - 2, RIGHT);
      y -= 20;
    }
    for (let at = 0; at < (section.lines ?? 0); at += 1) {
      need(20);
      rule(LEFT, y - 2, RIGHT);
      y -= 20;
    }
    y -= 4;
  }

  const declLines = wrap(form.declaration, 10, RIGHT - LEFT);
  need(40 + declLines.length * 14 + Math.ceil(form.signatures.length / 2) * 40);
  ink(0.118, 0.302, 0.227);
  text("DECLARATION", LEFT, y, 9.5, true);
  y -= 6;
  rule(LEFT, y, RIGHT);
  y -= 16;
  ink(0.14, 0.2, 0.18);
  for (const line of declLines) {
    text(line, LEFT, y, 10);
    y -= 14;
  }
  y -= 24;

  const half = (RIGHT - LEFT - 24) / 2;
  form.signatures.forEach((label, at) => {
    const x = at % 2 === 0 ? LEFT : LEFT + half + 24;
    rule(x, y, x + half);
    text(label, x, y - 12, 8.5);
    if (at % 2 === 1 || at === form.signatures.length - 1) y -= 40;
  });

  pages.push(ops.join("\n"));

  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const catalog = add("");
  const tree = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  for (const stream of pages) {
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}
