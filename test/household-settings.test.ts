import { describe, expect, test } from 'bun:test';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  validateBranding,
  saveHouseholdBranding,
} from '../server/household-settings.ts';

const branding = {
  houseName: 'The Aerie',
  dailyTitle: 'The Daily Aerie',
  coinName: 'Cygnets',
  postName: 'Swan Post',
  postBird: 'swan' as const,
};

describe('Household Settings', () => {

  test('accepts valid branding', () => {
    expect(validateBranding(branding)).toEqual(branding);
  });

  test('trims surrounding whitespace', () => {
    expect(validateBranding({
      ...branding,
      houseName: '  The Aerie  ',
    }).houseName).toBe('The Aerie');
  });

  test('rejects empty household names', () => {
    expect(() => validateBranding({
      ...branding,
      houseName: '',
    })).toThrow();
  });

  test('rejects excessively long names', () => {
    expect(() => validateBranding({
      ...branding,
      houseName: 'A'.repeat(81),
    })).toThrow();
  });

  test('rejects invalid messenger animals', () => {
    expect(() => validateBranding({
      ...branding,
      postBird: 'invalid',
    })).toThrow();
  });

  test('accepts owl messenger', () => {
    expect(validateBranding({
      ...branding,
      postBird: 'owl',
    }).postBird).toBe('owl');
  });

  test('rejects control characters', () => {
    expect(() => validateBranding({
      ...branding,
      houseName: 'Invalid\nName',
    })).toThrow();
  });

  test('saves branding and preserves household data', () => {
    const directory = mkdtempSync(
      join(tmpdir(), 'aerie-settings-')
    );

    try {
      const original = {
        ...branding,
        members: [
          { username: 'admin', role: 'admin' },
          { username: 'testuser', role: 'member' },
        ],
        studyUnits: ['Math', 'Language Arts'],
        zones: [],
        habits: [],
        shop: [],
      };

      const target = join(directory, 'family.local.json');

      writeFileSync(target, JSON.stringify(original));

      saveHouseholdBranding({
        ...branding,
        houseName: 'Test Household',
        coinName: 'Test Coins',
      }, directory);

      const saved = JSON.parse(
        readFileSync(target, 'utf8')
      );

      expect(saved.houseName).toBe('Test Household');
      expect(saved.coinName).toBe('Test Coins');
      expect(saved.members).toEqual(original.members);
      expect(saved.studyUnits).toEqual(original.studyUnits);
      expect(statSync(target).mode & 0o777).toBe(0o600);

    } finally {
      rmSync(directory, {
        recursive: true,
        force: true,
      });
    }
  });

});
