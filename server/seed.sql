-- Student 10482 in class 8B is hidden. Kept as left so the record stays, but it is not shown.
insert into students (student_school_id, name, "class", section, status, enrolled_from, enrolled_to)
values
  ('104821', 'Student 10482', '8', 'B', 'left', '2024-04-01', '2026-11-22')
on conflict (student_school_id) do update
set status = 'left', enrolled_to = excluded.enrolled_to;
