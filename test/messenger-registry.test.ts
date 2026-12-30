import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_BRANDING,
  MESSENGER_ANIMALS,
  MESSENGER_CHOICES,
  isPostBird,
  messengerLabel,
  messengerWords,
} from '../branding.ts';

describe('Aerie messenger registry', () => {
  test('contains exactly ten approved animals', () => {
    expect(MESSENGER_CHOICES).toEqual([
      'swan',
      'owl',
      'eagle',
      'raven',
      'dove',
      'fox',
      'rabbit',
      'dragon',
      'frog',
      'axolotl',
    ]);
  });

  test('Swan remains the household default', () => {
    expect(DEFAULT_BRANDING.postBird).toBe('swan');
  });

  test('every registered animal is valid', () => {
    for (const animal of MESSENGER_CHOICES) {
      expect(isPostBird(animal)).toBe(true);
      expect(messengerLabel(animal))
        .toBe(MESSENGER_ANIMALS[animal].label);
    }
  });

  test('invalid values are rejected', () => {
    for (const value of [
      '', 'cat', 'SWAN', 'constructor',
      '__proto__', 'toString',
      null, undefined, 1, {}, [],
    ]) {
      expect(isPostBird(value)).toBe(false);
    }
  });

  test('delivery announcements use correct grammar', () => {
    expect(MESSENGER_CHOICES.map(messengerWords))
      .toEqual([
        'A swan',
        'An owl',
        'An eagle',
        'A raven',
        'A dove',
        'A fox',
        'A rabbit',
        'A dragon',
        'A frog',
        'An axolotl',
      ]);
  });
});
