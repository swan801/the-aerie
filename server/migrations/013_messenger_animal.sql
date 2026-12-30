-- The Aerie: personal messenger preferences.
-- NULL inherits the household default.
-- Existing users retain their names, portraits and messages.

ALTER TABLE users ADD COLUMN messenger_animal TEXT
  DEFAULT NULL
  CHECK (
    messenger_animal IS NULL OR
    messenger_animal IN (
      'swan',
      'owl',
      'eagle',
      'raven',
      'dove',
      'fox',
      'rabbit',
      'dragon',
      'frog',
      'axolotl'
    )
  );
