import {
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  existsSync,
} from 'node:fs';

import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isPostBird, type HouseBranding } from '../branding.ts';

const brandingFields = [
  'houseName',
  'dailyTitle',
  'coinName',
  'postName',
] as const;

export function validateBranding(
  input: unknown,
): HouseBranding {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid household settings.');
  }

  const raw = input as Record<string, unknown>;
  const result = {} as HouseBranding;

  for (const field of brandingFields) {
    const value = raw[field];

    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.trim().length > 80 ||
      /[\x00-\x1f\x7f]/.test(value)
    ) {
      throw new Error(`Invalid setting: ${field}`);
    }

    result[field] = value.trim();
  }

  if (!isPostBird(raw.postBird)) {
    throw new Error('Invalid messenger animal.');
  }

  result.postBird = raw.postBird;

  return result;
}

export function saveHouseholdBranding(
  input: unknown,
  directory = join(import.meta.dir, '../data'),
  configPath?: string,
): HouseBranding {
  const branding = validateBranding(input);

  const target = configPath ?? join(directory, 'family.local.json');
  const defaults = join(directory, 'family.json');

  const source = existsSync(target) ? target : defaults;

  const existing = JSON.parse(
    readFileSync(source, 'utf8'),
  );

  if (!existing || !Array.isArray(existing.members)) {
    throw new Error('Invalid household configuration.');
  }

  const updated = {
    ...existing,
    ...branding,
  };

  const temporary = `${target}.${randomUUID()}.tmp`;

  try {
    writeFileSync(
      temporary,
      JSON.stringify(updated, null, 2) + '\n',
      { mode: 0o600, flag: 'wx' },
    );

    renameSync(temporary, target);
  } finally {
    if (existsSync(temporary)) {
      unlinkSync(temporary);
    }
  }

  return branding;
}
