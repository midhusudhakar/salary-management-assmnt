-- One row per completed seed. It tells a fresh database from one that was seeded before.
CREATE TABLE seed_runs (
  id             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_count integer     NOT NULL,
  seeded_at      timestamptz NOT NULL DEFAULT now()
);
