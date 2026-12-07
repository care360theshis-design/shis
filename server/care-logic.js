// Vaccination due dates and growth checks. Pure functions, no database.
// Neither is a diagnosis: both point a person to the school doctor or the family doctor.

/** WHO 2007 Growth Reference, BMI-for-age 5-19 years: [month, L, M, S].
 *  Source: WHO expanded tables bmi-boys-z-who-2007-exp.xlsx / bmi-girls-z-who-2007-exp.xlsx (every 6 months, plus 61). */
export const WHO_BMI_LMS = {"boys":[[61,-0.7387,15.2641,0.0839],[66,-0.8554,15.2645,0.08516],[72,-0.9921,15.3062,0.08682],[78,-1.123,15.3825,0.08865],[84,-1.246,15.4832,0.09068],[90,-1.3596,15.6023,0.09289],[96,-1.4629,15.7368,0.09526],[102,-1.5542,15.8855,0.09778],[108,-1.6318,16.049,0.10038],[114,-1.6944,16.2333,0.10303],[120,-1.7407,16.4433,0.10566],[126,-1.771,16.6786,0.10823],[132,-1.7862,16.9392,0.1107],[138,-1.7873,17.2236,0.11304],[144,-1.7751,17.5334,0.11522],[150,-1.7511,17.8704,0.1172],[156,-1.7168,18.233,0.11898],[162,-1.6732,18.6148,0.12055],[168,-1.6211,19.005,0.12191],[174,-1.5615,19.3937,0.1231],[180,-1.4961,19.7744,0.12412],[186,-1.4263,20.1427,0.12501],[192,-1.3529,20.4951,0.12579],[198,-1.2762,20.8287,0.1265],[204,-1.1962,21.1423,0.12715],[210,-1.1129,21.4354,0.12777],[216,-1.026,21.7077,0.12836],[222,-0.9356,21.9585,0.12893],[228,-0.8419,22.1883,0.12948]],"girls":[[61,-0.8886,15.2441,0.09692],[66,-0.978,15.2464,0.0992],[72,-1.0794,15.2697,0.10195],[78,-1.1728,15.32,0.10471],[84,-1.2565,15.4036,0.10746],[90,-1.3287,15.524,0.1102],[96,-1.388,15.681,0.11291],[102,-1.4336,15.8738,0.11557],[108,-1.465,16.0964,0.11816],[114,-1.4823,16.3425,0.12067],[120,-1.4864,16.6133,0.12307],[126,-1.4787,16.9136,0.12534],[132,-1.4606,17.2459,0.12748],[138,-1.4339,17.6088,0.12946],[144,-1.4006,17.9966,0.13129],[150,-1.3621,18.3986,0.13295],[156,-1.3195,18.8012,0.13445],[162,-1.2739,19.1931,0.1358],[168,-1.2266,19.5647,0.137],[174,-1.1788,19.907,0.13808],[180,-1.1311,20.2125,0.13904],[186,-1.0838,20.4769,0.13991],[192,-1.0368,20.7008,0.1407],[198,-0.9898,20.8863,0.14142],[204,-0.9423,21.0367,0.14208],[210,-0.8944,21.1586,0.14271],[216,-0.8462,21.2603,0.1433],[222,-0.798,21.348,0.14386],[228,-0.7496,21.4269,0.14441]]};

function monthsBetween(from, to) {
  const a = new Date(from);
  const b = new Date(to);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  return months;
}

function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

const iso = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/**
 * School-age doses from India's Universal Immunization Programme (UIP) and the IAP schedule.
 * atMonths: age the dose falls due. after: [vaccine, dose, gapMonths] that must come first.
 * catchUp: an early-childhood dose. If it is not recorded we say "check the vaccination card", never "overdue".
 */
export const VACCINE_PLAN = [
  { vaccine: "MR / MMR", dose: 1, atMonths: 9, catchUp: true, label: "Measles-rubella (MR/MMR), first dose" },
  { vaccine: "MR / MMR", dose: 2, atMonths: 16, after: ["MR / MMR", 1, 1], catchUp: true, label: "Measles-rubella (MR/MMR), second dose" },
  { vaccine: "Hepatitis B", dose: 3, atMonths: 4, catchUp: true, label: "Hepatitis B, third dose" },
  { vaccine: "Typhoid conjugate", dose: 1, atMonths: 9, catchUp: true, label: "Typhoid conjugate vaccine" },
  { vaccine: "Varicella", dose: 2, atMonths: 18, catchUp: true, label: "Chickenpox (varicella), second dose" },
  { vaccine: "DPT", dose: 5, atMonths: 60, label: "DPT booster 2 (5 to 6 years)" },
  { vaccine: "HPV", dose: 1, atMonths: 108, label: "HPV, first dose (9 to 14 years)" },
  { vaccine: "HPV", dose: 2, atMonths: 114, after: ["HPV", 1, 6], label: "HPV, second dose (6 months after the first)" },
  { vaccine: "Td / Tdap", dose: 1, atMonths: 120, label: "Td or Tdap at 10 years" },
  { vaccine: "Td / Tdap", dose: 2, atMonths: 192, after: ["Td / Tdap", 1, 12], label: "Td at 16 years" },
];

export const VACCINE_NAMES = [...new Set(VACCINE_PLAN.map((item) => item.vaccine))];

/**
 * given: [{ vaccine, dose, given_on }]. Returns one row per planned dose with a status:
 * given, due, overdue, upcoming, or check_card (an early dose that is simply not recorded here).
 */
export function vaccineSchedule(dateOfBirth, given, today = new Date()) {
  const ageMonths = dateOfBirth ? monthsBetween(dateOfBirth, today) : null;
  const done = new Map(given.map((row) => [`${row.vaccine}#${row.dose}`, row]));
  const rows = VACCINE_PLAN.map((item) => {
    const record = done.get(`${item.vaccine}#${item.dose}`);
    let dueOn = dateOfBirth ? addMonths(dateOfBirth, item.atMonths) : null;
    if (item.after) {
      const before = done.get(`${item.after[0]}#${item.after[1]}`);
      if (before?.given_on) {
        const gap = addMonths(before.given_on, item.after[2]);
        if (!dueOn || gap > dueOn) dueOn = gap;
      }
    }
    let status = "upcoming";
    if (record) status = "given";
    else if (ageMonths == null || !dueOn) status = "unknown";
    else if (item.catchUp) status = ageMonths >= item.atMonths ? "check_card" : "upcoming";
    else if (dueOn <= today) {
      // Long past and simply not recorded here: ask for the card rather than alarm the family.
      const late = monthsBetween(dueOn, today);
      status = late >= 24 ? "check_card" : late >= 12 ? "overdue" : "due";
    }
    return {
      vaccine: item.vaccine,
      dose: item.dose,
      label: item.label,
      dueOn: dueOn ? iso(dueOn) : null,
      givenOn: record?.given_on ? iso(new Date(record.given_on)) : null,
      status,
    };
  });
  const next = rows
    .filter((row) => row.status === "due" || row.status === "overdue" || row.status === "upcoming")
    .sort((a, b) => String(a.dueOn).localeCompare(String(b.dueOn)))[0] || null;
  return {
    ageMonths,
    rows,
    next,
    note: "Based on India's Universal Immunization Programme and the IAP schedule. Confirm every dose with the child's doctor and vaccination card.",
  };
}

function lmsAt(sex, months) {
  const table = WHO_BMI_LMS[sex === "girl" ? "girls" : "boys"];
  if (months < table[0][0] || months > table[table.length - 1][0]) return null;
  for (let i = 0; i < table.length - 1; i += 1) {
    const [m0, l0, mu0, s0] = table[i];
    const [m1, l1, mu1, s1] = table[i + 1];
    if (months >= m0 && months <= m1) {
      const t = m1 === m0 ? 0 : (months - m0) / (m1 - m0);
      return { L: l0 + (l1 - l0) * t, M: mu0 + (mu1 - mu0) * t, S: s0 + (s1 - s0) * t };
    }
  }
  return null;
}

/** BMI value at a z-score (for drawing the WHO lines). */
export function bmiAtZ(sex, months, z) {
  const lms = lmsAt(sex, months);
  if (!lms) return null;
  return lms.M * (1 + lms.L * lms.S * z) ** (1 / lms.L);
}

/** WHO BMI-for-age z-score and band. sex: "boy" | "girl". */
export function bmiForAge(sex, dateOfBirth, measuredOn, heightCm, weightKg) {
  const height = Number(heightCm);
  const weight = Number(weightKg);
  if (!height || !weight || !dateOfBirth) return null;
  const months = monthsBetween(dateOfBirth, measuredOn);
  if (months == null) return null;
  const bmi = weight / (height / 100) ** 2;
  const lms = lmsAt(sex, months);
  if (!lms) return { bmi: Number(bmi.toFixed(1)), months, z: null, band: "outside", label: "Outside the WHO 5-19 year reference" };
  const z = ((bmi / lms.M) ** lms.L - 1) / (lms.L * lms.S);
  const band = z < -3 ? "severe_thin" : z < -2 ? "thin" : z > 2 ? "obese" : z > 1 ? "overweight" : "normal";
  const label = {
    severe_thin: "Well below the usual range for age (below -3 SD). Please see a doctor.",
    thin: "Below the usual range for age (below -2 SD). Worth a check with a doctor.",
    normal: "Within the usual range for age.",
    overweight: "Above the usual range for age (above +1 SD). Worth a check with a doctor.",
    obese: "Well above the usual range for age (above +2 SD). Please see a doctor.",
  }[band];
  return { bmi: Number(bmi.toFixed(1)), months, z: Number(z.toFixed(2)), band, label };
}

export function sexOf(gender) {
  const g = String(gender || "").toLowerCase();
  if (g.startsWith("f") || g.startsWith("g")) return "girl";
  if (g.startsWith("m") || g.startsWith("b")) return "boy";
  return "";
}

/** India's National Deworming Day rounds: 10 February and 10 August. */
export function dewormingStatus(doses, today = new Date()) {
  const year = today.getFullYear();
  const rounds = [new Date(year - 1, 7, 10), new Date(year, 1, 10), new Date(year, 7, 10), new Date(year + 1, 1, 10)];
  const lastRound = [...rounds].reverse().find((day) => day <= today);
  const nextRound = rounds.find((day) => day > today);
  const sorted = [...doses].map((row) => new Date(row.given_on)).sort((a, b) => b - a);
  const last = sorted[0] || null;
  // A dose from a month before the round onwards counts for that round.
  const covered = Boolean(last && lastRound && last >= new Date(lastRound.getFullYear(), lastRound.getMonth() - 1, lastRound.getDate()));
  return {
    last: last ? iso(last) : null,
    lastRound: lastRound ? iso(lastRound) : null,
    nextRound: nextRound ? iso(nextRound) : null,
    coveredThisRound: covered,
    doses: sorted.map((day) => iso(day)),
    note: "National Deworming Day: albendazole 400 mg, on 10 February and 10 August. A child who missed it can take it on the mop-up day.",
  };
}

export const CHECKUP_KINDS = ["Annual health check-up", "Eye check-up", "Dental check-up", "Hearing check-up", "Doctor's report", "Lab report", "Other report"];
