import {
  expect, test,
} from 'bun:test';

import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { openDb } from '../server/db.ts';
import { allMigrations } from '../server/modules/index.ts';
import { handleAdmin } from '../server/admin.ts';
import type { Actor, User } from '../server/auth.ts';

const branding = {
  houseName: 'Test Aerie',
  dailyTitle: 'Test Daily',
  coinName: 'Test Cygnets',
  postName: 'Test Post',
  postBird: 'swan' as const,
};

const user: User = {
  id: 'test-admin',
  slug: 'test-admin',
  username: 'test-admin',
  name: 'Test Administrator',
  role: 'admin',
  auth_kind: 'password',
  secret_hash: null,
  glyph: 'A',
  birthday: null,
  blurb: null,
  sort: 1,
  disabled_at: null,
  pronoun: 'him',
  called: null,
};

const admin: Actor = {
  kind: 'user',
  user,
  scopes: ['core:read'],
};

const member: Actor = {
  ...admin,
  user: { ...user, role: 'member' },
};

const agent: Actor = {
  kind: 'agent',
  id: 'test-agent',
  name: 'Test Agent',
  scopes: ['core:read'],
};

const impersonated: Actor = {
  ...admin,
  via: { id: 'test-other', name: 'Test Other' },
};

test('Household Settings API integration', async () => {

  const directory = mkdtempSync(
    join(tmpdir(), 'aerie-api-test-')
  );

  const config = join(directory, 'family.local.json');

  const variables = [
    'BURROW_FAMILY_CONFIG',
    'BURROW_HOUSE_NAME',
    'BURROW_DAILY_TITLE',
    'BURROW_COIN_NAME',
    'BURROW_POST_NAME',
    'BURROW_POST_BIRD',
  ];

  const previous = new Map(
    variables.map(key => [key, process.env[key]])
  );

  const db = openDb(':memory:', allMigrations());

  try {
    for (const key of variables) {
      delete process.env[key];
    }

    process.env.BURROW_FAMILY_CONFIG = config;

    const original = {
      ...branding,
      members: [
        { name: 'Test Administrator', role: 'admin' }
      ],
      studyUnits: ['Math', 'Language Arts'],
    };

    writeFileSync(
      config,
      JSON.stringify(original),
      { mode: 0o600 },
    );

    async function request(
      actor: Actor,
      method: string,
      input?: unknown,
    ) {
      const url = new URL(
        'http://localhost/api/admin/household-settings'
      );

      return handleAdmin(
        db,
        actor,
        new Request(url, { method }),
        url,
        async <T>() => input as T,
      );
    }

    expect(await request(admin, 'GET')).toEqual(branding);
    console.log('PASS: Administrator can read settings');

    const updated = {
      ...branding,
      houseName: 'Updated Test Aerie',
    };

    await expect(
      request(member, 'GET')
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      request(member, 'PUT', updated)
    ).rejects.toMatchObject({ status: 403 });

    console.log('PASS: Regular member rejected');

    await expect(
      request(agent, 'PUT', updated)
    ).rejects.toMatchObject({ status: 403 });

    console.log('PASS: Automation agent rejected');

    await expect(
      request(impersonated, 'PUT', updated)
    ).rejects.toMatchObject({ status: 403 });

    console.log('PASS: Impersonated account rejected');

    const before = readFileSync(config, 'utf8');

    await expect(
      request(admin, 'PUT', {
        ...branding,
        houseName: '',
      })
    ).rejects.toMatchObject({ status: 400 });

    expect(readFileSync(config, 'utf8')).toBe(before);

    console.log('PASS: Invalid settings rejected');

    process.env.BURROW_HOUSE_NAME = 'Locked Name';

    await expect(
      request(admin, 'PUT', updated)
    ).rejects.toMatchObject({ status: 400 });

    expect(readFileSync(config, 'utf8')).toBe(before);

    delete process.env.BURROW_HOUSE_NAME;

    console.log('PASS: Environment override protected');

    expect(
      await request(admin, 'PUT', updated)
    ).toEqual(updated);

    console.log('PASS: Administrator can save settings');

    const saved = JSON.parse(
      readFileSync(config, 'utf8')
    );

    expect(saved.houseName).toBe(updated.houseName);
    expect(saved.members).toEqual(original.members);
    expect(saved.studyUnits).toEqual(original.studyUnits);

    console.log('PASS: Custom path and roster preserved');

    expect(
      await request(admin, 'GET')
    ).toEqual(updated);

    console.log('PASS: Saved settings retrieved');

    const audit = db.query(
      "SELECT action FROM audit_log " +
      "WHERE action = 'admin.household-settings.update'"
    ).all();

    expect(audit.length).toBe(1);

    console.log('PASS: Administrative audit recorded');

  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }

    db.close();

    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});
