ALTER TABLE users ADD COLUMN homework_manager INTEGER NOT NULL DEFAULT 0 CHECK (homework_manager IN (0, 1));
