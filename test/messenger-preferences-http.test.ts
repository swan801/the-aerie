import { MESSENGER_CHOICES } from '../branding.ts';
import { saveMessengerPreference } from '../server/messenger-preferences.ts';
import { openDb } from '../server/db.ts';
import { allMigrations } from '../server/modules/index.ts';
import { expect, test } from 'bun:test';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createApp } from '../server/app.ts';
import { createUser, setSecret } from '../server/auth.ts';

test('Personal messenger HTTP authentication', async () => {
  const directory = mkdtempSync(
    join(tmpdir(), 'aerie-messenger-test-')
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

  const branding = {
    houseName: 'HTTP Test Aerie',
    dailyTitle: 'HTTP Test Daily',
    coinName: 'Test Cygnets',
    postName: 'Test Post',
    postBird: 'swan',
  };

  let app: ReturnType<typeof createApp> | undefined;

  try {
    for (const key of variables) {
      delete process.env[key];
    }

    process.env.BURROW_FAMILY_CONFIG = config;

    writeFileSync(config, JSON.stringify({
      ...branding,
      members: [],
      studyUnits: ['Math', 'Language Arts'],
    }), { mode: 0o600 });

    const instance = createApp(
      join(directory, 'test.sqlite')
    );

    app = instance;

    const administrator = createUser(instance.db, {
      name: 'Test Administrator',
      username: 'testadmin',
      role: 'admin',
      auth_kind: 'password',
      glyph: 'A',
    });

    const member = createUser(instance.db, {
      name: 'Test Member',
      username: 'testmember',
      role: 'member',
      auth_kind: 'password',
      glyph: 'M',
    });

    const secret = 'test-lantern-meadow-42';

    await setSecret(instance.db, administrator.id, secret);
    await setSecret(instance.db, member.id, secret);

    async function request(
      path: string,
      method = 'GET',
      cookie?: string,
      body?: unknown,
    ) {
      const headers: Record<string, string> = {
        origin: 'http://aerie.local',
        host: 'aerie.local',
      };

      if (cookie) headers.cookie = cookie;

      if (body !== undefined) {
        headers['content-type'] = 'application/json';
      }

      return instance.fetch(
        new Request(`http://aerie.local${path}`, {
          method,
          headers,
          body: body === undefined
            ? undefined
            : JSON.stringify(body),
        })
      );
    }

    async function signIn(username: string) {
      const response = await request(
        '/api/session',
        'POST',
        undefined,
        { username, secret },
      );

      expect(response.status).toBe(200);

      return response.headers
        .get('set-cookie')!
        .split(';')[0]!;
    }

    const endpoint = '/api/me/messenger';
    const original = readFileSync(config, 'utf8');

    async function preference(cookie: string) {
      const response = await request(endpoint, 'GET', cookie);
      expect(response.status).toBe(200);
      return response.json();
    }

    async function save(cookie: string, animal: unknown) {
      const response = await request(
        endpoint, 'PUT', cookie,
        { preference: animal }
      );
      expect(response.status).toBe(200);
      return response.json();
    }

    expect((await request(endpoint)).status).toBe(403);

    expect((await request(
      endpoint, 'PUT', undefined,
      { preference: 'dragon' }
    )).status).toBe(403);

    console.log('PASS: Unauthenticated access rejected');

    const adminCookie = await signIn('testadmin');
    const memberCookie = await signIn('testmember');

    expect(await preference(adminCookie)).toEqual({
      preference: null,
      householdDefault: 'swan',
      effective: 'swan',
    });

    expect(await preference(memberCookie)).toEqual({
      preference: null,
      householdDefault: 'swan',
      effective: 'swan',
    });

    console.log('PASS: Both accounts inherit household default');

    expect(await save(adminCookie, 'dragon')).toEqual({
      preference: 'dragon',
      householdDefault: 'swan',
      effective: 'dragon',
    });

    expect(await save(memberCookie, 'fox')).toEqual({
      preference: 'fox',
      householdDefault: 'swan',
      effective: 'fox',
    });

    expect((await preference(adminCookie)).effective)
      .toBe('dragon');

    console.log('PASS: Personal preferences are independent');

    for (const animal of MESSENGER_CHOICES) {
      expect((await save(memberCookie, animal)).effective)
        .toBe(animal);
    }

    console.log('PASS: All ten animals accepted');

    for (const invalid of ['cat', '', 'Dragon', 42, {}]) {
      expect((await request(
        endpoint, 'PUT', memberCookie,
        { preference: invalid }
      )).status).toBe(400);
    }

    console.log('PASS: Invalid preferences rejected');

    expect((await request(
      endpoint, 'PUT', memberCookie,
      {
        preference: 'rabbit',
        userId: administrator.id,
      }
    )).status).toBe(400);

    expect((await preference(adminCookie)).effective)
      .toBe('dragon');

    console.log('PASS: Cross-account mutation rejected');

    const guest = createUser(instance.db, {
      name: 'Test Guest',
      username: 'testguest',
      role: 'guest',
      auth_kind: 'password',
      glyph: 'G',
    });

    await setSecret(instance.db, guest.id, secret);
    const guestCookie = await signIn('testguest');

    expect((await request(
      endpoint, 'GET', guestCookie
    )).status).toBe(403);

    expect((await request(
      endpoint, 'PUT', guestCookie,
      { preference: 'frog' }
    )).status).toBe(403);

    console.log('PASS: Guest access rejected');

    expect(() => saveMessengerPreference(
      instance.db,
      {
        kind: 'agent',
        id: 'test-agent',
        name: 'Test Agent',
        scopes: ['core:write'],
      },
      { preference: 'frog' }
    )).toThrow();

    console.log('PASS: Automation agent rejected');

    expect(() => saveMessengerPreference(
      instance.db,
      {
        kind: 'user',
        user: member,
        scopes: ['core:write'],
        via: {
          id: administrator.id,
          name: administrator.name,
        },
      },
      { preference: 'frog' }
    )).toThrow();

    console.log('PASS: Impersonated mutation rejected');

    expect(await save(memberCookie, null)).toEqual({
      preference: null,
      householdDefault: 'swan',
      effective: 'swan',
    });

    console.log('PASS: Household inheritance restored');

    expect(readFileSync(config, 'utf8')).toBe(original);

    console.log('PASS: Household configuration unchanged');

    const audit = instance.db.query(
      "SELECT target, meta FROM audit_log WHERE action = 'messenger.preference'"
    ).all() as { target: string; meta: string }[];

    expect(audit.some(row =>
      row.target === administrator.id &&
      JSON.parse(row.meta).after === 'dragon'
    )).toBe(true);

    expect(audit.some(row =>
      row.target === member.id &&
      JSON.parse(row.meta).after === null
    )).toBe(true);

    console.log('PASS: Preference changes audited');

    const reopened = openDb(
      join(directory, 'test.sqlite'),
      allMigrations(),
    );

    try {
      expect(reopened.query(
        'SELECT messenger_animal FROM users WHERE id = ?'
      ).get(administrator.id)).toEqual({
        messenger_animal: 'dragon',
      });

      expect(reopened.query(
        'SELECT messenger_animal FROM users WHERE id = ?'
      ).get(member.id)).toEqual({
        messenger_animal: null,
      });

      console.log('PASS: Preferences persist on database reopening');
    } finally {
      reopened.close();
    }

    await request('/api/session', 'DELETE', adminCookie);

    expect((await request(
      endpoint, 'GET', adminCookie
    )).status).toBe(403);

    console.log('PASS: Signed-out session rejected');

  } finally {
    app?.db.close();

    for (const [key, value] of previous) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }

    rmSync(directory, {
      recursive: true,
      force: true,
    });
  }
});
