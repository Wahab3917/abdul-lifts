-- Known facts from CLAUDE.md. Safe to run more than once.
-- Order: Cycle 1, Deload 1, Peak 1, Cycle 2, Deload 2, Cycle 3, Deload 3, Peak 2.
-- The plan changes over time; the sync (Phase 3) will add new blocks from new tabs.

insert into public.blocks (kind, number, name, sort_order) values
  ('cycle',  1, 'Cycle 1',  10),
  ('deload', 1, 'Deload 1', 20),
  ('peak',   1, 'Peak 1',   30),
  ('cycle',  2, 'Cycle 2',  40),
  ('deload', 2, 'Deload 2', 50),
  ('cycle',  3, 'Cycle 3',  60),
  ('deload', 3, 'Deload 3', 70),
  ('peak',   2, 'Peak 2',   80),
  ('cycle',  4, 'Cycle 4',  90)
on conflict (kind, number) do nothing;

-- Spreadsheet tabs. The sync (Phase 3) fills in days and exercises.
insert into public.weeks (block_id, sheet_name, number, position)
select b.id, w.sheet_name, w.number, w.position
from (values
  ('cycle', 1, 'W1', 1, 1), ('cycle', 1, 'W2', 2, 2), ('cycle', 1, 'W3', 3, 3),
  ('cycle', 1, 'W4', 4, 4), ('cycle', 1, 'W4 (2)', 4, 5),
  ('cycle', 1, 'W5', 5, 6), ('cycle', 1, 'W6', 6, 7),
  ('cycle', 2, 'C2W1', 1, 1), ('cycle', 2, 'C2W2', 2, 2), ('cycle', 2, 'C2W3', 3, 3),
  ('cycle', 2, 'C2W4', 4, 4), ('cycle', 2, 'C2W5', 5, 5), ('cycle', 2, 'C2W6', 6, 6),
  ('cycle', 3, 'C3W1', 1, 1), ('cycle', 3, 'C3W2', 2, 2), ('cycle', 3, 'C3W3', 3, 3),
  ('cycle', 3, 'C3W4', 4, 4), ('cycle', 3, 'C3W5', 5, 5), ('cycle', 3, 'C3W6', 6, 6),
  ('deload', 1, 'Deload 1', 1, 1),
  ('deload', 2, 'Deload 2', 1, 1),
  ('deload', 3, 'Deload 3', 1, 1)
) as w (kind, block_number, sheet_name, number, position)
join public.blocks b on b.kind = w.kind::public.block_kind and b.number = w.block_number
on conflict (sheet_name) do nothing;

-- Current week, matching the approved design. Only if none is set yet.
update public.weeks set is_current = true
where sheet_name = 'C3W2'
  and not exists (select 1 from public.weeks where is_current);

-- Training maxes.
insert into public.maxes (block_id, squat, bench, deadlift)
select b.id, m.squat, m.bench, m.deadlift
from (values
  (2, 90, 82.5, 105),
  (3, 100, 87.5, 115),
  (4, 110, 95, 125)
) as m (cycle_number, squat, bench, deadlift)
join public.blocks b on b.kind = 'cycle' and b.number = m.cycle_number
on conflict (block_id) do nothing;

-- Peak 1 bests.
insert into public.peaks (block_id, name, bodyweight_kg, squat_kg, bench_kg, deadlift_kg)
select b.id, 'Peak 1', 53, 85, 80, 100
from public.blocks b
where b.kind = 'peak' and b.number = 1
on conflict (name) do nothing;
