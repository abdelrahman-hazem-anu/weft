// Where this browser keeps the visitor's own copy of the shop (IndexedDB). All free copies stand at one address,
// so each shop has a drawer with its own name.
import config from '../shop.config.js';

let open, broken = false;
const wait = request => new Promise((done, failed) => { request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error); });
function drawer() {
  return open ??= new Promise((done, failed) => {
    const ask = indexedDB.open(config.id, 1);
    ask.onupgradeneeded = () => { ask.result.createObjectStore('shop'); ask.result.createObjectStore('photos'); };
    ask.onsuccess = () => { ask.result.onversionchange = () => ask.result.close(); done(ask.result); };
    ask.onerror = () => failed(ask.error); ask.onblocked = () => failed(new Error('blocked'));
  });
}
// Some private windows have no drawer, and a full disk closes it. The shop then lives as long as the tab does.
async function use(mode, work) {
  if (broken) return null;
  try {
    const t = (await drawer()).transaction(['shop', 'photos'], mode), kept = new Promise((done, failed) => { t.oncomplete = done; t.onabort = t.onerror = () => failed(t.error); });
    const [result] = await Promise.all([work(t.objectStore('shop'), t.objectStore('photos')), kept]); return result;
  } catch (error) { broken = true; console.warn('This visit is not remembered:', error); return null; }
}

/** What was written last: { mark, version, token }. `undefined` is an empty drawer, `null` is no drawer at all. */
export const state = () => use('readonly', shop => wait(shop.get('state')));
export const database = () => use('readonly', shop => wait(shop.get('database')));
export const photo = name => use('readonly', (shop, photos) => wait(photos.get(name)));
export const keep = (state, database, photo) => use('readwrite', (shop, photos) => { shop.put(state, 'state'); shop.put(database, 'database'); if (photo) photos.put(photo.blob, photo.name); });
export const empty = () => use('readwrite', (shop, photos) => { shop.clear(); photos.clear(); });
