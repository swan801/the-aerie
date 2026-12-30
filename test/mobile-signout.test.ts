import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MobileNavigation } from '../client/src/App.tsx';

const props = {
  nav: [],
  path: '/',
  open: true,
  onOpenChange: () => {},
  onNavigate: () => {},
  onSignOut: () => {},
};

test('mobile More menu provides Sign Out', () => {
  const html = renderToStaticMarkup(
    createElement(MobileNavigation, props)
  );
  expect(html).toContain('family-more-signout');
  expect(html).toContain('Sign out');
});

test('closed More menu hides Sign Out', () => {
  const html = renderToStaticMarkup(
    createElement(MobileNavigation, {
      ...props,
      open: false,
    })
  );
  expect(html).not.toContain('family-more-signout');
});

test('guest accounts retain mobile Sign Out access', () => {
  const html = renderToStaticMarkup(
    createElement(MobileNavigation, {
      ...props,
      canOpenProfile: false,
    })
  );
  expect(html).toContain('family-more-signout');
  expect(html).not.toContain('My Profile');
});

test('mobile navigation uses existing sign-out procedure', () => {
  const source = readFileSync(
    join(import.meta.dir, '../client/src/App.tsx'),
    'utf8'
  );
  expect(source).toContain('onSignOut={signOut}');
  expect(source).toContain('onSignOut();');
});
