import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { callApi } from "../../../server/invoke.js";
import { makeDemoToken, staffTokenIsDemo, staffTokenValid } from "../../../server/staff-token.js";

export const STAFF_TOKEN_KEY = "shis-staff-token";

// Every staff call carries the sign-in token and the server checks it.
const staffAuth = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const token = typeof sessionStorage === "undefined" ? "" : sessionStorage.getItem(STAFF_TOKEN_KEY) || "";
    return next({ headers: { authorization: `Bearer ${token}` } });
  })
  .server(async ({ next }) => {
    const token = String(getRequestHeader("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!staffTokenValid(token)) {
      throw new Error("Sign in to the medical room first.");
    }
    return next({ context: { demo: staffTokenIsDemo(token) } });
  });

// Calls that change records. The demo may look but never save.
const staffWrite = createMiddleware({ type: "function" })
  .middleware([staffAuth])
  .server(async ({ next, context }) => {
    if ((context as { demo?: boolean }).demo) {
      throw new Error("This is the demo. Nothing is saved. Sign in as medical staff to record visits.");
    }
    return next();
  });

/** Demo view: the same records, with names, phones and photos hidden. */
function sampleNames(students: { student_school_id: string }[]) {
  const names = new Map<string, string>();
  students.forEach((student, index) => names.set(student.student_school_id, `Sample student ${index + 1}`));
  return (id: string) => names.get(id) || "Sample student";
}

function clientIp() {
  const forwarded = String(getRequestHeader("x-forwarded-for") || "").split(",")[0].trim();
  return forwarded || String(getRequestHeader("x-real-ip") || "") || "unknown";
}

async function readJson(path: string, init?: RequestInit) {
  return (await callApi(path, init)) as { [key: string]: any };
}

export type DeskStudent = {
  id: string;
  student_school_id: string;
  name: string;
  class: string;
  section: string;
  phone?: string;
};

export type DeskClass = {
  classKey: string;
  label: string;
  band: "low" | "medium" | "high";
  classSize: number;
  distinct3d: number;
  reason: string;
};

export type DeskVisit = {
  id: string;
  student_school_id: string;
  class_key: string;
  symptoms: string[];
  injuries: string[];
  temperature: string | null;
  action: string;
  notes: string;
  visited_at: string;
};

export type DeskReport = {
  id: string;
  student_school_id: string;
  name?: string;
  class_key: string;
  feeling: string;
};

export const openStaff = createServerFn({ method: "POST" })
  .validator((input: { name: string; password: string; answer?: string; token?: string }) => input)
  .handler(async ({ data }) =>
    readJson("/staff/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-client-ip": clientIp() },
      body: JSON.stringify(data),
    }),
  );

export const loadTopClass = createServerFn({ method: "GET" }).handler(async () => {
  const body = (await readJson("/risk/top")) as {
    top?: { classKey: string; students: number; review: boolean } | null;
  };
  return body.top ?? null;
});

export const loadDesk = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async ({ context }) => {
  const [studentsBody, riskBody, visitsBody, reportsBody, absenceBody, impactBody, awayBody] = await Promise.all([
    readJson("/students?status=active"),
    readJson("/risk/classrooms"),
    readJson("/visits"),
    readJson("/wellbeing"),
    readJson("/attendance"),
    readJson("/impact"),
    readJson("/away"),
  ]);
  let students = (studentsBody.students as DeskStudent[]) ?? [];
  let visits = (visitsBody.visits as DeskVisit[]) ?? [];
  let reports = (reportsBody.reports as DeskReport[]) ?? [];
  let away = (awayBody.rows as { student_school_id: string; name: string; class_key: string; note: string }[]) ?? [];
  if ((context as { demo?: boolean }).demo) {
    const nameOf = sampleNames(students);
    students = students.map((student) => ({ ...student, name: nameOf(student.student_school_id), phone: "" }));
    visits = visits.map((visit) => { const row = visit as DeskVisit & { parent_reply?: string }; return { ...row, name: nameOf(row.student_school_id), parent_reply: row.parent_reply ? "(hidden in the demo)" : row.parent_reply }; });
    reports = reports.map((report) => ({ ...report, name: nameOf(report.student_school_id) }));
    away = away.map((row) => ({ ...row, name: nameOf(row.student_school_id) }));
  }
  return {
    demo: Boolean((context as { demo?: boolean }).demo),
    students,
    classrooms: (riskBody.classrooms as DeskClass[]) ?? [],
    visits,
    reports,
    absence: (absenceBody.rows as { class_key: string; absent_count: number }[]) ?? [],
    absenceNote: String(absenceBody.note ?? ""),
    away,
    impact: impactBody,
    disclaimer: String(riskBody.disclaimer ?? ""),
  };
});

export const addStudent = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator(
    (input: {
      admissionNumber: string;
      name: string;
      class: string;
      section: string;
      phone: string;
      dateOfBirth?: string;
      bloodGroup?: string;
      medicalHistory?: string;
      gender?: string;
      heightCm?: string;
      weightKg?: string;
      photo?: string;
    }) => input,
  )
  .handler(async ({ data }) =>
    readJson("/students", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const loadProfile = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { admissionNumber: string }) => input)
  .handler(async ({ data, context }) => {
    const body = await readJson(`/students/profile?admission=${encodeURIComponent(data.admissionNumber)}`);
    if (!(context as { demo?: boolean }).demo) return body;
    const child = (body.child ?? {}) as Record<string, unknown>;
    return { ...body, child: { ...child, name: "Sample student", phone: "", photo: "", dateOfBirth: "", parentPhone: "" } };
  });

// Opens the read-only demo desk. No password; nothing can be saved and names are hidden.
export const openDemo = createServerFn({ method: "POST" }).handler(async () => ({ ok: true, token: makeDemoToken() }));

export const updateStudent = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator(
    (input: {
      admissionNumber: string;
      name: string;
      class: string;
      section: string;
      phone: string;
      dateOfBirth: string;
      bloodGroup: string;
      medicalHistory: string;
      gender: string;
      heightCm: string;
      weightKg: string;
      allergy?: string;
    }) => input,
  )
  .handler(async ({ data }) =>
    readJson("/students/update", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const leaveStudent = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { admissionNumber: string }) => input)
  .handler(async ({ data }) =>
    readJson("/students/leave", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator(
    (input: {
      admissionNumber: string;
      dateOfBirth: string;
      bloodGroup: string;
      medicalHistory: string;
      gender: string;
      heightCm: string;
      weightKg: string;
      photo: string;
    }) => input,
  )
  .handler(async ({ data }) =>
    readJson("/students/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const addStudents = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { text: string }) => input)
  .handler(async ({ data }) =>
    readJson("/students/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const saveCare = createServerFn({ method: "POST" })
  .validator((input: { admissionNumber: string; code: string; allergy: string; permission?: string }) => input)
  .handler(async ({ data }) =>
    readJson("/students/care", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const loadClassCompare = createServerFn({ method: "POST" })
  .validator((input: { studentSchoolId: string; code: string }) => input)
  .handler(async ({ data }) => {
  const check = await readJson(
    `/notices?${new URLSearchParams({ student: data.studentSchoolId.trim().toUpperCase(), code: data.code.trim() }).toString()}`,
  );
  if (!(check as { child?: { name?: string } }).child?.name) throw new Error("Open your child's record first.");
  const riskBody = await readJson("/risk/classrooms");
  const rooms = ((riskBody.classrooms as DeskClass[]) ?? [])
    .filter((room) => String(room.classKey || "").replace(/\s/g, "").toUpperCase() !== "8B")
    .map((room) => ({
      classKey: room.classKey,
      classSize: Number(room.classSize) || 0,
      distinct3d: Number(room.distinct3d) || 0,
      band: room.band,
      label: room.label,
    }))
    .sort((left, right) => right.distinct3d - left.distinct3d || left.classKey.localeCompare(right.classKey));
  return { rooms };
});

export const loadPattern = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { studentSchoolId: string }) => input)
  .handler(async ({ data }) => readJson(`/pattern?student=${encodeURIComponent(data.studentSchoolId)}`));

export const saveVisit = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator(
    (input: {
      studentSchoolId: string;
      symptoms: string[];
      injuries: string[];
      temperature: string;
      notes: string;
      action: string;
      followUp?: boolean;
    }) => input,
  )
  .handler(async ({ data }) => {
    return readJson("/visits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, noticeKind: "visit" }),
    });
  });

export const reportUnwell = createServerFn({ method: "POST" })
  .validator((input: { studentSchoolId: string; feeling: string }) => input)
  .handler(async ({ data }) => {
    return readJson("/wellbeing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  });

export const verifyReport = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/wellbeing/${data.id}/verify`, { method: "POST" }));

export const setReportAside = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/wellbeing/${data.id}/aside`, { method: "POST" }));

export const saveAbsence = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { classKey: string; absentCount: number }) => input)
  .handler(async ({ data }) =>
    readJson("/attendance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const recordMeasure = createServerFn({ method: "POST" })
  .validator((input: { indicator: string; durationMs?: number; score?: number; note?: string }) => input)
  .handler(async ({ data }) =>
    readJson("/impact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export type ClassReportVisit = {
  admissionNumber: string;
  name: string;
  visitedAt: string;
  symptoms: string[];
  injuries: string[];
  temperature: string;
  notes: string;
};

export type ClassReport = {
  classKey: string;
  classSize: number;
  visits: number;
  text: string;
  rows: ClassReportVisit[];
};

export const loadClassReports = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async () => {
  const body = await readJson("/risk/reports");
  return {
    disclaimer: String(body.disclaimer ?? ""),
    weekly: (body.weekly as ClassReport[]) ?? [],
    monthly: (body.monthly as ClassReport[]) ?? [],
  };
});

export const approveVisit = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; note?: string; approvedBy?: string }) => input)
  .handler(async ({ data }) =>
    readJson(`/visits/${data.id}/approve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: data.note || "", approvedBy: data.approvedBy || "Medical room" }),
    }),
  );

export const setFollowUp = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; on: boolean; done?: boolean }) => input)
  .handler(async ({ data }) =>
    readJson(`/visits/${data.id}/follow`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on: data.on, done: Boolean(data.done) }),
    }),
  );

export const markAway = createServerFn({ method: "POST" })
  .validator((input: { studentSchoolId: string; code: string; note?: string; cancel?: boolean }) => input)
  .handler(async ({ data }) =>
    readJson("/away", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const dismissVisit = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; note?: string }) => input)
  .handler(async ({ data }) =>
    readJson(`/visits/${data.id}/dismiss`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: data.note || "" }),
    }),
  );

export const openNotices = createServerFn({ method: "POST" })
  .validator((input: { studentSchoolId: string; code: string; at?: number; answer?: string; token?: string }) => input)
  .handler(async ({ data }) => {
    const params = new URLSearchParams({
      student: data.studentSchoolId.trim().toUpperCase(),
      code: data.code.trim(),
    });
    if (data.answer) params.set("answer", data.answer);
    if (data.token) params.set("token", data.token);
    return readJson(`/notices?${params.toString()}`, { headers: { "x-client-ip": clientIp() } });
  });

export const sendParentNote = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { studentSchoolId: string; text: string; kind: "advisory" | "emergency" }) => input)
  .handler(async ({ data }) =>
    readJson("/visits/note", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

export const ackNotice = createServerFn({ method: "POST" })
  .validator((input: { id: string; code: string; ack: string; reply?: string }) => input)
  .handler(async ({ data }) =>
    readJson(`/notices/${data.id}/ack`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: data.code, ack: data.ack, reply: data.reply || "" }),
    }),
  );

export type NotifyRules = {
  rules: { scope: "student" | "class"; key: string }[];
  classes: string[];
  students: { id: string; name: string; classKey: string }[];
};

export const loadNotifyRules = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async () => (await readJson("/notify")) as unknown as NotifyRules);

export const setNotifyRule = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { scope: "student" | "class"; key: string; on: boolean }) => input)
  .handler(async ({ data }) =>
    readJson("/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

// ---------- Emergency, phone alerts, vaccinations, growth, emergency card ----------

const isDemo = (context: unknown) => Boolean((context as { demo?: boolean }).demo);
const post = (body: unknown) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export type Emergency = {
  id: string;
  name: string;
  student_school_id: string;
  class_key: string;
  phone: string;
  symptoms: string[];
  injuries: string[];
  parent_ack: string;
  parent_reply: string;
  emergency_at: string;
  approved_by: string;
  alertPhones: number;
};

/** Raises an emergency: the parent's portal sounds a siren and their phone gets an alert. No message needed. */
export const raiseEmergency = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { visitId?: string; studentSchoolId?: string; by?: string; note?: string }) => input)
  .handler(async ({ data }) => readJson("/care/emergency", post(data)) as Promise<{ id: string; name: string; studentSchoolId: string; phone: string; phones: number }>);

export const loadEmergencies = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async ({ context }) => {
    const body = await readJson("/care/emergencies");
    const rows = (body.emergencies as Emergency[]) ?? [];
    return isDemo(context) ? rows.map((row, index) => ({ ...row, name: `Sample student ${index + 1}`, phone: "", parent_reply: row.parent_reply ? "(hidden in the demo)" : "" })) : rows;
  });

export const closeEmergency = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/care/emergency/${encodeURIComponent(data.id)}/close`, post({})));

export const loadSchoolPhone = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .handler(async () => readJson("/care/school-phone") as Promise<{ phone: string }>);

export const setSchoolPhone = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { phone: string }) => input)
  .handler(async ({ data }) => readJson("/care/school-phone", post(data)) as Promise<{ phone: string }>);

export type VaccineRow = { vaccine: string; dose: number; label: string; dueOn: string | null; givenOn: string | null; status: string };
export type CareRecord = {
  schoolPhone: string;
  vaccines: { ageMonths: number | null; rows: VaccineRow[]; next: VaccineRow | null; note: string };
  growth: {
    sex: string;
    dateOfBirth: string | null;
    points: { measuredOn: string; heightCm: number | null; weightKg: number | null; check: { bmi: number; months: number; z: number | null; band: string; label: string } | null }[];
    note: string;
  };
  deworming?: Deworming;
  checkups?: Checkup[];
  given?: { id: string; vaccine: string; dose: number; given_on: string }[];
  vaccineNames?: string[];
};

export const loadCareRecord = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { studentSchoolId: string }) => input)
  .handler(async ({ data }) => readJson(`/care/record?student=${encodeURIComponent(data.studentSchoolId)}`) as Promise<CareRecord>);

export const saveVaccine = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { studentSchoolId: string; vaccine: string; dose: number; givenOn: string }) => input)
  .handler(async ({ data }) => readJson("/care/vaccine", post(data)));

export const removeVaccine = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/care/vaccine/${encodeURIComponent(data.id)}/remove`, post({})));

export const saveGrowth = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { studentSchoolId: string; heightCm: number; weightKg: number; measuredOn?: string }) => input)
  .handler(async ({ data }) => readJson("/care/growth", post(data)));

export type EmergencyCard = {
  name: string;
  admissionNumber: string;
  classKey: string;
  phone: string;
  bloodGroup: string;
  allergy: string;
  conditions: string;
  medicine: string;
  photo: string;
  abhaId: string;
};

export const loadEmergencyCard = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { studentSchoolId: string }) => input)
  .handler(async ({ data, context }) => {
    const body = (await readJson(`/care/card?student=${encodeURIComponent(data.studentSchoolId)}`)) as { card: EmergencyCard; schoolPhone: string };
    if (!isDemo(context)) return body;
    return { ...body, card: { ...body.card, name: "Sample student", phone: "", photo: "", abhaId: "" } };
  });

/** The medical room number parents see in an emergency. Public: it is the school's own number. */
export const loadPublicSchoolPhone = createServerFn({ method: "POST" }).handler(async () => readJson("/care/school-phone") as Promise<{ phone: string }>);

export type BmiCounts = { thin: number; normal: number; overweight: number; obese: number };
export type BmiSummary = { counts: BmiCounts | null; measured: number };

/** BMI groups for Classes 9 and 10. Public: counts only, no child can be picked out. */
export const loadBmiSummary = createServerFn({ method: "POST" }).handler(async () => readJson("/care/bmi-summary") as Promise<BmiSummary>);

// ---------- Counsellor appointments ----------

export type Counsellor = { id: string; name: string; from: number; to: number };
export type CounselSlip = { ref: string; studentName: string; classNumber: string; section: string; counsellor: string; date: string; slot: string };
export type CounselBooking = CounselSlip & { id: string; parentName: string; phone: string; note: string; status: "booked" | "done" | "cancelled" };

/** Public: counsellors, times, and which times are taken that day. */
export const loadCounselSlots = createServerFn({ method: "POST" })
  .validator((input: { counsellor?: string; date?: string }) => input)
  .handler(async ({ data }) => {
    const params = new URLSearchParams({ counsellor: String(data.counsellor || ""), date: String(data.date || "") });
    return readJson(`/counsel/slots?${params.toString()}`) as Promise<{ counsellors: Counsellor[]; slots: string[]; taken: string[] }>;
  });

/** Public: book a counsellor. No sign-in, so it is limited per place. */
export const bookCounsellor = createServerFn({ method: "POST" })
  .validator((input: { studentName: string; classNumber: string; section: string; date: string; slot: string; parentName: string; phone: string; note?: string }) => input)
  .handler(async ({ data }) => readJson("/counsel/book", { ...post(data), headers: { "content-type": "application/json", "x-client-ip": clientIp() } }) as Promise<CounselSlip>);

export const loadCounselBookings = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at?: number }) => input)
  .handler(async ({ context }) => {
    const body = (await readJson("/counsel/bookings")) as { bookings: CounselBooking[] };
    if (!isDemo(context)) return body;
    return { bookings: body.bookings.map((row, index) => ({ ...row, studentName: `Sample student ${index + 1}`, parentName: "Sample parent", phone: "", note: "" })) };
  });

export const setCounselStatus = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; status: "booked" | "done" | "cancelled" }) => input)
  .handler(async ({ data }) => readJson(`/counsel/bookings/${encodeURIComponent(data.id)}/status`, post({ status: data.status })));

export const loadPushKey = createServerFn({ method: "POST" }).handler(async () => readJson("/care/push-key") as Promise<{ publicKey: string }>);

export const subscribeAlerts = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; subscription: unknown }) => input)
  .handler(async ({ data }) => readJson("/care/push-subscribe", post(data)));

// ---------- Check-ups, reports and deworming ----------

export type Deworming = {
  last: string | null;
  lastRound: string | null;
  nextRound: string | null;
  coveredThisRound: boolean;
  doses: string[];
  rows: { id: string; givenOn: string; medicine: string }[];
  note: string;
};

export type Checkup = {
  id: string;
  kind: string;
  checkedOn: string;
  summary: string;
  fileName: string;
  fileType: string;
  hasFile: boolean;
  addedBy: "staff" | "parent";
  addedName: string;
};

export type CheckupInput = { kind: string; checkedOn: string; summary: string; fileName?: string; fileData?: string };
type CheckupFile = { fileName: string; fileType: string; fileData: string };

export const saveCheckup = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: CheckupInput & { studentSchoolId: string; by?: string }) => input)
  .handler(async ({ data }) => readJson("/care/checkup", post(data)));

export const loadCheckupFile = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    if (isDemo(context)) throw new Error("Report files are hidden in the demo.");
    return readJson(`/care/checkup/${encodeURIComponent(data.id)}/file`) as Promise<CheckupFile>;
  });

export const removeCheckup = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/care/checkup/${encodeURIComponent(data.id)}/remove`, post({})));

export const saveDeworm = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { studentSchoolId: string; givenOn: string; medicine?: string }) => input)
  .handler(async ({ data }) => readJson("/care/deworm", post(data)));

export const removeDeworm = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/care/deworm/${encodeURIComponent(data.id)}/remove`, post({})));

export const dewormClass = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { classKey: string; givenOn: string; skip?: string[] }) => input)
  .handler(async ({ data }) => readJson("/care/deworm-class", post(data)) as Promise<{ added: number }>);

export const parentAddCheckup = createServerFn({ method: "POST" })
  .validator((input: CheckupInput & { student: string; code: string }) => input)
  .handler(async ({ data }) => readJson("/care/parent/checkup", post(data)));

export const parentCheckupFile = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; id: string }) => input)
  .handler(async ({ data }) => readJson("/care/parent/checkup-file", post(data)) as Promise<CheckupFile>);

export const parentRemoveCheckup = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; id: string }) => input)
  .handler(async ({ data }) => readJson("/care/parent/checkup-remove", post(data)));

// ---------- Communication and consent ----------

export type CampKind = "eye" | "dental" | "vaccination" | "checkup" | "counsellor" | "other";
export type ParentCamp = {
  id: string;
  title: string;
  kind: CampKind;
  campOn: string;
  details: string;
  needsConsent: boolean;
  cancelled: boolean;
  answer: "yes" | "no" | null;
  answerNote: string;
  answeredAt: string | null;
};
export type ConcernKind = "fever" | "allergy" | "injury" | "treatment" | "other";
export type ParentMessage = {
  id: string;
  kind: ConcernKind | "update";
  details: string;
  temperature: number | null;
  allergy: string;
  diagnosis: string;
  medicine: string;
  status: "open" | "seen" | "added";
  reply: string;
  seenBy: string;
  seenAt: string | null;
  createdAt: string;
};
export type FamilyInbox = { camps: ParentCamp[]; messages: ParentMessage[] };
export type StaffMessage = ParentMessage & { name: string; studentSchoolId: string; classKey: string; phone: string };
export type StaffCamp = {
  id: string;
  title: string;
  kind: CampKind;
  campOn: string;
  details: string;
  classes: string;
  needsConsent: boolean;
  cancelled: boolean;
  createdBy: string;
  covered: number;
  yes: number;
  no: number;
  waiting: number;
  answers: { name: string; studentSchoolId: string; classKey: string; answer: "yes" | "no"; note: string }[];
};

export const parentConcern = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; kind: ConcernKind; details: string; temperature?: string }) => input)
  .handler(async ({ data }) => readJson("/family/parent/concern", post(data)));

export const parentHealthUpdate = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; allergy?: string; diagnosis: string; medicine: string; details: string }) => input)
  .handler(async ({ data }) => readJson("/family/parent/update", post(data)) as Promise<{ id: string; allergySaved: boolean }>);

export const parentConsent = createServerFn({ method: "POST" })
  .validator((input: { student: string; code: string; campId: string; answer: "yes" | "no"; note?: string }) => input)
  .handler(async ({ data }) => readJson("/family/parent/consent", post(data)));

export const loadPublicCamps = createServerFn({ method: "GET" }).handler(
  async () => readJson("/family/camps/public") as Promise<{ camps: { title: string; kind: CampKind; campOn: string; classes: string }[] }>,
);

export const loadFamilyInbox = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async ({ context }) => {
    const body = (await readJson("/family/inbox")) as { messages: StaffMessage[]; open: number };
    if (!isDemo(context)) return body;
    return {
      open: body.open,
      messages: body.messages.map((row, index) => ({
        ...row,
        name: `Sample student ${index + 1}`,
        phone: "",
        details: row.details ? "(hidden in the demo)" : "",
        allergy: row.allergy ? "(hidden)" : "",
        diagnosis: row.diagnosis ? "(hidden)" : "",
        medicine: row.medicine ? "(hidden)" : "",
      })),
    };
  });

export const markMessageSeen = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; reply: string; by?: string }) => input)
  .handler(async ({ data }) => readJson(`/family/message/${encodeURIComponent(data.id)}/seen`, post(data)));

export const addMessageToFile = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string; by?: string }) => input)
  .handler(async ({ data }) => readJson(`/family/message/${encodeURIComponent(data.id)}/add-to-file`, post(data)));

export const loadCamps = createServerFn({ method: "POST" })
  .middleware([staffAuth])
  .validator((input: { at: number }) => input)
  .handler(async ({ context }) => {
    const body = (await readJson("/family/camps")) as { camps: StaffCamp[] };
    if (!isDemo(context)) return body;
    return { camps: body.camps.map((camp) => ({ ...camp, answers: camp.answers.map((row, index) => ({ ...row, name: `Sample student ${index + 1}`, note: "" })) })) };
  });

export const postCamp = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { title: string; kind: CampKind; campOn: string; classes: string; details: string; needsConsent: boolean; by?: string }) => input)
  .handler(async ({ data }) => readJson("/family/camps", post(data)) as Promise<{ id: string; phones: number }>);

export const cancelCamp = createServerFn({ method: "POST" })
  .middleware([staffWrite])
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => readJson(`/family/camps/${encodeURIComponent(data.id)}/cancel`, post({})));
