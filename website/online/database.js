// The same few functions as server/db/index.js, but on SQLite made for the browser (sql.js) instead of the one in Node.js.
import { day } from '../server/lib/http.js';
import { localTime } from '../server/lib/time.js';
import initSqlJs from './sqljs/sql-wasm-browser.js';

/** `where` says how to find the SQLite program: { locateFile } in the browser, { wasmBinary } in a test. */
export async function sqlite(where) {
  const SQL = await initSqlJs(where);

  return bytes => {
    const file = new SQL.Database(bytes), db = {}; let statements = new Map();
    const start = () => file.run('PRAGMA foreign_keys = ON');
    start();

    // Reading a statement can only fail on a typing mistake. When it fails while it runs, a rule of the database said no.
    function run(sql, args, take) {
      if (args.length === 1 && Array.isArray(args[0])) args = args[0];
      if (!statements.has(sql)) statements.set(sql, file.prepare(sql));
      const s = statements.get(sql);
      try { s.bind(args); return take(s); }
      catch (error) { throw Object.assign(error instanceof Error ? error : new Error(String(error)), { errcode: 19 }); }
      finally { try { s.reset(); } catch { /* the first error is the one that counts */ } }
    }
    db.all = (sql, ...args) => run(sql, args, s => { const rows = []; while (s.step()) rows.push(s.getAsObject()); return rows; });
    db.get = (sql, ...args) => run(sql, args, s => s.step() ? s.getAsObject() : undefined);
    db.run = (sql, ...args) => { run(sql, args, s => { while (s.step()); }); return { changes: file.getRowsModified(), lastInsertRowid: db.get('SELECT last_insert_rowid() id').id }; };
    db.exec = sql => { file.exec(sql); };
    db.tx = fn => {
      db.exec('BEGIN IMMEDIATE');
      try { const value = fn(); db.exec('COMMIT'); return value; }
      catch (error) { try { db.exec('ROLLBACK'); } catch { /* the database has already done it */ } throw error; }
    };

    /** Counts up with every row that is written, so the caller can tell whether anything has changed. */
    db.changes = () => db.get('SELECT total_changes() n').n;
    /** The whole database as one file. sql.js closes it for this and opens it again. */
    db.save = () => { statements = new Map(); const copy = file.export(); start(); return copy; };
    db.close = () => file.close();
    return db;
  };
}

/** The sample sales were counted back from the day this copy was made. This moves everything on to today, by whole days. */
export function toToday(db, madeAt, now = Date.now()) {
  const days = Math.floor((now - Date.parse(madeAt)) / day); if (!(days > 0)) return 0;
  db.tx(() => {
    // The triggers guard orders and stock against changes, and these are changes: they step aside and come back.
    const guards = db.all("SELECT name, sql FROM sqlite_master WHERE type = 'trigger'"), columns = new Map();
    for (const { name } of guards) db.exec(`DROP TRIGGER ${name}`);
    for (const { t, c } of db.all("SELECT m.name t, c.name c FROM sqlite_master m JOIN pragma_table_info(m.name) c WHERE m.type = 'table' AND c.type = 'TEXT'")) columns.set(t, [...columns.get(t) || [], c]);
    for (const [table, all] of columns) {
      const times = all.filter(c => db.get(`SELECT 1 yes FROM ${table} WHERE ${c} GLOB '20[0-9][0-9]-[01][0-9]-[0-3][0-9]T[0-9]*Z' LIMIT 1`));
      if (times.length) db.run(`UPDATE ${table} SET ${times.map(c => `${c} = CASE WHEN ${c} IS NULL THEN NULL ELSE strftime('%FT%H:%M:%fZ', ${c}, '+${days} days') END`).join(', ')}`);
    }
    for (const { id, placed_at } of db.all('SELECT id, placed_at FROM orders')) { const { local_day, local_hour } = localTime(placed_at, db.zone); db.run('UPDATE orders SET local_day = ?, local_hour = ? WHERE id = ?', local_day, local_hour, id); }
    for (const { sql } of guards) db.exec(sql);
  });
  return days;
}
