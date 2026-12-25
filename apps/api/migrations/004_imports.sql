-- One row per uploaded file. The result stays here after the job has left the queue.
CREATE TABLE imports (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name     text        NOT NULL,
  content       text,       -- the file itself, removed when the import ends
  status        text        NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'completed', 'failed')),
  total_rows    integer     NOT NULL DEFAULT 0,
  imported_rows integer     NOT NULL DEFAULT 0,
  errors        jsonb       NOT NULL DEFAULT '[]',
  created_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);
CREATE INDEX imports_queued_idx ON imports (created_at) WHERE status = 'queued';
