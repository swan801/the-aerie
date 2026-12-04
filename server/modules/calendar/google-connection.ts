import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { DB } from '../../db.ts';
import { forbidden } from '../../lib/http.ts';
import type { Ctx } from '../../module.ts';
import { GOOGLE_CALENDAR_AUTH_URL, READONLY_SCOPE } from './google.ts';

export const GOOGLE_CALLBACK = '/api/m/calendar/google/callback';
const REDIRECT_URI = `http://localhost:7780${GOOGLE_CALLBACK}`;
const PENDING_MS = 10 * 60_000;

export const GOOGLE_CONNECTION_MIGRATION = {
  name: 'calendar/091_google_connection.sql',
  sql: 'CREATE TABLE calendar_google_connection (id INTEGER PRIMARY KEY CHECK (id = 1), token TEXT NOT NULL)',
};

export function webCalendarClient() {
  const clientId = process.env.BURROW_CAL_WEB_CLIENT_ID?.trim();
  const clientSecret = process.env.BURROW_CAL_WEB_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function tokenKey(secret: string) {
  return createHash('sha256').update('The Aerie calendar token\0').update(secret).digest();
}

export function connectedCalendarToken(db: DB, clientSecret: string): string | null {
  const token = db.query<{ token: string }, []>('SELECT token FROM calendar_google_connection WHERE id = 1').get()?.token;
  if (!token) return null;
  try {
    const sealed = Buffer.from(token, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', tokenKey(clientSecret), sealed.subarray(0, 12));
    decipher.setAuthTag(sealed.subarray(12, 28));
    return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function saveCalendarToken(db: DB, token: string, clientSecret: string): void {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', tokenKey(clientSecret), iv);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const sealed = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
  db.query(`INSERT INTO calendar_google_connection (id, token) VALUES (1, ?)
    ON CONFLICT(id) DO UPDATE SET token = excluded.token`).run(sealed);
}

type Pending = { state: string; verifier: string; user: string; cookie: string; expires: number };
const pending = new WeakMap<DB, Pending>();

function browserSession(ctx: Ctx) {
  const cookie = ctx.req.headers.get('cookie');
  if (ctx.actor.kind !== 'user' || ctx.actor.user.role !== 'admin' || ctx.actor.via || !cookie) {
    throw forbidden('Sign in as the household administrator to connect Google Calendar.');
  }
  return { user: ctx.actor.user.id, cookie: createHash('sha256').update(cookie).digest('hex') };
}

export function beginCalendarConnection(ctx: Ctx, client: NonNullable<ReturnType<typeof webCalendarClient>>) {
  const session = browserSession(ctx);
  if (ctx.url.origin !== new URL(REDIRECT_URI).origin) {
    throw forbidden('Open The Aerie at http://localhost:7780 to connect Google Calendar.');
  }
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  pending.set(ctx.db, { ...session, state, verifier, expires: Date.now() + PENDING_MS });
  const url = new URL(GOOGLE_CALENDAR_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: client.clientId, redirect_uri: REDIRECT_URI, response_type: 'code',
    scope: READONLY_SCOPE, access_type: 'offline', prompt: 'consent', state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), 'code_challenge_method': 'S256',
  }).toString();
  return url.toString();
}

export function consumeCalendarConnection(ctx: Ctx) {
  const session = browserSession(ctx);
  const entry = pending.get(ctx.db);
  if (!entry || entry.expires <= Date.now() || entry.user !== session.user || entry.cookie !== session.cookie
    || ctx.url.origin !== new URL(REDIRECT_URI).origin || ctx.url.searchParams.get('state') !== entry.state) return null;
  pending.delete(ctx.db);
  const code = ctx.url.searchParams.get('code');
  return code ? { code, verifier: entry.verifier, redirectUri: REDIRECT_URI } : null;
}
