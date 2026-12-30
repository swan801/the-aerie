CREATE TABLE calendar_local_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  all_day INTEGER NOT NULL CHECK (all_day IN (0, 1)),
  start_at INTEGER,
  end_at INTEGER,
  start_date TEXT,
  end_date TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  CHECK ((all_day = 1 AND start_date IS NOT NULL AND end_date IS NOT NULL AND start_at IS NULL AND end_at IS NULL)
      OR (all_day = 0 AND start_at IS NOT NULL AND end_at IS NOT NULL AND start_date IS NULL AND end_date IS NULL))
);
CREATE INDEX calendar_local_events_timed ON calendar_local_events (start_at, end_at);
CREATE INDEX calendar_local_events_all_day ON calendar_local_events (start_date, end_date);
