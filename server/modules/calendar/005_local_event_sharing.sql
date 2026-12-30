ALTER TABLE calendar_local_events ADD COLUMN shared INTEGER NOT NULL DEFAULT 1
  CHECK (shared IN (0, 1));
CREATE INDEX calendar_local_events_shared ON calendar_local_events (shared, created_by);
