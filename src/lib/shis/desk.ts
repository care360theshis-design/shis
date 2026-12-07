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
  .validator((input: { id: string; on: boolean }) => input)
  .handler(async ({ data }) =>
    readJson(`/visits/${data.id}/follow`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on: data.on }),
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
