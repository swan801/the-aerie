import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import type { DB } from '../../db.ts';
import { badRequest, forbidden } from '../../lib/http.ts';
import type { Ctx } from '../../module.ts';
import type { ImmichConfig } from './immich.ts';

export type PhotoSource = { mode: 'off' } | ({ mode: 'own' } & ImmichConfig);
type TestedConnection = { source: Extract<PhotoSource, { mode: 'own' }>; user: string; until: number };
const testedConnections = new WeakMap<DB, TestedConnection>();

export function markTestedConnection(db: DB, user: string, source: TestedConnection['source']): void {
  testedConnections.set(db, { source, user, until: Date.now() + 5 * 60_000 });
}

export function useTestedConnection(db: DB, user: string, source: TestedConnection['source']): void {
  const tested = testedConnections.get(db);
  if (!tested || tested.user !== user || tested.until <= Date.now() || !sameImmichConnection(tested.source, source)) {
    throw badRequest('Test these Immich connection details before saving.');
  }
  testedConnections.delete(db);
}

export function sameImmichConnection(a: ImmichConfig, b: ImmichConfig | null): boolean {
  return a.base === b?.base && a.key === b.key;
}

function settingsPath(db: DB): string {
  return `${db.filename}.immich.json`;
}

export function photoSource(db?: DB): PhotoSource | null {
  if (!db || db.filename === ':memory:') return null;
  try {
    const value = JSON.parse(readFileSync(settingsPath(db), 'utf8')) as PhotoSource;
    return value.mode === 'own' || value.mode === 'off' ? value : { mode: 'off' };
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? null : { mode: 'off' };
  }
}

export function savePhotoSource(db: DB, source: PhotoSource): void {
  if (db.filename === ':memory:') throw badRequest('A persistent installation is required to save photo settings.');
  const path = settingsPath(db);
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, JSON.stringify(source), { mode: 0o600, flag: 'wx' });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function requirePhotoSetupAdmin(ctx: Ctx): string {
  if (ctx.actor.kind !== 'user' || ctx.actor.user.role !== 'admin' || ctx.actor.via) {
    throw forbidden('Photo settings are available to the household administrator.');
  }
  return ctx.actor.user.id;
}

export function parsePhotoSource(body: unknown): PhotoSource {
  if (!body || typeof body !== 'object' || !('mode' in body)) throw badRequest('Choose a photo source.');
  if (body.mode === 'off') return { mode: 'off' };
  if (body.mode !== 'own' || !('url' in body) || !('key' in body) ||
      typeof body.url !== 'string' || typeof body.key !== 'string') throw badRequest('Enter the Immich server URL and API key.');
  const key = body.key.trim();
  if (!/^[\x21-\x7e]{1,512}$/.test(key) || body.url.length > 2048) {
    throw badRequest('Enter a valid Immich server URL and API key.');
  }
  let url: URL;
  try {
    url = new URL(body.url.trim());
  } catch {
    throw badRequest('Enter a valid Immich server URL.');
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const [first, second] = isIPv4(host) ? host.split('.').map(Number) : [];
  const privateIpv4 = first === 10 || first === 127 || (first === 192 && second === 168) ||
    (first === 172 && second !== undefined && second >= 16 && second <= 31);
  const local = privateIpv4 || host === 'localhost' || host === '[::1]' || host.endsWith('.local');
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) ||
      url.username || url.password || url.search || url.hash ||
      !/^\/(?:api\/?|)$/.test(url.pathname) || host === 'metadata.google.internal' ||
      host.startsWith('169.254.') || host === '0.0.0.0') {
    throw badRequest('Use an HTTPS Immich URL or an HTTP address on your local network.');
  }
  return { mode: 'own', base: `${url.origin}/api`, key };
}
