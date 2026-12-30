import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(
  join(import.meta.dir, '../client/src/screens/Owlery.tsx'),
  'utf8'
);

test('mailbox polling protects active editing and care', () => {
  expect(source).toContain(
    "if (view !== 'mailbox' || pending || feeding || preening) return;"
  );
  expect(source).toContain(
    'if (!active || refreshing) return;'
  );
});

test('mailbox polling refreshes and cleans up', () => {
  expect(source).toContain(
    'window.setInterval(refreshMailbox, 15_000)'
  );
  expect(source).toContain(
    'window.clearInterval(mailboxTimer)'
  );
  expect(source).toContain(
    "window.addEventListener('focus', refreshMailbox)"
  );
  expect(source).toContain(
    "window.removeEventListener('focus', refreshMailbox)"
  );
  expect(source).toContain('active = false;');
});

test('mailbox refresh retains account and view guards', () => {
  expect(source).toContain(
    '[me.id, me.role, view, pending, feeding, preening]'
  );
  expect(source).toContain(
    "active && pageNow.current.view === 'mailbox'"
  );
  expect(source).toContain(
    'active && isRefusal(error)'
  );
});
