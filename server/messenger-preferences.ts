import type { DB } from './db.ts';
import type { Actor } from './auth.ts';
import { audit } from './audit.ts';
import { badRequest, forbidden, notFound } from './lib/http.ts';
import { readBranding } from './seed.ts';
import { isPostBird, type PostBird } from '../branding.ts';

type Owner = Extract<Actor, { kind: 'user' }>;

export function requireMessengerOwner(
  actor: Actor,
): asserts actor is Owner {
  if (
    actor.kind !== 'user' ||
    actor.via ||
    actor.user.role === 'guest' ||
    actor.user.disabled_at !== null
  ) {
    throw forbidden('Personal household sign-in required.');
  }
}

export type MessengerPreference = {
  preference: PostBird | null;
  householdDefault: PostBird;
  effective: PostBird;
};

export function readMessengerPreference(
  db: DB,
  userId: string,
): MessengerPreference {
  // guests: returns no other person's name: this lookup returns only an animal preference
  const row = db.query<
    { messenger_animal: PostBird | null },
    [string]
  >(
    'SELECT messenger_animal FROM users WHERE id = ?'
  ).get(userId);

  if (!row) throw notFound('Account not found.');

  const householdDefault = readBranding().postBird;

  const preference = isPostBird(row.messenger_animal)
    ? row.messenger_animal
    : null;

  return {
    preference,
    householdDefault,
    effective: preference ?? householdDefault,
  };
}

/**
 * Resolve the delivery animal without exposing the
 * recipient's account or preference record.
 *
 * Broadcasts, guests and missing recipients use
 * the household default.
 */
export function resolveDeliveryMessenger(
  db: DB,
  recipientId: string | null,
): PostBird {
  const fallback = readBranding().postBird;

  if (!recipientId || recipientId === 'everyone') {
    return fallback;
  }

  // guests: returns no other person's name: this lookup returns only an animal preference
  const row = db.query<
    { messenger_animal: string | null },
    [string]
  >(
    `SELECT messenger_animal
       FROM users
      WHERE id = ?
        AND disabled_at IS NULL
        AND role != 'guest'`
  ).get(recipientId);

  return isPostBird(row?.messenger_animal)
    ? row.messenger_animal
    : fallback;
}

export function validateMessengerPreference(
  input: unknown,
): PostBird | null {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw badRequest('Invalid messenger preference.');
  }

  const fields = Object.keys(input);

  if (fields.length !== 1 || fields[0] !== 'preference') {
    throw badRequest('Only a messenger preference may be supplied.');
  }

  const value = (input as { preference: unknown }).preference;

  if (value === null || isPostBird(value)) return value;

  throw badRequest('Select an approved messenger animal.');
}

export function saveMessengerPreference(
  db: DB,
  actor: Actor,
  input: unknown,
): MessengerPreference {
  requireMessengerOwner(actor);

  const preference = validateMessengerPreference(input);
  const userId = actor.user.id;

  return db.transaction(() => {
    const before = readMessengerPreference(db, userId);

    if (before.preference !== preference) {
      const result = db.query(
        'UPDATE users SET messenger_animal = ? WHERE id = ? AND disabled_at IS NULL'
      ).run(preference, userId);

      if (result.changes !== 1) {
        throw forbidden('Account is not available.');
      }

      audit(
        db,
        actor,
        'messenger.preference',
        userId,
        {
          before: before.preference,
          after: preference,
        },
      );
    }

    return readMessengerPreference(db, userId);
  })();
}
