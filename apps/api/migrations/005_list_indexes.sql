-- Finds any part of a name or email without reading every row.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX employees_name_search_idx  ON employees USING gin (full_name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX employees_email_search_idx ON employees USING gin (email gin_trgm_ops) WHERE deleted_at IS NULL;

-- Reads a page in the right order, instead of sorting everybody first.
CREATE INDEX employees_name_idx      ON employees (full_name, id) WHERE deleted_at IS NULL;
CREATE INDEX employees_hire_date_idx ON employees (hire_date, id) WHERE deleted_at IS NULL;
