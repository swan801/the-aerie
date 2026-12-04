import { createApp } from '../../server/app.ts';
import { openDb, type DB } from '../../server/db.ts';

/** Owns a suite's SQLite handles until its temporary directory is removed. */
export function databaseHandles() {
  const handles: DB[] = [];
  return {
    createApp(...args: Parameters<typeof createApp>) {
      const app = createApp(...args);
      handles.push(app.db);
      return app;
    },
    openDb(...args: Parameters<typeof openDb>) {
      const db = openDb(...args);
      handles.push(db);
      return db;
    },
    closeDatabases() {
      for (const db of handles.splice(0)) db.close();
    },
  };
}
