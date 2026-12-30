ALTER TABLE calendar_local_events ADD COLUMN event_type TEXT NOT NULL DEFAULT 'family'
  CHECK (event_type IN ('family', 'homework', 'school', 'appointment', 'birthday', 'other'));
ALTER TABLE calendar_local_events ADD COLUMN audience_id TEXT REFERENCES users(id);
CREATE INDEX calendar_local_events_audience ON calendar_local_events (audience_id);
