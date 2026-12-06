import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/site-chrome";
import { addStudent, addStudents, approveVisit, loadClassReports, loadDesk, loadPattern, loadProfile, recordMeasure, saveAbsence, saveProfile, saveVisit, setReportAside, verifyReport, type ClassReport, type DeskClass, type DeskReport, type DeskStudent, type DeskVisit } from "@/lib/shis/desk";

const SYMPTOMS = ["Cough", "Fever", "Headache", "Sore throat", "Stomach ache", "Cold"];
const INJURIES = ["Cut", "Bruise", "Sprain", "Burn", "Nosebleed", "Scratch", "Swelling", "Head bump"];
const NOTES = ["Must see a doctor", "Healthy", "Bunking", "Provided medicine and in school"] as const;

function excelCell(value: string) {
  const text = String(value)
    .replaceAll("&", "&" + "amp;")
    .replaceAll("<", "&" + "lt;")
    .replaceAll(">", "&" + "gt;");
  return `<Cell><Data ss:Type="String">${text}</Data></Cell>`;
}

function downloadExcel(filename: string, summary: string[][], visits: string[][]) {
  const sheet = (name: string, rows: string[][]) =>
    `<Worksheet ss:Name="${name}"><Table>${rows
      .map((row) => `<Row>${row.map(excelCell).join("")}</Row>`)
      .join("")}</Table></Worksheet>`;
  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("Summary", summary)}${sheet("Visits", visits)}</Workbook>`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([xml], { type: "application/vnd.ms-excel" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function reportSheets(period: string, items: ClassReport[]) {
  const summary = [["Class", "Period", "Visits", "Class size", "Report"], ...items.map((item) => [item.classKey, period, String(item.visits), String(item.classSize), item.text])];
  const visits = [["Class", "Date", "Admission", "Name", "Symptoms", "Injuries", "Temperature", "Note"]];
  for (const item of items) {
    for (const row of item.rows) {
      visits.push([
        item.classKey,
        new Date(row.visitedAt).toLocaleString(),
        row.admissionNumber,
        row.name,
        row.symptoms.join(", "),
        row.injuries.join(", "),
        row.temperature,
        row.notes,
      ]);
    }
  }
  return { summary, visits };
}

function bothTemps(value: string, unit: "C" | "F") {
  const n = Number(value);
  if (!value.trim() || !Number.isFinite(n)) return "";
  const c = unit === "C" ? n : ((n - 32) * 5) / 9;
  const f = unit === "F" ? n : (n * 9) / 5 + 32;
  return `${c.toFixed(1)} °C / ${f.toFixed(1)} °F`;
}

function hiddenStudent(student: { student_school_id: string; class: string; section: string }) {
  const id = student.student_school_id.replace(/\D/g, "");
  return id === "10482" || id === "104821" || (student.class === "8" && student.section.toUpperCase() === "B");
}

function hiddenClass(classKey: string) {
  return classKey.replace(/\s/g, "").toUpperCase() === "8B";
}

function bmiLabel(height: string, weight: string) {
  const h = Number(height);
  const w = Number(weight);
  if (!h || !w) return "Needs height and weight";
  return (w / (h / 100) ** 2).toFixed(1);
}

export function CoreDesk() {
  const navigate = useNavigate();
  const [students, setStudents] = useState<DeskStudent[]>([]);
  const [classes, setClasses] = useState<DeskClass[]>([]);
  const [visits, setVisits] = useState<DeskVisit[]>([]);
  const [reports, setReports] = useState<DeskReport[]>([]);
  const [absenceNote, setAbsenceNote] = useState("");
  const [absenceClass, setAbsenceClass] = useState("9A");
  const [absenceCount, setAbsenceCount] = useState("0");
  const [impactNote, setImpactNote] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [admission, setAdmission] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [studentSection, setStudentSection] = useState("");
  const [phone, setPhone] = useState("");
  const [born, setBorn] = useState("");
  const [gender, setGender] = useState("");
  const [blood, setBlood] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [history, setHistory] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoShown, setPhotoShown] = useState("");
  const [roster, setRoster] = useState("");
  const [bunking, setBunking] = useState("");
  const [disclaimer, setDisclaimer] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [otherSymptom, setOtherSymptom] = useState("");
  const [injuries, setInjuries] = useState<string[]>([]);
  const [otherInjury, setOtherInjury] = useState("");
  const [temperature, setTemperature] = useState("");
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false);
  const [deskTab, setDeskTab] = useState<"students" | "visit" | "class" | "more" | "feedback">("students");
  const [ease, setEase] = useState<number | null>(null);
  const [easeNote, setEaseNote] = useState("");
  const [easeSent, setEaseSent] = useState(false);
  const [weeklyReports, setWeeklyReports] = useState<ClassReport[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<ClassReport[]>([]);

  async function refresh() {
    const desk = await loadDesk({ data: { at: Date.now() } });
    setStudents(desk.students.filter((student) => !hiddenStudent(student)));
    setClasses(desk.classrooms.filter((room) => !hiddenClass(room.classKey)));
    setVisits(desk.visits.filter((visit) => !hiddenClass(visit.class_key)));
    setReports(desk.reports.filter((report) => !hiddenClass(report.class_key)));
    setAbsenceNote(desk.absenceNote);
    setImpactNote(String((desk.impact as { note?: string }).note ?? ""));
    setDisclaimer(desk.disclaimer);
    const generated = await loadClassReports({ data: { at: Date.now() } }).catch(() => null);
    setWeeklyReports((generated?.weekly ?? []).filter((item) => !hiddenClass(item.classKey)));
    setMonthlyReports((generated?.monthly ?? []).filter((item) => !hiddenClass(item.classKey)));
  }

  useEffect(() => {
    if (sessionStorage.getItem("shis-staff") === "open") setOpened(true);
    else void navigate({ to: "/" });
  }, [navigate]);

  useEffect(() => {
    if (!opened) return;
    void refresh().catch((err: Error) => setError(err.message));
  }, [opened]);

  const selected = students.find((student) => student.student_school_id === selectedId);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selected && q === selected.name.trim().toLowerCase())) return [];
    return students.filter((student) => {
      const label = `${student.student_school_id} ${student.name} ${student.class}${student.section}`.toLowerCase();
      return label.includes(q);
    });
  }, [query, students, selected]);

  function toggleSymptom(symptom: string) {
    setSymptoms((current) =>
      current.includes(symptom) ? current.filter((item) => item !== symptom) : [...current, symptom],
    );
  }

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) {
      setError("Choose a student first.");
      return;
    }
    if (symptoms.length === 0 && injuries.length === 0) {
      setError("Choose at least one symptom or injury.");
      return;
    }
    if (!notes) {
      setError("Choose a note.");
      return;
    }
    const shownTemp = bothTemps(temperature, unit);
    if (temperature.trim() && !shownTemp) {
      setError("Enter the temperature as a number.");
      return;
    }
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const result = (await saveVisit({
        data: {
          studentSchoolId: selected.student_school_id,
          symptoms,
          injuries,
          temperature: shownTemp,
          notes,
          action: "Recorded in the medical room",
        },
      })) as { classKey?: string; risk?: { label?: string }; parentNotified?: boolean; bunking?: { review?: boolean; text?: string } };
      setSymptoms([]);
      setOtherSymptom("");
      setInjuries([]);
      setOtherInjury("");
      setTemperature("");
      setNotes("");
      if (result.bunking?.review) setBunking(result.bunking.text || "");
      setSaved(
        result.parentNotified
          ? `${selected.student_school_id} saved. The parent is notified. ${result.classKey ?? ""} is ${result.risk?.label ?? "updated"}.`
          : `${selected.student_school_id} saved. No parent notice was sent. ${result.classKey ?? ""} is ${result.risk?.label ?? "updated"}.`,
      );
      await refresh();
      if (startedAt) {
        await recordMeasure({ data: { indicator: "record", durationMs: Date.now() - startedAt } });
        setStartedAt(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the visit");
    } finally {
      setBusy(false);
    }
  }

  if (!opened) return null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#f6f3ea]">
      <div className="h-1 shrink-0 bg-gradient-to-r from-sky-400 via-fuchsia-400 to-amber-300" />
      <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="shis-side flex shrink-0 flex-col gap-2 bg-white p-2 shadow-xl">
        <div className="mb-2 flex items-center justify-center gap-1">
          <img src="/bbps-logo.png" alt="Bal Bharati Public School" />
          <img src="/care360-logo.png" alt="Care360" />
        </div>
        <p className="px-1 text-xs font-semibold text-slate-700">SHIS</p>
        <p className="hidden px-1 text-xs font-semibold uppercase tracking-wide text-[#3d6a54] sm:block">Medical room</p>
        {(
          [
            ["students", "Students"],
            ["visit", "Record visit"],
            ["class", "Class"],
            ["more", "More"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setDeskTab(id)}
            className={`rounded-2xl px-2 py-3 text-sm font-semibold sm:px-4 ${deskTab === id ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1c3b2e]"}`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setDeskTab("feedback")}
          className={`mt-auto rounded-2xl px-2 py-3 text-sm font-semibold sm:px-4 ${deskTab === "feedback" ? "bg-[#1e4d3a] text-white" : "bg-[#f6f3ea] text-[#1c3b2e]"}`}
        >
          Feedback
        </button>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem("shis-staff");
            void navigate({ to: "/" });
          }}
          className="rounded-2xl border border-[#1e4d3a] px-2 py-3 text-sm font-semibold text-[#1e4d3a]"
        >
          Sign out
        </button>
        <button
          type="button"
          onClick={() => void navigate({ to: "/" })}
          className="rounded-2xl border border-[#1e4d3a] px-2 py-3 text-sm font-semibold text-[#1e4d3a]"
        >
          Home
        </button>
      </aside>
      <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-6">
        {disclaimer ? <p className="mb-3 text-sm text-[#3d6a54]">{disclaimer}</p> : null}
        {error ? <p className="mb-3 text-sm font-medium text-rose-600">{error}</p> : null}
        {saved ? <p className="mb-3 text-sm font-medium text-emerald-700">{saved}</p> : null}

        <div className="mx-auto max-w-3xl">
          <form onSubmit={onSave} className={`rounded-3xl bg-white p-5 shadow-xl ${deskTab === "students" || deskTab === "visit" ? "" : "hidden"}`}>
            <div className={deskTab === "students" ? "" : "hidden"}>
            <h2 className="font-display text-2xl">Find the student</h2>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Admission number or class"
              className="mt-3 w-full rounded-2xl border border-line bg-paper px-4 py-3"
            />
            {selected ? (
              <div className="mt-2 rounded-2xl bg-[#f6f3ea] px-4 py-3 text-sm text-[#1c3b2e]">
                <p className="font-semibold">
                  {selected.name} · {selected.student_school_id}
                </p>
                <p>Class — {selected.class || "Not recorded"}</p>
                <p>Section — {selected.section || "Not recorded"}</p>
                <p>Phone — {selected.phone || "Not recorded"}</p>
              </div>
            ) : null}
            {matches.length > 0 ? (
            <div className="mt-3 grid max-h-40 gap-1 overflow-auto">
              {matches.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  className={`rounded-xl px-3 py-2 text-left text-sm ${selectedId === student.student_school_id ? "bg-teal-soft" : "hover:bg-paper"}`}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    const id = student.student_school_id;
                    setSelectedId(id);
                    setQuery(student.name);
                    setAdmission(id);
                    setStudentName(student.name);
                    setPhone(student.phone || "");
                    setStudentClass(student.class || "");
                    setStudentSection(student.section || "");
                    setStartedAt(Date.now());
                    setBunking("");
                    setPhoto("");
                    void loadProfile({ data: { admissionNumber: id } })
                      .then((result) => {
                        const child = (result as { child?: { dateOfBirth?: string; gender?: string; bloodGroup?: string; heightCm?: string; weightKg?: string; medicalHistory?: string; photo?: string; phone?: string; class?: string; section?: string } }).child;
                        setBorn(child?.dateOfBirth || "");
                        setGender(child?.gender || "");
                        setBlood(child?.bloodGroup || "");
                        setHeight(child?.heightCm || "");
                        setWeight(child?.weightKg || "");
                        setHistory(child?.medicalHistory || "");
                        setPhotoShown(child?.photo || "");
                        if (child?.phone) setPhone(child.phone);
                        if (child?.class) setStudentClass(child.class);
                        if (child?.section) setStudentSection(child.section);
                      })
                      .catch(() => {
                        setBorn("");
                        setGender("");
                        setBlood("");
                        setHeight("");
                        setWeight("");
                        setHistory("");
                        setPhotoShown("");
                      });
                    void loadPattern({ data: { studentSchoolId: id } })
                      .then((result) => {
                        const hint = result as { review?: boolean; text?: string };
                        setBunking(hint.review ? hint.text || "" : "");
                      })
                      .catch(() => setBunking(""));
                  }}
                >
                  {student.student_school_id} · {student.name} · class {student.class}
                  {student.section}
                </button>
              ))}
            </div>
            ) : null}
            <div className="mt-4 grid gap-2 border-t border-line pt-4">
              <p className="text-sm font-medium">Add a student</p>
              <input
                value={admission}
                onChange={(event) => setAdmission(event.target.value)}
                inputMode="numeric"
                placeholder="6-digit admission number"
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <input
                value={studentName}
                onChange={(event) => setStudentName(event.target.value)}
                placeholder="Name"
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="numeric"
                placeholder="Parent phone (10 digits)"
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <label className="text-sm font-medium">
                Date of birth
                <input
                  value={born}
                  onChange={(event) => setBorn(event.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3"
                />
              </label>
              <label className="text-sm font-medium">
                Gender
                <select
                  value={gender}
                  onChange={(event) => setGender(event.target.value)}
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3"
                >
                  <option value="">Not recorded</option>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                Blood group
                <input
                  value={blood}
                  onChange={(event) => setBlood(event.target.value)}
                  placeholder="B+"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3"
                />
              </label>
              <label className="text-sm font-medium">
                Height (cm)
                <input
                  value={height}
                  onChange={(event) => setHeight(event.target.value)}
                  inputMode="decimal"
                  placeholder="176"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3"
                />
              </label>
              <label className="text-sm font-medium">
                Weight (kg)
                <input
                  value={weight}
                  onChange={(event) => setWeight(event.target.value)}
                  inputMode="decimal"
                  placeholder="40"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3"
                />
              </label>
              <p className="text-sm">
                <span className="text-muted">BMI</span> — {bmiLabel(height, weight)}
              </p>
              <label className="text-sm font-medium">
                Previously known diseases
                <textarea
                  value={history}
                  onChange={(event) => setHistory(event.target.value)}
                  rows={3}
                  placeholder="One line each"
                  className="mt-1 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm"
                />
              </label>
              <label className="text-sm">
                Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="mt-1 block w-full text-sm"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (file.size > 280000) {
                      setError("That photo is too large. Use a smaller image.");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      const next = String(reader.result || "");
                      setPhoto(next);
                      setPhotoShown(next);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {photoShown ? <img src={photoShown} alt="" className="size-16 rounded-2xl object-cover" /> : null}
              <Button
                type="button"
                tone="quiet"
                onClick={async () => {
                  if (!selectedId) {
                    setError("Choose the student first, or add them with the details filled in.");
                    return;
                  }
                  setError("");
                  try {
                    await saveProfile({
                      data: {
                        admissionNumber: selectedId,
                        dateOfBirth: born.trim(),
                        gender,
                        bloodGroup: blood.trim(),
                        heightCm: height.trim(),
                        weightKg: weight.trim(),
                        medicalHistory: history.trim(),
                        photo,
                      },
                    });
                    setSaved("Child record saved. The parent sees it when they open this child.");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not save that record");
                  }
                }}
              >
                Save record for selected student
              </Button>
              <div className="flex gap-2">
                <input
                  value={studentClass}
                  onChange={(event) => setStudentClass(event.target.value)}
                  placeholder="Class"
                  className="w-24 rounded-2xl border border-line bg-paper px-3 py-3"
                />
                <input
                  value={studentSection}
                  onChange={(event) => setStudentSection(event.target.value)}
                  placeholder="Section"
                  className="w-24 rounded-2xl border border-line bg-paper px-3 py-3"
                />
                <Button
                  type="button"
                  tone="quiet"
                  onClick={async () => {
                    setError("");
                    try {
                      const result = (await addStudent({
                        data: {
                          admissionNumber: admission.trim(),
                          name: studentName.trim(),
                          class: studentClass.trim(),
                          section: studentSection.trim(),
                          phone: phone.trim(),
                          dateOfBirth: born.trim(),
                          bloodGroup: blood.trim(),
                          medicalHistory: history.trim(),
                          photo,
                        },
                      })) as { student?: { student_school_id?: string; parent_code?: string } };
                      const code = result.student?.parent_code ? ` Parent code ${result.student.parent_code}.` : "";
                      setAdmission("");
                      setStudentName("");
                      setStudentClass("");
                      setStudentSection("");
                      setPhone("");
                      setBorn("");
                      setGender("");
                      setBlood("");
                      setHeight("");
                      setWeight("");
                      setHistory("");
                      setPhoto("");
                      setPhotoShown("");
                      setQuery(result.student?.student_school_id ?? "");
                      if (result.student?.student_school_id) {
                        setSelectedId(result.student.student_school_id);
                        setStartedAt(Date.now());
                      }
                      setSaved(`Student added.${code} The code is the last 4 digits of the phone.`);
                      await refresh();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not add that student");
                    }
                  }}
                >
                  Add
                </Button>
              </div>
              <textarea
                value={roster}
                onChange={(event) => setRoster(event.target.value)}
                rows={4}
                placeholder={"Paste many, one per line:\n104821, A Sharma, 8, C, 9811104821"}
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm"
              />
              <Button
                type="button"
                tone="quiet"
                onClick={async () => {
                  setError("");
                  try {
                    const result = (await addStudents({ data: { text: roster } })) as {
                      added?: { admissionNumber: string; parentCode: string }[];
                      skipped?: { error: string }[];
                    };
                    const added = result.added ?? [];
                    const skipped = result.skipped ?? [];
                    setRoster("");
                    setSaved(
                      `Added ${added.length}. Skipped ${skipped.length}. Parent code is the last 4 digits of each phone.`,
                    );
                    await refresh();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not add that list");
                  }
                }}
              >
                Add the list
              </Button>
            </div>
            </div>

            <div className={deskTab === "visit" ? "" : "hidden"}>
            <h2 className="font-display text-2xl">Record the visit</h2>
            {bunking ? (
              <p className="mt-3 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
                Pattern check, not a decision. {bunking} A person has to choose the note.
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {[...SYMPTOMS, ...symptoms.filter((item) => !SYMPTOMS.includes(item))].map((symptom) => (
                <button
                  key={symptom}
                  type="button"
                  className={`min-h-11 rounded-full border px-4 text-sm ${symptoms.includes(symptom) ? "border-teal bg-teal-soft" : "border-line"}`}
                  onClick={() => toggleSymptom(symptom)}
                >
                  {symptom}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={otherSymptom}
                onChange={(event) => setOtherSymptom(event.target.value)}
                placeholder="Other symptom"
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <Button
                type="button"
                tone="quiet"
                onClick={() => {
                  const next = otherSymptom.trim();
                  if (!next) return;
                  setSymptoms((current) => (current.includes(next) ? current : [...current, next]));
                  setOtherSymptom("");
                }}
              >
                Add
              </Button>
            </div>
            <p className="mt-4 text-sm">Physical injury</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[...INJURIES, ...injuries.filter((item) => !INJURIES.includes(item))].map((injury) => (
                <button
                  key={injury}
                  type="button"
                  className={`min-h-11 rounded-full border px-4 text-sm ${injuries.includes(injury) ? "border-teal bg-teal-soft" : "border-line"}`}
                  onClick={() =>
                    setInjuries((current) =>
                      current.includes(injury) ? current.filter((item) => item !== injury) : [...current, injury],
                    )
                  }
                >
                  {injury}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={otherInjury}
                onChange={(event) => setOtherInjury(event.target.value)}
                placeholder="Other injury"
                className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
              />
              <Button
                type="button"
                tone="quiet"
                onClick={() => {
                  const next = otherInjury.trim();
                  if (!next) return;
                  setInjuries((current) => (current.includes(next) ? current : [...current, next]));
                  setOtherInjury("");
                }}
              >
                Add
              </Button>
            </div>
            <div className="mt-4">
              <p className="text-sm">Temperature</p>
              <div className="mt-1 flex gap-2">
                <input
                  value={temperature}
                  onChange={(event) => setTemperature(event.target.value)}
                  inputMode="decimal"
                  placeholder={unit === "C" ? "37.0" : "98.6"}
                  className="w-full rounded-2xl border border-line bg-paper px-4 py-3"
                />
                <button type="button" className={`min-h-11 rounded-full border px-4 text-sm ${unit === "C" ? "border-teal bg-teal-soft" : "border-line"}`} onClick={() => setUnit("C")}>°C</button>
                <button type="button" className={`min-h-11 rounded-full border px-4 text-sm ${unit === "F" ? "border-teal bg-teal-soft" : "border-line"}`} onClick={() => setUnit("F")}>°F</button>
              </div>
              <p className="mt-2 text-sm text-ink-soft">{bothTemps(temperature, unit) || "Not taken"}</p>
            </div>
            <div className="mt-4">
              <p className="text-sm">Note</p>
              <div className="mt-2 grid gap-2">
                {NOTES.map((note) => (
                  <button
                    key={note}
                    type="button"
                    className={`rounded-xl border px-4 py-3 text-left text-sm ${notes === note ? "border-teal bg-teal-soft" : "border-line bg-paper"}`}
                    onClick={() => setNotes(note)}
                  >
                    {note}
                  </button>
                ))}
              </div>
            </div>
            <Button type="submit" className="mt-4" disabled={busy}>
              {busy ? "Saving" : "Save visit"}
            </Button>
            </div>
          </form>

          <section className={`rounded-3xl bg-white p-5 shadow-xl ${deskTab === "class" ? "" : "hidden"}`}>
            <h2 className="font-display text-2xl">Class</h2>
            {(() => {
              const seen = classes.reduce((total, room) => total + room.distinct3d, 0);
              const size = Math.max(classes.reduce((total, room) => total + room.classSize, 0), 1);
              const pct = Math.min(100, Math.round((seen / size) * 100));
              const color = classes.some((room) => room.band === "high")
                ? "#f43f5e"
                : classes.some((room) => room.band === "medium")
                  ? "#f59e0b"
                  : "#10b981";
              return (
                <div className="mt-4">
                  <div
                    className="mx-auto grid size-28 place-items-center rounded-full"
                    style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #e2e8f0 0)` }}
                  >
                    <div className="grid size-20 place-items-center rounded-full bg-white text-center">
                      <span>
                        <span className="block text-xl font-bold">{pct}%</span>
                        <span className="text-xs text-slate-500">seen</span>
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-center text-sm text-slate-600">{seen} of {size} students in 3 days</p>
                </div>
              );
            })()}
            {(
              [
                ["Weekly", "week", weeklyReports],
                ["Monthly", "month", monthlyReports],
              ] as const
            ).map(([title, period, items]) => (
              <details key={title} className="group mt-4 rounded-2xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <span className="text-lg text-sky-600 transition group-open:rotate-90">▸</span>
                  <span className="font-semibold">{title} report</span>
                </summary>
                <div className="grid gap-2 border-t border-slate-100 px-3 py-3">
                  <button
                    type="button"
                    className="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white"
                    onClick={() => {
                      const sheets = reportSheets(period, items);
                      downloadExcel(`SHIS-${period}-all-classes.xls`, sheets.summary, sheets.visits);
                    }}
                  >
                    Download all classes
                  </button>
                  {["9", "10", "8"].map((grade) => {
                    const group = items.filter((item) => item.classKey.replace(/\s/g, "").toUpperCase().startsWith(grade));
                    if (group.length === 0) return null;
                    return (
                      <button
                        key={grade}
                        type="button"
                        className="rounded-full bg-[#1e4d3a] px-4 py-2 text-sm font-semibold text-white"
                        onClick={() => {
                          const sheets = reportSheets(period, group);
                          downloadExcel(`SHIS-class-${grade}-${period}.xls`, sheets.summary, sheets.visits);
                        }}
                      >
                        Download class {grade}
                      </button>
                    );
                  })}
                  {items.length === 0 ? <p className="text-sm text-muted">No class report yet.</p> : null}
                  {items.map((item) => (
                    <details key={item.classKey} className="group rounded-xl border border-slate-200">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2">
                        <span className="text-lg text-fuchsia-600 transition group-open:rotate-90">▸</span>
                        <span>
                          <span className="block text-sm font-semibold">Class {item.classKey}</span>
                          <span className="block text-xs text-slate-500">{item.visits} visits</span>
                        </span>
                      </summary>
                      <div className="grid gap-2 border-t border-slate-100 px-3 py-2 text-sm">
                        <p>{item.text}</p>
                        <button
                          type="button"
                          className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
                          onClick={() => {
                            const sheets = reportSheets(period, [item]);
                            downloadExcel(`SHIS-${item.classKey}-${period}.xls`, sheets.summary, sheets.visits);
                          }}
                        >
                          Download Excel
                        </button>
                      </div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
            {classes.some((room) => room.distinct3d > 0) ? (
            <ul className="mt-4 grid gap-3">
              {classes.filter((room) => room.distinct3d > 0).map((room) => (
                <li key={room.classKey}>
                  <div className="flex items-center justify-between text-sm">
                    <span>Class {room.classKey}</span>
                    <span className={room.label === "Normal" ? "text-teal-deep" : "text-clay"}>
                      {room.label}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
                    <div
                      className={`h-full ${room.band === "low" ? "bg-teal" : "bg-clay"}`}
                      style={{ width: `${Math.max(8, Math.min(100, (room.distinct3d / Math.max(room.classSize, 1)) * 100))}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {room.distinct3d} of {room.classSize} students in 3 days
                  </p>
                </li>
              ))}
            </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">No class flags yet.</p>
            )}
            <h3 className="mt-4 text-sm font-medium">Latest visits</h3>
            {visits.length === 0 ? <p className="mt-2 text-sm text-muted">No visits yet.</p> : null}
            <div className="mt-2 grid gap-2">
              {visits.slice(0, 6).map((visit) => (
                <details key={visit.id} className="rounded-xl border border-line px-3 py-2 text-sm">
                  <summary className="cursor-pointer">
                    <span className="font-semibold">{visit.student_school_id}</span>
                    <span className="mt-0.5 block text-xs text-muted">{new Date(visit.visited_at).toLocaleString()}</span>
                  </summary>
                  <div className="mt-2 grid gap-1 text-ink-soft">
                    <p>Class — {visit.class_key}</p>
                    <p>Symptoms — {visit.symptoms?.join(", ") || "None"}</p>
                    <p>Injuries — {visit.injuries?.length ? visit.injuries.join(", ") : "None"}</p>
                    <p>Temperature — {visit.temperature || "Not taken"}</p>
                    <p>Note — {visit.notes || "None"}</p>
                    {new Set(["216427", "216483", "216175"]).has(visit.student_school_id) ? (
                    <button
                      type="button"
                      className="mt-1 text-left text-teal-deep underline"
                      onClick={async () => {
                        await approveVisit({ data: { id: visit.id, approvedBy: sessionStorage.getItem("shis-staff-name") || "Medical room" } });
                        await recordMeasure({
                          data: {
                            indicator: "communication",
                            durationMs: Date.now() - new Date(visit.visited_at).getTime(),
                          },
                        });
                        setSaved("Parent notice approved. It is not a diagnosis.");
                      }}
                    >
                      Parent notified
                    </button>
                    ) : (
                      <p className="mt-1 text-xs text-muted">No notice. This phone number is not real.</p>
                    )}
                  </div>
                </details>
              ))}
            </div>
            {classes.some((room) => room.label !== "Normal") ? (
              <Button
                type="button"
                tone="quiet"
                className="mt-4"
                onClick={() => recordMeasure({ data: { indicator: "prevention" } })}
              >
                Staff reviewed the flag
              </Button>
            ) : null}
          </section>

        <section className={`rounded-3xl bg-white p-5 shadow-xl ${deskTab === "feedback" ? "" : "hidden"}`}>
          <h2 className="font-display text-2xl">Feedback</h2>
          <p className="mt-2 text-sm text-slate-600">How easy was this? 1 is hard, 5 is easy. A comment is optional.</p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                type="button"
                className={`rounded-xl py-2 text-sm font-semibold ${ease === score ? "bg-sky-600 text-white" : "bg-sky-100 text-sky-950"}`}
                onClick={() => setEase(score)}
              >
                {score}
              </button>
            ))}
          </div>
          <textarea
            value={easeNote}
            onChange={(event) => setEaseNote(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="What was hard, or what should change?"
            className="mt-3 w-full rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={!ease || easeSent}
            className="mt-3 w-full rounded-xl bg-fuchsia-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => {
              if (!ease) return;
              setEaseSent(true);
              void recordMeasure({ data: { indicator: "usability", score: ease, note: easeNote.trim() } });
            }}
          >
            {easeSent ? "Sent" : "Send feedback"}
          </button>
        </section>
        </div>

        <section className={`mt-0 grid gap-4 lg:grid-cols-3 ${deskTab === "more" ? "" : "hidden"}`}>
          <div className="rounded-card border border-line bg-card p-5">
            <h2 className="font-display text-2xl">Student reports</h2>
            <p className="mt-2 text-sm text-muted">Checked by a person before they count.</p>
            <ul className="mt-3 grid gap-2 text-sm">
              {reports.length === 0 ? <li className="text-muted">None waiting.</li> : null}
              {reports.map((report) => (
                <li key={report.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {report.student_school_id} · {report.feeling}
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="text-teal-deep underline"
                      onClick={async () => {
                        await verifyReport({ data: { id: report.id } });
                        await refresh();
                      }}
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      className="text-muted underline"
                      onClick={async () => {
                        await setReportAside({ data: { id: report.id } });
                        await refresh();
                      }}
                    >
                      Set aside
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <form
            className="rounded-card border border-line bg-card p-5"
            onSubmit={async (event) => {
              event.preventDefault();
              await saveAbsence({ data: { classKey: absenceClass, absentCount: Number(absenceCount) } });
              await refresh();
            }}
          >
            <h2 className="font-display text-2xl">Class absence</h2>
            <p className="mt-2 text-sm text-muted">{absenceNote}</p>
            <div className="mt-3 flex gap-2">
              <input
                value={absenceClass}
                onChange={(event) => setAbsenceClass(event.target.value)}
                className="w-24 rounded-2xl border border-line bg-paper px-3 py-2"
                aria-label="Class"
              />
              <input
                value={absenceCount}
                onChange={(event) => setAbsenceCount(event.target.value)}
                inputMode="numeric"
                className="w-24 rounded-2xl border border-line bg-paper px-3 py-2"
                aria-label="Students absent"
              />
              <Button type="submit" tone="quiet">
                Save total
              </Button>
            </div>
          </form>

          <div className="rounded-card border border-line bg-card p-5">
            <h2 className="font-display text-2xl">What we measure</h2>
            <p className="mt-2 text-sm text-muted">{impactNote}</p>
            <ul className="mt-3 grid gap-1 text-sm text-ink-soft">
              <li>Time to enter a visit, from choosing the student to save.</li>
              <li>Time to notify a parent, from the visit to “Parent notified”.</li>
              <li>Whether a flagged class gets a human review.</li>
            </ul>
          </div>
        </section>
      </main>
      </div>
    </div>
  );
}
