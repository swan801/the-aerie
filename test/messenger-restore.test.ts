import { expect, test } from 'bun:test';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createUser } from '../server/auth.ts';
import { openDb, type DB } from '../server/db.ts';
import { collectExport, writeExport } from '../server/export.ts';
import { allMigrations } from '../server/modules/index.ts';
import { restore } from '../server/restore-drill.ts';
import { MESSENGER_CHOICES } from '../branding.ts';

function preferences(db: DB) {
  return db.query(
    `SELECT name, username, messenger_animal
     FROM users ORDER BY username`
  ).all();
}

function withHousehold(
  run: (db: DB, directory: string) => void
) {
  const directory = mkdtempSync(
    join(tmpdir(), 'aerie-messenger-restore-')
  );

  const db = openDb(
    join(directory, 'source.sqlite'),
    allMigrations(),
  );

  try {
    for (const animal of MESSENGER_CHOICES) {
      const user = createUser(db, {
        name: `Test ${animal}`,
        username: `test.${animal}`,
        role: 'member',
        auth_kind: 'password',
        glyph: 'M',
      });

      db.query(
        'UPDATE users SET messenger_animal = ? WHERE id = ?'
      ).run(animal, user.id);
    }

    createUser(db, {
      name: 'Test Default',
      username: 'test.default',
      role: 'admin',
      auth_kind: 'password',
      glyph: 'A',
    });

    run(db, directory);
  } finally {
    db.close();
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
}

test('all ten personal animals survive export and restore', () => {
  withHousehold((db, directory) => {
    const out = join(directory, 'export');
    const target = join(directory, 'restored.sqlite');

    const original = collectExport(db)
      .find(file => file.path === 'people.md')!.content!;

    for (const animal of MESSENGER_CHOICES) {
      expect(original).toContain(
        `<!-- messenger_animal: ${animal} -->`
      );
    }

    expect(preferences(db)).toHaveLength(11);

    writeExport(db, out);
    restore(out, target);

    const restored = openDb(target, allMigrations());

    try {
      expect(preferences(restored))
        .toEqual(preferences(db));

      const inherited = restored.query(
        `SELECT messenger_animal FROM users
         WHERE username = 'test.default'`
      ).get();

      expect(inherited).toEqual({
        messenger_animal: null,
      });

      const exportedAgain = collectExport(restored)
        .find(file => file.path === 'people.md')!.content!;

      expect(exportedAgain).toBe(original);

      expect(restored.query(
        'PRAGMA integrity_check'
      ).get()).toEqual({
        integrity_check: 'ok',
      });
    } finally {
      restored.close();
    }
  });
});

test('older backups inherit the household default', () => {
  withHousehold((db, directory) => {
    const out = join(directory, 'older-export');
    const target = join(directory, 'older-restored.sqlite');

    writeExport(db, out);

    const peoplePath = join(out, 'people.md');

    const older = readFileSync(peoplePath, 'utf8')
      .replace(/^<!-- messenger_animal: .* -->\n/gm, '');

    writeFileSync(peoplePath, older);

    restore(out, target);

    const restored = openDb(target, allMigrations());

    try {
      expect(restored.query(
        `SELECT COUNT(*) AS total FROM users
         WHERE messenger_animal IS NULL`
      ).get()).toEqual({ total: 11 });

      expect(preferences(restored)).toHaveLength(11);
    } finally {
      restored.close();
    }
  });
});

test('invalid messenger animal in backup is rejected', () => {
  withHousehold((db, directory) => {
    const out = join(directory, 'invalid-export');
    const target = join(directory, 'invalid-restored.sqlite');

    writeExport(db, out);

    const peoplePath = join(out, 'people.md');

    const invalid = readFileSync(peoplePath, 'utf8')
      .replace(
        '<!-- messenger_animal: swan -->',
        '<!-- messenger_animal: invalid-animal -->'
      );

    expect(invalid).toContain(
      '<!-- messenger_animal: invalid-animal -->'
    );

    writeFileSync(peoplePath, invalid);

    expect(() => restore(out, target))
      .toThrow(/invalid messenger animal/);
  });
});

test('people backup preserves delegated homework access only for the selected account', () => {
  withHousehold((db, directory) => {
    const out = join(directory, 'delegation-export');
    const target = join(directory, 'delegation-restored.sqlite');
    db.query("UPDATE users SET homework_manager = 1 WHERE username = 'test.default'").run();
    writeExport(db, out);
    restore(out, target);
    const restored = openDb(target, allMigrations());
    try {
      expect(restored.query('SELECT username FROM users WHERE homework_manager = 1').all())
        .toEqual([{ username: 'test.default' }]);
    } finally {
      restored.close();
    }
  });
});
