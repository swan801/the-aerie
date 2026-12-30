import { describe, expect, test } from 'bun:test';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  DEFAULT_BRANDING,
  MESSENGER_CHOICES,
} from '../branding.ts';

import {
  validateBranding,
  saveHouseholdBranding,
} from '../server/household-settings.ts';

import { readBranding } from '../server/seed.ts';

describe('Aerie messenger configuration', () => {

  test('all ten animals pass settings validation', () => {
    for (const animal of MESSENGER_CHOICES) {
      expect(validateBranding({
        ...DEFAULT_BRANDING,
        postBird: animal,
      }).postBird).toBe(animal);
    }
  });

  test('every animal saves and reloads correctly', () => {
    const directory = mkdtempSync(
      join(tmpdir(), 'aerie-messenger-')
    );

    const config = join(directory, 'family.local.json');

    const oldConfig = process.env.BURROW_FAMILY_CONFIG;
    const oldAnimal = process.env.BURROW_POST_BIRD;

    const members = [
      { name: 'Test Member', username: 'testmember' },
    ];

    try {
      writeFileSync(config, JSON.stringify({
        ...DEFAULT_BRANDING,
        members,
      }));

      process.env.BURROW_FAMILY_CONFIG = config;
      delete process.env.BURROW_POST_BIRD;

      for (const animal of MESSENGER_CHOICES) {
        saveHouseholdBranding({
          ...DEFAULT_BRANDING,
          postBird: animal,
        }, directory, config);

        expect(readBranding().postBird).toBe(animal);

        const saved = JSON.parse(
          readFileSync(config, 'utf8')
        );

        expect(saved.postBird).toBe(animal);
        expect(saved.members).toEqual(members);
      }

      for (const animal of MESSENGER_CHOICES) {
        process.env.BURROW_POST_BIRD = animal;
        expect(readBranding().postBird).toBe(animal);
      }

      process.env.BURROW_POST_BIRD = 'invalid';
      expect(readBranding().postBird).toBe('axolotl');

      process.env.BURROW_POST_BIRD = 'constructor';
      expect(readBranding().postBird).toBe('axolotl');

      delete process.env.BURROW_POST_BIRD;

      writeFileSync(config, JSON.stringify({
        ...DEFAULT_BRANDING,
        postBird: 'invalid',
        members,
      }));

      expect(readBranding().postBird).toBe('swan');

    } finally {
      if (oldConfig === undefined) {
        delete process.env.BURROW_FAMILY_CONFIG;
      } else {
        process.env.BURROW_FAMILY_CONFIG = oldConfig;
      }

      if (oldAnimal === undefined) {
        delete process.env.BURROW_POST_BIRD;
      } else {
        process.env.BURROW_POST_BIRD = oldAnimal;
      }

      rmSync(directory, { recursive: true, force: true });
    }
  });
});
