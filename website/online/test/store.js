import { readFileSync } from 'node:fs';
import { sqlite } from '../database.js';

const open = await sqlite({ wasmBinary: readFileSync(new URL('../sqljs/sql-wasm-browser.wasm', import.meta.url)) });
const schema = readFileSync(new URL('../../server/db/schema.sql', import.meta.url), 'utf8');
/** A new, empty shop. The tests name a file, but this one lives in the memory. */
export const openDatabase = () => { const db = open(); db.exec(schema); return db; };
export const reopen = open;
