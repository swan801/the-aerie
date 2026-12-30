import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { canEditMyMessenger } from '../client/src/screens/Profile.tsx';
import { MESSENGER_CHOICES } from '../branding.ts';

const admin = {
  id: 'administrator',
  role: 'admin' as const,
};

const member = {
  id: 'member',
  role: 'member' as const,
};

const guest = {
  id: 'guest',
  role: 'guest' as const,
};

function source(path: string) {
  return readFileSync(
    new URL(`../client/src/${path}`, import.meta.url),
    'utf8',
  );
}

test('administrator can edit their own messenger', () => {
  expect(canEditMyMessenger(admin, admin.id)).toBe(true);
});

test('member can edit their own messenger', () => {
  expect(canEditMyMessenger(member, member.id)).toBe(true);
});

test('administrator cannot edit another personal messenger', () => {
  expect(canEditMyMessenger(admin, member.id)).toBe(false);
});

test('member cannot edit another personal messenger', () => {
  expect(canEditMyMessenger(member, admin.id)).toBe(false);
});

test('guest cannot edit a personal messenger', () => {
  expect(canEditMyMessenger(guest, guest.id)).toBe(false);
});

test('impersonated administrator cannot edit preferences', () => {
  expect(
    canEditMyMessenger(admin, admin.id, true)
  ).toBe(false);
});

test('impersonated member cannot edit preferences', () => {
  expect(
    canEditMyMessenger(member, member.id, true)
  ).toBe(false);
});

test('profile applies ownership gate and preserves portrait', () => {
  const profile = source('screens/Profile.tsx');

  expect(profile).toContain(
    'canEditMyMessenger(me, person.id, seenAs)'
  );

  expect(profile).toContain('<MyMessenger');
  expect(profile).toContain('key={me.id}');
  expect(profile).toContain('portrait={owl?.portrait ?? 1}');
});

test('App passes impersonation status to profile', () => {
  const app = source('App.tsx');

  const profile = app.match(/<Profile\b[\s\S]*?\/>/)?.[0];

  expect(profile).toBeDefined();
  expect(profile).toContain('seenAs={!!impersonating}');
});

test('all ten animals and household inheritance are offered', () => {
  const component = source('screens/MyMessenger.tsx');

  expect(MESSENGER_CHOICES).toHaveLength(10);
  expect(component).toContain('MESSENGER_CHOICES.map');
  expect(component).toContain('Use Household Default');
  expect(component).toContain('select(null)');
  expect(component).toContain('choice ?? settings.householdDefault');
  expect(component).toContain('<MessengerArtwork');
  expect(component).toContain('messengerWords(effective)');
});

test('client reads and saves personal preferences', () => {
  const api = source('api.ts');
  const component = source('screens/MyMessenger.tsx');

  expect(api).toContain(
    "call<MessengerPreference>('/api/me/messenger')"
  );

  expect(api).toContain('saveMyMessenger:');
  expect(api).toContain('JSON.stringify({ preference })');

  expect(component).toContain('api.myMessenger()');
  expect(component).toContain('api.saveMyMessenger(choice)');
  expect(component).toContain('disabled={saving || !dirty}');
  expect(component).toContain('pending.current');
});

test('selection controls retain accessible native radio inputs', () => {
  const component = source('screens/MyMessenger.tsx');
  const css = source('app.css');

  expect(component).toContain('<fieldset');
  expect(component).toContain('<legend>');
  expect(component).toContain('type="radio"');
  expect(component).toContain('aria-live="polite"');
  expect(component).toContain('role="alert"');

  expect(css).toContain('.aerie-messenger-choice:focus-within');
  expect(css).toContain('min-height: 116px');
  expect(css).toContain('accent-color: var(--accent)');
});
