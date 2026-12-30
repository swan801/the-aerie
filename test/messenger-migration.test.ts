import { describe, expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { readFileSync } from 'node:fs';
import { openDb } from '../server/db.ts';
import { MESSENGER_CHOICES } from '../branding.ts';

const migration = readFileSync(
  new URL(
    '../server/migrations/013_messenger_animal.sql',
    import.meta.url,
  ),
  'utf8',
);

function legacyDb() {
  const db = new Database(':memory:');

  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL
    );

    INSERT INTO users VALUES ('one', 'Test Member');
    INSERT INTO users VALUES ('two', 'Second Member');
  `);

  db.exec(migration);
  return db;
}

describe('Personal messenger migration', () => {

  test('existing users inherit the household default', () => {
    const db = legacyDb();

    try {
      expect(db.query(
        'SELECT messenger_animal FROM users WHERE id = ?'
      ).get('one')).toEqual({ messenger_animal: null });
    } finally {
      db.close();
    }
  });

  test('all ten approved animals are accepted', () => {
    const db = legacyDb();

    try {
      for (const animal of MESSENGER_CHOICES) {
        db.query(
          'UPDATE users SET messenger_animal = ? WHERE id = ?'
        ).run(animal, 'one');

        expect(db.query(
          'SELECT messenger_animal FROM users WHERE id = ?'
        ).get('one')).toEqual({ messenger_animal: animal });
      }
    } finally {
      db.close();
    }
  });

  test('invalid animal values are rejected', () => {
    const db = legacyDb();

    try {
      for (const invalid of [
        'cat', 'Swan', '', 'constructor', 'unknown'
      ]) {
        expect(() => db.query(
          'UPDATE users SET messenger_animal = ? WHERE id = ?'
        ).run(invalid, 'one')).toThrow();
      }
    } finally {
      db.close();
    }
  });

  test('personal choice can return to household default', () => {
    const db = legacyDb();

    try {
      db.exec(`
        UPDATE users SET messenger_animal = 'dragon'
        WHERE id = 'one';

        UPDATE users SET messenger_animal = NULL
        WHERE id = 'one';
      `);

      expect(db.query(
        'SELECT messenger_animal FROM users WHERE id = ?'
      ).get('one')).toEqual({ messenger_animal: null });
    } finally {
      db.close();
    }
  });

  test('multiple members can choose the same animal', () => {
    const db = legacyDb();

    try {
      db.exec(
        "UPDATE users SET messenger_animal = 'fox'"
      );

      expect(db.query(
        "SELECT COUNT(*) AS total FROM users WHERE messenger_animal = 'fox'"
      ).get()).toEqual({ total: 2 });
    } finally {
      db.close();
    }
  });

  test('migration preserves existing identities', () => {
    const db = legacyDb();

    try {
      expect(db.query(
        'SELECT id, name FROM users ORDER BY id'
      ).all()).toEqual([
        { id: 'one', name: 'Test Member' },
        { id: 'two', name: 'Second Member' },
      ]);
    } finally {
      db.close();
    }
  });

  test('fresh core database automatically applies migration 013', () => {
    const db = openDb(':memory:');

    try {
      const applied = db.query(
        'SELECT name FROM _migrations WHERE name = ?'
      ).get('core/013_messenger_animal.sql');

      expect(applied).not.toBeNull();

      const columns = db.query(
        'PRAGMA table_info(users)'
      ).all() as { name: string }[];

      expect(columns.some(
        column => column.name === 'messenger_animal'
      )).toBe(true);

      expect(db.query(
        'PRAGMA integrity_check'
      ).get()).toEqual({ integrity_check: 'ok' });
    } finally {
      db.close();
    }
  });
});
