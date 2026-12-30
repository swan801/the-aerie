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

test('Household Settings HTTP authentication', async () => {
  const directory = mkdtempSync(
    join(tmpdir(), 'aerie-http-test-')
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

    const endpoint = '/api/admin/household-settings';

    const updated = {
      ...branding,
      houseName: 'Updated HTTP Test Aerie',
    };

    const original = readFileSync(config, 'utf8');

    expect(
      (await request(endpoint)).status
    ).toBe(401);

    expect(
      (await request(
        endpoint, 'PUT', undefined, updated
      )).status
    ).toBe(401);

    console.log('PASS: Unauthenticated access rejected');

    const memberCookie = await signIn('testmember');

    expect(
      (await request(
        endpoint, 'GET', memberCookie
      )).status
    ).toBe(403);

    expect(
      (await request(
        endpoint, 'PUT', memberCookie, updated
      )).status
    ).toBe(403);

    console.log('PASS: Personal account access rejected');

    expect(readFileSync(config, 'utf8')).toBe(original);

    console.log('PASS: Unauthorized requests changed nothing');

    const adminCookie = await signIn('testadmin');

    const getResponse = await request(
      endpoint, 'GET', adminCookie
    );

    expect(getResponse.status).toBe(200);
    expect(await getResponse.json()).toEqual(branding);

    console.log('PASS: Administrator can read settings');

    const invalid = await request(
      endpoint, 'PUT', adminCookie,
      { ...branding, houseName: '' }
    );

    expect(invalid.status).toBe(400);
    expect(readFileSync(config, 'utf8')).toBe(original);

    console.log('PASS: Invalid changes rejected');

    const saveResponse = await request(
      endpoint, 'PUT', adminCookie, updated
    );

    expect(saveResponse.status).toBe(200);
    expect(await saveResponse.json()).toEqual(updated);

    console.log('PASS: Administrator can save settings');

    const saved = JSON.parse(
      readFileSync(config, 'utf8')
    );

    expect(saved.houseName).toBe(updated.houseName);

    console.log('PASS: Settings persisted to disk');

    await request('/api/session', 'DELETE', adminCookie);

    expect(
      (await request(
        endpoint, 'GET', adminCookie
      )).status
    ).toBe(401);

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
