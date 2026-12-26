import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);

  // Callers do all their reads and writes synchronously under the same lock.
  db.tx = fn => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  };

  try {
    // Avoid WAL side files in synced directories.
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = TRUNCATE;');
    db.tx(() => {
      if (!db.prepare('PRAGMA user_version').get().user_version) db.exec(schema);
    });
  } catch (error) {
    db.close();
    throw error;
  }

  // The history generator repeats the same few statements hundreds of times.
  const statements = new Map();
  for (const method of ['all', 'get', 'run']) {
    db[method] = (sql, ...args) => {
      if (!statements.has(sql)) statements.set(sql, db.prepare(sql));
      if (args.length === 1 && Array.isArray(args[0])) args = args[0];
      return statements.get(sql)[method](...args);
    };
  }
  return db;
}
