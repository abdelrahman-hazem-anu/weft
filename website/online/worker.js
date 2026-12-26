// The server of the shop, inside the browser of the visitor. The pages ask it the questions they would ask the real one (see page.js).
import config from '../shop.config.js';
import { createApp } from './app.js';
import { sqlite, toToday } from './database.js';
import * as drawer from './drawer.js';
import made from './made/made.json';
import packed from './made/store.db.gz?url';
import program from './sqljs/sql-wasm-browser.wasm?url';

const from = async url => { const answer = await fetch(url); if (!answer.ok) throw new Error(url + ' ' + answer.status); return new Uint8Array(await answer.arrayBuffer()); };
/** The shop as it was made: the products, and sample sales up to today. */
async function fresh() {
  const bytes = await from(packed); if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;     // some hosts unpack it themselves
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const start = Promise.all([sqlite({ locateFile: () => program }), fresh()]);
start.catch(() => {});     // the first question reports it

let db = null, app, at = { version: 0, token: '' };
async function open(bytes, state) {
  const [sqliteOpen, first] = await start, next = sqliteOpen(bytes || first); next.zone = config.timeZone;
  if (!bytes) toToday(next, made.at);
  db?.close(); db = next; app = createApp({ db, config }); at = state;
}
/** Another tab may have changed the shop since the last question, or started it again. */
async function catchUp() {
  const kept = await drawer.state();
  if (kept?.mark === made.mark) { if (kept.version !== at.version) { const bytes = await drawer.database(); if (bytes) return open(bytes, kept); } }
  else if (kept === undefined && at.version) return open(null, { version: 0, token: '' });
  if (!db) await open(null, { version: 0, token: '' });
}
async function answer({ method, path, body, file }) {
  await catchUp();
  const before = db.changes(), out = app({ method, path, body: file ? new Uint8Array(file) : body ? JSON.parse(body) : {}, token: at.token });
  if (db.changes() !== before || out.token !== at.token) {
    at = { mark: made.mark, version: at.version + 1, token: out.token };
    await drawer.keep(at, db.save(), out.photo);
  }
  return out;
}
async function again() { await drawer.empty(); await open(null, { version: 0, token: '' }); return { status: 200 }; }

// One question at a time, in all tabs together: two of them could otherwise sell the same last piece.
let line = Promise.resolve();
const alone = work => navigator.locks ? navigator.locks.request(config.id + '.shop', work) : line = line.then(work, work);

onmessage = async ({ data: { id, again: restart, photo, ...question } }) => {
  try { postMessage({ id, answer: photo ? { blob: await drawer.photo(photo) } : await alone(restart ? again : () => answer(question)) }); }
  catch (error) { console.error(error); postMessage({ id, failed: true }); }
};
