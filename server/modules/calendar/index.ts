/**
 * THE CALENDAR — a read-only mirror of two Google calendars.
 *
 * Machine id `calendar`, family name "The Calendar". Two feeds: `family` (the
 * shared house calendar) and `work` (Alex's business primary, bound to one
 * person, whom the family calls Dad). Work titles are shown as they are — the
 * decision was that a redacted 'Busy' block is less useful to a family than the
 * truth, and the pill is the only place the distinction matters.
 *
 * THE SHAPE OF THIS MODULE, against the house rule that shared content carries
 * per-person interaction: the mirror has NO per-person interaction. Its two
 * feeds only read (`google.ts`), and both mirror tables are named in
 * `NOT_IN_THE_EXPORT` — the mirror is transient by construction, and a durable
 * copy of Alex's work day committed to a git repository nightly would be a
 * genuine harm rather than a durability win.
 *
 * The one write, on Alex's decision of 2026-11-22 (run ISA
 * wall-kit F7): the kitchen wall adds events to the FAMILY
 * calendar through a third key on a wall-only Google account, and only
 * `write/writer.ts` sends it. Which events the wall added is kept by id alone
 * (`wall-events.ts`), the only durable calendar rows, and the only export file
 * besides the countdowns'. The work calendar is never written to.
 *
 * THE SEAMS (run ISA wall-kit, foundation A-R1). Countdowns
 * (`countdowns.ts`), the week (`week.ts`) and the wall's own adds
 * (`wall-events.ts`, `write/`) are lane stubs, each off until its lane sets
 * `READY` (`server/lib/lane-seams.ts`). Off, they add no migration, route,
 * panel field, wall route or export file, and everything above holds as
 * written. The mirror tables stay out of the export whatever the lanes do: the
 * only calendar files an export may ever hold are the ones those lanes name.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { audit } from '../../audit.ts';
import { refusePatHouseToken } from '../../lib/pat.ts';
import { actorPerson, getUser } from '../../actor.ts';
import type { DB } from '../../db.ts';
import { badRequest, forbidden, notFound } from '../../lib/http.ts';
import { laneFiles, laneList, unclaimedFiles, withLaneFields } from '../../lib/lane-seams.ts';
import type { TextNormalization } from '../../lib/text.ts';
import type { BurrowModule, Ctx, ExportFile, RestorePeople, ViewCtx } from '../../module.ts';
import * as countdowns from './countdowns.ts';
import * as wallEvents from './wall-events.ts';
import * as wallWrite from './write/index.ts';
import { ensureFeeds, feedRow, viewFeed } from './feeds.ts';
import { startCalendar, syncFeed } from './sync.ts';
import { dayOf, daySpan, instantOf, offsetAt, shiftDay, tz } from './time.ts';
import { rid } from '../../lib/ids.ts';
import { FEED_IDS, type CalendarFeed, type CalendarFeedId } from './types.ts';
import {
  MAX_RANGE_DAYS,
  dayView,
  rangeView,
  sortEvents,
  stateView,
  toEvent,
  todayView,
  validDay,
} from './view.ts';
import { calendarPanelApi } from './wall.ts';
import { exchangeCalendarCode } from './google.ts';
import {
  beginCalendarConnection, connectedCalendarToken, consumeCalendarConnection,
  GOOGLE_CONNECTION_MIGRATION, saveCalendarToken, webCalendarClient,
} from './google-connection.ts';
import {
  exportWallCalendarVisibility, restoreWallCalendarVisibility, setWallCalendarVisibility,
  wallCalendarVisibility, WALL_CALENDAR_VISIBILITY_FILE, WALL_CALENDAR_VISIBILITY_MIGRATION,
} from './wall-calendar-visibility.ts';
import { demoCalendarEventRecords, isCalendarDemo } from '../../demo/index.ts';
import type { CalendarEvent, CalendarEventType } from './types.ts';

const LOCAL_EVENTS_FILE = 'calendar/local-events.json';

export { STALE_AFTER_MS } from './feeds.ts';
export { MAX_RANGE_DAYS } from './view.ts';

function feedIdOf(value: string | undefined): CalendarFeedId {
  const id = FEED_IDS.find((feed) => feed === value);
  if (!id) throw notFound('no such calendar feed');
  return id;
}

/** The moment a request is answered. One read, so a handler cannot disagree with itself. */
function nowMs(): number {
  return Date.now();
}

function feedView(db: DB, id: CalendarFeedId, at: number): CalendarFeed {
  const row = feedRow(db, id);
  if (!row) throw notFound('no such calendar feed');
  return viewFeed(db, row, at);
}

function mergeDemoEvents<T extends { events: CalendarEvent[] }>(
  db: DB,
  view: T,
  from: string,
  to: string,
  at = Date.now(),
): T {
  if (!isCalendarDemo(db)) return view;
  const zone = tz();
  const existingIds = new Set(view.events.map((e) => e.id));
  const demoEvents = demoCalendarEventRecords(at, zone)
    .map((row) => toEvent(row, zone))
    .filter((event) => !existingIds.has(event.id) && event.days.some((d) => d >= from && d <= to));
  if (demoEvents.length === 0) return view;
  return { ...view, events: sortEvents([...view.events, ...demoEvents]) };
}

function rangeHandler(ctx: Ctx) {
  const at = nowMs();
  const from = validDay(ctx.url.searchParams.get('from') ?? undefined, 'from');
  const to = validDay(ctx.url.searchParams.get('to') ?? undefined, 'to');
  if (to < from) throw badRequest('from must not be after to');
  const span = daySpan(from, to);
  if (span > MAX_RANGE_DAYS) {
    throw badRequest(`that is ${span} days; ask for ${MAX_RANGE_DAYS} or fewer`);
  }
  return mergeDemoEvents(ctx.db, rangeView(ctx.db, from, to, at, actorPerson(ctx.actor)), from, to, at);
}

function canAddLocalEvent(ctx: Ctx): string {
  if (ctx.actor.kind !== 'user') throw forbidden('sign in to add a family event');
  const user = getUser(ctx.db, ctx.actor.user.id);
  if (!user || user.disabled_at || user.role === 'guest' || (user.role !== 'admin' && !user.homework_manager)) throw forbidden('family event editing is not enabled for this person');
  return user.id;
}

const EVENT_TYPES = new Set<CalendarEventType>(['family', 'homework', 'school', 'appointment', 'doctor', 'birthday', 'other']);

function localEventType(value: unknown): CalendarEventType {
  if (typeof value !== 'string' || !EVENT_TYPES.has(value as CalendarEventType)) throw badRequest('event type is not valid');
  return value as CalendarEventType;
}

function localEventAudience(ctx: Ctx, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw badRequest('event audience is not valid');
  // guests: already filters guests: only active family members can be an audience
  const person = ctx.db.query<{ id: string }, [string]>(
    "SELECT id FROM users WHERE id = ? AND role <> 'guest' AND disabled_at IS NULL",
  ).get(value);
  if (!person) throw badRequest('event audience is not a household member');
  return person.id;
}

function localEventShared(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== 'boolean') throw badRequest('event sharing is not valid');
  return value;
}

function localEventId(ctx: Ctx): string {
  const id = ctx.params.id ?? '';
  if (!/^[a-z0-9_-]+$/.test(id)) throw notFound('no such family event');
  return id;
}

function localEventRow(ctx: Ctx) {
  const row = ctx.db.query<{ id: string; title: string; event_type: CalendarEventType; audience_id: string | null; shared: number; all_day: number; start_at: number | null; end_at: number | null; start_date: string | null; end_date: string | null }, [string, string | null]>(
    'SELECT id, title, event_type, audience_id, shared, all_day, start_at, end_at, start_date, end_date FROM calendar_local_events WHERE id = ? AND (shared = 1 OR created_by = ?)',
  ).get(localEventId(ctx), actorPerson(ctx.actor));
  if (!row) throw notFound('no such family event');
  return {
    id: row.id,
    title: row.title,
    event_type: row.event_type,
    audience_id: row.audience_id,
    shared: row.shared === 1,
    all_day: row.all_day === 1,
    start_date: row.start_date,
    start: row.start_at === null ? undefined : new Date(row.start_at).toISOString(),
    end: row.end_at === null ? undefined : new Date(row.end_at).toISOString(),
  };
}

// datetime-local has no offset. Interpret it on the household clock even
// when the server runs in UTC. Explicit ISO offsets still denote instants.
function localEventTime(value: unknown): number {
  const match = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) throw badRequest('Enter a valid date and time.');
  const day = validDay(match[1], 'event date');
  if (match[3]) {
    const ms = Date.parse(match[0]);
    if (!Number.isFinite(ms)) throw badRequest('Invalid time offset.');
    return ms;
  }
  const ms = instantOf(day, match[2]);
  if (ms + offsetAt(ms) !== Date.parse(match[0] + 'Z')) {
    throw badRequest('That time does not exist on the household clock. Choose another time.');
  }
  return ms;
}

function localEventTimes(input: Record<string, unknown>) {
  const start = localEventTime(input.start);
  const end = localEventTime(input.end);
  if (end < start) throw badRequest('The end must be at or after the start.');
  return { start, end };
}

async function editLocalEvent(ctx: Ctx) {
  refusePatHouseToken(ctx);
  canAddLocalEvent(ctx);
  const body = await ctx.body();
  canAddLocalEvent(ctx);
  const existing = localEventRow(ctx);
  const { id } = existing;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('an event is required');
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 120) throw badRequest('event title is required (up to 120 characters)');
  const eventType = localEventType(input.event_type ?? 'family');
  const audienceId = localEventAudience(ctx, input.audience_id);
  const shared = input.shared === undefined ? existing.shared : localEventShared(input.shared);
  const allDay = input.all_day === true;
  if (allDay) {
    const startDate = validDay(input.start_date, 'date');
    ctx.db.query('UPDATE calendar_local_events SET title = ?, event_type = ?, audience_id = ?, shared = ?, all_day = 1, start_at = NULL, end_at = NULL, start_date = ?, end_date = ? WHERE id = ?')
      .run(title, eventType, audienceId, shared ? 1 : 0, startDate, shiftDay(startDate, 1), id);
  } else {
    const { start, end } = localEventTimes(input);
    ctx.db.query('UPDATE calendar_local_events SET title = ?, event_type = ?, audience_id = ?, shared = ?, all_day = 0, start_at = ?, end_at = ?, start_date = NULL, end_date = NULL WHERE id = ?')
      .run(title, eventType, audienceId, shared ? 1 : 0, start, end, id);
  }
  audit(ctx.db, ctx.actor, 'calendar.local.edit', id, { all_day: allDay });
  return { id: `family:${id}`, ok: true };
}

function removeLocalEvent(ctx: Ctx) {
  refusePatHouseToken(ctx);
  canAddLocalEvent(ctx);
  const { id } = localEventRow(ctx);
  const result = ctx.db.query('DELETE FROM calendar_local_events WHERE id = ?').run(id);
  if (!result.changes) throw notFound('no such family event');
  audit(ctx.db, ctx.actor, 'calendar.local.remove', id, {});
  return { ok: true };
}

async function addLocalEvent(ctx: Ctx) {
  refusePatHouseToken(ctx);
  canAddLocalEvent(ctx);
  const body = await ctx.body();
  const createdBy = canAddLocalEvent(ctx);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('an event is required');
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 120) throw badRequest('event title is required (up to 120 characters)');
  const eventType = localEventType(input.event_type ?? 'family');
  const audienceId = localEventAudience(ctx, input.audience_id);
  const shared = localEventShared(input.shared);
  const allDay = input.all_day === true;
  const id = rid('local');
  if (allDay) {
    const startDate = validDay(input.start_date, 'date');
    const endDate = shiftDay(startDate, 1);
    ctx.db.query('INSERT INTO calendar_local_events (id,title,event_type,audience_id,shared,all_day,start_date,end_date,created_by,created_at) VALUES (?,?,?,?,?,1,?,?,?,?)')
      .run(id, title, eventType, audienceId, shared ? 1 : 0, startDate, endDate, createdBy, new Date().toISOString());
  } else {
    const { start, end } = localEventTimes(input);
    ctx.db.query('INSERT INTO calendar_local_events (id,title,event_type,audience_id,shared,all_day,start_at,end_at,created_by,created_at) VALUES (?,?,?,?,?,0,?,?,?,?)')
      .run(id, title, eventType, audienceId, shared ? 1 : 0, start, end, createdBy, new Date().toISOString());
  }
  audit(ctx.db, ctx.actor, 'calendar.local.add', id, { all_day: allDay });
  return { id: `family:${id}`, ok: true };
}

/**
 * Pause is not a soft switch: it CLEARS the feed's events.
 *
 * A paused feed that kept showing yesterday's mirror would be the stale-pill
 * failure with no pill to warn about it, so pausing empties the mirror and
 * every surface honestly reports that it does not know.
 */
function pauseFeed(ctx: Ctx) {
  const at = nowMs();
  const id = feedIdOf(ctx.params.id);
  ensureFeeds(ctx.db, at);
  const stamp = new Date(at).toISOString();
  ctx.db.transaction(() => {
    ctx.db.query('DELETE FROM calendar_events WHERE feed_id = ?').run(id);
    ctx.db.query(
      `UPDATE calendar_feeds
          SET state = 'paused', paused_at = ?, last_synced_at = NULL,
              attempts = 0, next_attempt_at = NULL, updated_at = ?
        WHERE id = ?`,
    ).run(stamp, stamp, id);
    audit(ctx.db, ctx.actor, 'calendar.feed.pause', id, { feed: id });
  }).immediate();
  return feedView(ctx.db, id, at);
}

async function resumeFeed(ctx: Ctx) {
  const at = nowMs();
  const id = feedIdOf(ctx.params.id);
  ensureFeeds(ctx.db, at);
  const stamp = new Date(at).toISOString();
  ctx.db.transaction(() => {
    ctx.db.query(
      `UPDATE calendar_feeds
          SET state = 'not_connected', paused_at = NULL, last_error = NULL,
              attempts = 0, next_attempt_at = NULL, updated_at = ?
        WHERE id = ?`,
    ).run(stamp, id);
    audit(ctx.db, ctx.actor, 'calendar.feed.resume', id, { feed: id });
  }).immediate();
  await syncFeed(ctx.db, id, at);
  return feedView(ctx.db, id, nowMs());
}

async function syncNow(ctx: Ctx) {
  const at = nowMs();
  const id = feedIdOf(ctx.params.id);
  ensureFeeds(ctx.db, at);
  audit(ctx.db, ctx.actor, 'calendar.feed.sync', id, { feed: id });
  // A paused feed is not woken by a sync — pause is the Keeper's word, and
  // `syncFeed` says so rather than quietly overriding it.
  await syncFeed(ctx.db, id, at);
  return feedView(ctx.db, id, nowMs());
}

/**
 * Home widget and wall panel are THE SAME BUILDER as `/today`.
 *
 * Three callers, one function: the panel in the kitchen cannot drift from the
 * phone in a pocket, because there is no second implementation to drift.
 */
function todayFor(ctx: ViewCtx) {
  const at = ctx.today.getTime();
  const day = dayOf(at, tz());
  return mergeDemoEvents(ctx.db, dayView(ctx.db, day, at, ctx.userId), day, day, at);
}

/**
 * The wall panel: the same day as the widget and `/today`, plus the fields
 * only the kitchen wall reads. Each is a lane's, and with every lane off the
 * panel is `todayFor` to the byte.
 */
function panelFor(ctx: ViewCtx) {
  const today = todayFor(ctx);
  const visibility = wallCalendarVisibility(ctx.db);
  return withLaneFields({
    ...today,
    events: today.events.filter((event) => visibility[event.feed]),
    pill: visibility.work ? today.pill : null,
  }, [
    ['countdowns', countdowns, () => countdowns.panelCountdowns(ctx)],
    ['adds', wallWrite, () => wallWrite.panelAdds(ctx)],
    ['voice_add', wallWrite, () => wallWrite.panelVoiceAdd(ctx)],
  ]);
}

/**
 * The mirror is never written: it is Google's, and Google still has it. The
 * only files are the lanes' own (the wall's events by id, the countdowns), and
 * a house with none of those rows writes none, so no `calendar/` folder.
 */
function exportCalendar(db: DB, text?: TextNormalization): ExportFile[] {
  // guests: export/restore/migration: durable event references use canonical account names
  const events = db.query<{ id: string; title: string; all_day: number; start_at: number | null; end_at: number | null; start_date: string | null; end_date: string | null; created_by: string; created_at: string; event_type: CalendarEventType; audience_id: string | null; shared: number; creator_name: string; audience_name: string | null }, []>(
    'SELECT e.*, creator.name AS creator_name, audience.name AS audience_name FROM calendar_local_events e JOIN users creator ON creator.id = e.created_by LEFT JOIN users audience ON audience.id = e.audience_id ORDER BY e.id',
  ).all().map(({ creator_name, audience_name, ...event }) => ({ ...event, created_by: creator_name, audience_id: audience_name }));
  return [
    ...(events.length ? [{ path: LOCAL_EVENTS_FILE, content: `${JSON.stringify({ version: 1, events })}\n` }] : []),
    ...(wallEvents.READY ? wallEvents.exportWallEvents(db, text) : []),
    ...(countdowns.READY ? countdowns.exportCountdowns(db, text) : []),
    ...exportWallCalendarVisibility(db),
  ];
}

/**
 * The calendar's one restore: each lane reads exactly the files it names,
 * inside one transaction, and a file no lane names is refused.
 */
function restoreCalendar(db: DB, files: readonly ExportFile[], people: RestorePeople, text: TextNormalization): void {
  const local = files.find(({ path }) => path === LOCAL_EVENTS_FILE);
  const events = laneFiles(files, wallEvents, wallEvents.FILES);
  const counts = laneFiles(files, countdowns, countdowns.FILES);
  const visibility = files.filter(({ path }) => path === WALL_CALENDAR_VISIBILITY_FILE);
  const unknown = unclaimedFiles(files, [events, counts, visibility, local ? [local] : []]);
  if (unknown.length) throw new Error(`calendar export holds files no reader knows: ${unknown.map(({ path }) => path).join(', ')}`);
  db.transaction(() => {
    if (wallEvents.READY) wallEvents.restoreWallEvents(db, events, people, text);
    if (countdowns.READY) countdowns.restoreCountdowns(db, counts, people, text);
    restoreWallCalendarVisibility(db, visibility);
    if (local) {
      if (typeof local.content !== 'string') throw new Error(`${LOCAL_EVENTS_FILE} is not a plain file`);
      const parsed = JSON.parse(local.content) as { version?: number; events?: Array<Record<string, unknown>> };
      if (parsed.version !== 1 || !Array.isArray(parsed.events)) throw new Error(`${LOCAL_EVENTS_FILE} is malformed`);
      for (const event of parsed.events) {
        const by = people.byName(event.created_by);
        if (!by || typeof event.id !== 'string' || typeof event.title !== 'string') throw new Error(`${LOCAL_EVENTS_FILE} names an unknown person or event`);
        const eventType = EVENT_TYPES.has(event.event_type as CalendarEventType) ? event.event_type as CalendarEventType : 'family';
        const audienceId = typeof event.audience_id === 'string' ? people.byName(event.audience_id) ?? null : null;
        db.query('INSERT OR REPLACE INTO calendar_local_events (id,title,event_type,audience_id,shared,all_day,start_at,end_at,start_date,end_date,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(event.id, event.title, eventType, audienceId, event.shared === false || Number(event.shared) === 0 ? 0 : 1, Number(event.all_day), event.start_at == null ? null : Number(event.start_at), event.end_at == null ? null : Number(event.end_at), typeof event.start_date === 'string' ? event.start_date : null, typeof event.end_date === 'string' ? event.end_date : null, by, typeof event.created_at === 'string' ? event.created_at : new Date().toISOString());
      }
    }
  })();
}

export const calendar: BurrowModule = {
  id: 'calendar',
  title: 'The Calendar',
  nav: { label: 'The Calendar', glyph: '🗓', href: '/calendar', order: 18 },
  migrations: [
    {
      name: 'calendar/001_schema.sql',
      sql: readFileSync(join(import.meta.dir, 'schema.sql'), 'utf8'),
    },
    {
      // Keep the original dependency order. Slot 002 belongs to wall events.
      name: 'calendar/007_local_events.sql',
      previousName: 'calendar/002_local_events.sql',
      sql: readFileSync(join(import.meta.dir, 'local-events.sql'), 'utf8'),
    },
    {
      name: 'calendar/004_local_event_metadata.sql',
      sql: readFileSync(join(import.meta.dir, '004_local_event_metadata.sql'), 'utf8'),
    },
    {
      name: 'calendar/005_local_event_sharing.sql',
      sql: readFileSync(join(import.meta.dir, '005_local_event_sharing.sql'), 'utf8'),
    },
    {
      name: 'calendar/006_doctor_event_type.sql',
      sql: readFileSync(join(import.meta.dir, '006_doctor_event_type.sql'), 'utf8'),
    },
    ...laneList(wallEvents, wallEvents.MIGRATIONS),
    ...laneList(countdowns, countdowns.MIGRATIONS),
    WALL_CALENDAR_VISIBILITY_MIGRATION,
    GOOGLE_CONNECTION_MIGRATION,
  ],
  routes: [
    { method: 'GET', path: '/state', scope: 'calendar:read', handler: (ctx) => stateView(ctx.db, nowMs(), { viewerId: actorPerson(ctx.actor) }) },
    { method: 'GET', path: '/events', scope: 'calendar:read', handler: rangeHandler },
    { method: 'POST', path: '/local-events', scope: 'calendar:write', handler: addLocalEvent },
    { method: 'GET', path: '/local-events/:id', scope: 'calendar:read', handler: (ctx) => localEventRow(ctx) },
    { method: 'PATCH', path: '/local-events/:id', scope: 'calendar:write', handler: editLocalEvent },
    { method: 'DELETE', path: '/local-events/:id', scope: 'calendar:write', handler: removeLocalEvent },
    { method: 'GET', path: '/today', scope: 'calendar:read', handler: (ctx) => {
      const at = nowMs();
      const day = dayOf(at, tz());
      return mergeDemoEvents(ctx.db, todayView(ctx.db, at, actorPerson(ctx.actor)), day, day, at);
    } },
    {
      method: 'GET',
      path: '/keeper',
      scope: 'calendar:read',
      admin: true,
      handler: (ctx) => stateView(ctx.db, nowMs(), { keeper: true }),
    },
    { method: 'POST', path: '/feeds/:id/pause', scope: 'calendar:write', admin: true, handler: pauseFeed },
    { method: 'POST', path: '/feeds/:id/resume', scope: 'calendar:write', admin: true, handler: resumeFeed },
    { method: 'POST', path: '/feeds/:id/sync', scope: 'calendar:write', admin: true, handler: syncNow },
    { method: 'GET', path: '/wall-visibility', scope: 'calendar:read', admin: true, handler: (ctx) => wallCalendarVisibility(ctx.db) },
    {
      method: 'GET', path: '/google/status', scope: 'calendar:read', admin: true,
      handler: (ctx) => {
        const client = webCalendarClient();
        const connected = !!client && !!connectedCalendarToken(ctx.db, client.clientSecret);
        const available = !!client && ctx.url.origin === 'http://localhost:7780'
          && !process.env.BURROW_CAL_FAMILY_REFRESH_TOKEN?.trim() && !process.env.BURROW_CAL_FAMILY_CALENDAR_ID?.trim();
        return { available, connected };
      },
    },
    {
      method: 'POST', path: '/google/start', scope: 'calendar:write', admin: true,
      handler: (ctx) => {
        const client = webCalendarClient();
        if (!client || process.env.BURROW_CAL_FAMILY_REFRESH_TOKEN?.trim() || process.env.BURROW_CAL_FAMILY_CALENDAR_ID?.trim()) {
          throw badRequest('An in-app Google Calendar connection is not available.');
        }
        if (connectedCalendarToken(ctx.db, client.clientSecret)) throw badRequest('Google Calendar is already connected.');
        const url = beginCalendarConnection(ctx, client);
        audit(ctx.db, ctx.actor, 'calendar.google.start', 'family', {});
        return { url };
      },
    },
    {
      method: 'GET', path: '/google/callback', scope: 'calendar:write', admin: true,
      handler: async (ctx) => {
        const redirect = (result: string) => new Response(null, { status: 303, headers: {
          location: `/calendar/keeper?google=${result}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer',
        } });
        const client = webCalendarClient();
        const request = consumeCalendarConnection(ctx);
        if (!request || !client) return redirect('failed');
        try {
          const token = await exchangeCalendarCode(client, request.code, request.verifier, request.redirectUri);
          ctx.db.transaction(() => {
            if (connectedCalendarToken(ctx.db, client.clientSecret)) throw badRequest('Google Calendar is already connected.');
            saveCalendarToken(ctx.db, token, client.clientSecret);
            audit(ctx.db, ctx.actor, 'calendar.google.connect', 'family', {});
          })();
        } catch {
          return redirect('failed');
        }
        ensureFeeds(ctx.db, nowMs());
        const outcome = await syncFeed(ctx.db, 'family', nowMs());
        return redirect(outcome.result === 'synced' ? 'connected' : 'pending');
      },
    },
    {
      method: 'PUT', path: '/wall-visibility/:id', scope: 'calendar:write', admin: true,
      handler: async (ctx) => {
        const id = feedIdOf(ctx.params.id);
        const body = await ctx.body();
        if (!body || typeof body !== 'object' || !('visible' in body) || typeof body.visible !== 'boolean') {
          throw badRequest('Choose whether to show this calendar on the wall.');
        }
        const visible = body.visible;
        ctx.db.transaction(() => {
          setWallCalendarVisibility(ctx.db, id, visible);
          audit(ctx.db, ctx.actor, 'calendar.wall.visibility', id, { visible });
        })();
        return wallCalendarVisibility(ctx.db);
      },
    },
    ...laneList(countdowns, countdowns.ROUTES),
    ...laneList(wallWrite, wallWrite.ROUTES),
  ],
  widget: todayFor,
  panel: panelFor,
  /** The kitchen wall's month behind THE DAY, then the lanes' wall routes (`wall.ts`); LAN only. */
  panelApi: calendarPanelApi,
  exportContent: exportCalendar,
  restore: restoreCalendar,
  start: (db: DB) => startCalendar(db),
};
