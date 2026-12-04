import type { DB } from '../../db.ts';
import type { ExportFile } from '../../module.ts';
import { FEED_IDS, type CalendarFeedId } from './types.ts';

export const WALL_CALENDAR_VISIBILITY_FILE = 'calendar/wall-visibility.json';

export function setWallCalendarVisibility(db: DB, feed: CalendarFeedId, visible: boolean): void {
  if (visible) {
    db.query('DELETE FROM calendar_wall_visibility WHERE feed = ?').run(feed);
  } else {
    db.query('INSERT OR IGNORE INTO calendar_wall_visibility (feed, visible) VALUES (?, 0)').run(feed);
  }
}

export function wallCalendarVisibility(db: DB): Record<CalendarFeedId, boolean> {
  const rows = db.query<{ feed: CalendarFeedId; visible: number }, []>(
    'SELECT feed, visible FROM calendar_wall_visibility',
  ).all();
  return {
    family: rows.find((row) => row.feed === 'family')?.visible !== 0,
    work: rows.find((row) => row.feed === 'work')?.visible !== 0,
  };
}

export function exportWallCalendarVisibility(db: DB): ExportFile[] {
  const visibility = wallCalendarVisibility(db);
  const hidden = FEED_IDS.filter((feed) => !visibility[feed]);
  return hidden.length ? [{ path: WALL_CALENDAR_VISIBILITY_FILE, content: `${JSON.stringify(hidden)}\n` }] : [];
}

export function restoreWallCalendarVisibility(db: DB, files: readonly ExportFile[]): void {
  const file = files.find(({ path }) => path === WALL_CALENDAR_VISIBILITY_FILE);
  if (!file) return;
  const hidden: unknown = JSON.parse(file.content ?? '');
  if (!Array.isArray(hidden) || hidden.some((id) => !FEED_IDS.some((feed) => feed === id))) {
    throw new Error('Invalid wall calendar visibility export');
  }
  for (const feed of FEED_IDS) setWallCalendarVisibility(db, feed, !hidden.includes(feed));
}

export function visibleWallCalendars<T>(
  db: DB,
  rows: readonly T[],
  feedOf: (row: T) => CalendarFeedId,
): T[] {
  const visibility = wallCalendarVisibility(db);
  return rows.filter((row) => visibility[feedOf(row)]);
}

export const WALL_CALENDAR_VISIBILITY_MIGRATION = {
  name: 'calendar/090_wall_visibility.sql',
  sql: `CREATE TABLE calendar_wall_visibility (
    feed TEXT PRIMARY KEY CHECK (feed IN ('${FEED_IDS.join("', '")}')),
    visible INTEGER NOT NULL CHECK (visible IN (0, 1))
  )`,
};
