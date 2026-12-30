PRAGMA foreign_keys = OFF;

CREATE TABLE calendar_local_events_with_doctor_type (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  event_type TEXT NOT NULL DEFAULT 'family'
    CHECK (event_type IN ('family', 'homework', 'school', 'appointment', 'doctor', 'birthday', 'other')),
  audience_id TEXT REFERENCES users(id),
  shared INTEGER NOT NULL DEFAULT 1 CHECK (shared IN (0, 1)),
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

INSERT INTO calendar_local_events_with_doctor_type
  (id, title, event_type, audience_id, shared, all_day, start_at, end_at, start_date, end_date, created_by, created_at)
SELECT id, title, event_type, audience_id, shared, all_day, start_at, end_at, start_date, end_date, created_by, created_at
FROM calendar_local_events;

DROP TABLE calendar_local_events;
ALTER TABLE calendar_local_events_with_doctor_type RENAME TO calendar_local_events;
CREATE INDEX calendar_local_events_timed ON calendar_local_events (start_at, end_at);
CREATE INDEX calendar_local_events_all_day ON calendar_local_events (start_date, end_date);
CREATE INDEX calendar_local_events_audience ON calendar_local_events (audience_id);
CREATE INDEX calendar_local_events_shared ON calendar_local_events (shared, created_by);

PRAGMA foreign_keys = ON;
