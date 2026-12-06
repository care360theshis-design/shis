import { Router } from "express";
import { query } from "../db/pool.js";
import { assessClass, RISK_DISCLAIMER } from "../db/risk.js";

export const riskRouter = Router();

const COUNTS_SQL = `
  select
    classes.class_key,
    classes.class_size,
    coalesce(counts.distinct_3d, 0)::int as distinct_3d,
    coalesce(counts.distinct_prior_11d, 0)::int as distinct_prior_11d,
    coalesce(counts.distinct_14d, 0)::int as distinct_14d
  from (
    select "class" || section as class_key, count(*)::int as class_size
    from students
    where status = 'active'
    group by 1
  ) classes
  left join (
    select
      sr.class_key,
      count(distinct sr.student_id) filter (
        where sr.reported_on >= current_date - 2
      )::int as distinct_3d,
      count(distinct sr.student_id) filter (
        where sr.reported_on < current_date - 2
          and sr.reported_on >= current_date - 13
      )::int as distinct_prior_11d,
      count(distinct sr.student_id)::int as distinct_14d
    from symptom_reports sr
    join students s on s.id = sr.student_id and s.status = 'active'
    where sr.reported_on >= current_date - 13
    group by sr.class_key
  ) counts on counts.class_key = classes.class_key
`;

function present(row) {
  const assessment = assessClass({
    classSize: row.class_size,
    distinct3d: row.distinct_3d,
    distinctPrior11d: row.distinct_prior_11d,
  });
  return {
    classKey: row.class_key,
    windowDays: 3,
    distinct14d: Number(row.distinct_14d) || 0,
    ...assessment,
    disclaimer: RISK_DISCLAIMER,
  };
}

export async function refreshClass(classKey) {
  const result = await query(`${COUNTS_SQL} where classes.class_key = $1`, [classKey]);
  const row = result.rows[0];
  if (!row) return null;
  const view = present(row);
  await query(
    `insert into classroom_risk_snapshots
       (class_key, window_days, as_of, distinct_students, band)
     values ($1, 3, current_date, $2, $3)
     on conflict (class_key, window_days, as_of)
     do update set
       distinct_students = excluded.distinct_students,
       band = excluded.band,
       computed_at = now()`,
    [view.classKey, view.distinct3d, view.band],
  );
  return view;
}

riskRouter.get("/top", async (_req, res, next) => {
  try {
    const result = await query(`${COUNTS_SQL} order by classes.class_key`);
    const rank = { high: 2, medium: 1, low: 0 };
    const worst = result.rows
      .map(present)
      .filter((room) => room.distinct3d > 0)
      .sort((a, b) => rank[b.band] - rank[a.band] || b.distinct3d - a.distinct3d)[0];
    res.json({ top: worst ? { classKey: worst.classKey, students: worst.distinct3d, review: worst.band !== "low" } : null });
  } catch (error) {
    next(error);
  }
});

riskRouter.get("/classrooms", async (_req, res, next) => {
  try {
    const result = await query(`${COUNTS_SQL} order by classes.class_key`);
    const classrooms = result.rows.map(present);
    for (const classroom of classrooms) {
      await query(
        `insert into classroom_risk_snapshots
           (class_key, window_days, as_of, distinct_students, band)
         values ($1, 3, current_date, $2, $3)
         on conflict (class_key, window_days, as_of)
         do update set
           distinct_students = excluded.distinct_students,
           band = excluded.band,
           computed_at = now()`,
        [classroom.classKey, classroom.distinct3d, classroom.band],
      );
    }
    res.json({ disclaimer: RISK_DISCLAIMER, classrooms });
  } catch (error) {
    next(error);
  }
});

function countList(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    const items = Array.isArray(row[key]) ? row[key] : [];
    for (const item of items) {
      const name = String(item || "").trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([name, count]) => `${name} (${count})`)
    .join(", ");
}

function writeClassReport(classKey, label, rows, classSize) {
  const students = new Set(rows.map((row) => row.student_school_id)).size;
  if (!rows.length) {
    return `Class ${classKey} had no medical-room visits this ${label}. Nothing in the record suggests a change. This is a pattern summary, not a diagnosis.`;
  }
  const symptoms = countList(rows, "symptoms") || "none recorded";
  const injuries = countList(rows, "injuries") || "none recorded";
  return `This ${label}, class ${classKey} had ${rows.length} visit${rows.length === 1 ? "" : "s"} from ${students} of ${classSize} students. Symptoms noted most often: ${symptoms}. Injuries noted most often: ${injuries}. This only describes the pattern. It does not name a disease or declare an outbreak.`;
}

function packVisit(row) {
  return {
    admissionNumber: row.student_school_id,
    name: row.name,
    visitedAt: row.visited_at,
    symptoms: Array.isArray(row.symptoms) ? row.symptoms : [],
    injuries: Array.isArray(row.injuries) ? row.injuries : [],
    temperature: row.temperature || "",
    notes: row.notes || "",
  };
}

riskRouter.get("/reports", async (_req, res, next) => {
  try {
    const sizes = await query(
      `select "class" || section as class_key, count(*)::int as class_size
       from students
       where status = 'active'
       group by 1
       order by 1`,
    );
    const visits = await query(
      `select s."class" || s.section as class_key, s.student_school_id, s.name,
              hv.symptoms, hv.injuries, hv.temperature, hv.notes, hv.visited_at
       from health_visits hv
       join students s on s.id = hv.student_id
       where s.status = 'active' and hv.visited_at >= now() - interval '30 days'
       order by hv.visited_at desc`,
    );
    const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const build = (label, since) =>
      sizes.rows.map((size) => {
        const rows = visits.rows.filter(
          (row) => row.class_key === size.class_key && new Date(row.visited_at).getTime() >= since,
        );
        return {
          classKey: size.class_key,
          classSize: size.class_size,
          visits: rows.length,
          text: writeClassReport(size.class_key, label, rows, size.class_size),
          rows: rows.map(packVisit),
        };
      });
    res.json({
      disclaimer: "Pattern summary only. This is not a diagnosis and does not declare an outbreak.",
      weekly: build("week", weekStart),
      monthly: build("month", Date.now() - 30 * 24 * 60 * 60 * 1000),
    });
  } catch (error) {
    next(error);
  }
});

riskRouter.get("/history/:classKey", async (req, res, next) => {
  try {
    const classKey = String(req.params.classKey || "").trim();
    if (!/^[0-9A-Za-z]{1,8}$/.test(classKey)) {
      res.status(400).json({ error: "class key looks wrong" });
      return;
    }
    const result = await query(
      `select day::date as day,
              count(distinct sr.student_id)::int as distinct_students
       from generate_series(current_date - 13, current_date, interval '1 day') as day
       left join symptom_reports sr
         on sr.class_key = $1
        and sr.reported_on = day::date
       left join students s
         on s.id = sr.student_id
        and s.status = 'active'
       group by day
       order by day`,
      [classKey],
    );
    res.json({
      classKey,
      windowDays: 14,
      disclaimer: RISK_DISCLAIMER,
      days: result.rows.map((row) => ({
        day: row.day,
        distinctStudents: row.distinct_students,
      })),
    });
  } catch (error) {
    next(error);
  }
});
