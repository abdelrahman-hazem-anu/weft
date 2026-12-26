// The shop's own server code, without a server. This is just enough of Express for the routes in server/routes:
// the first address that fits is taken, and each of its steps may pass the request on to the next.
import { fail, choice, found, handleError, log } from '../server/lib/http.js';
import { adminRoles } from '../server/lib/accounts.js';
import { allow, me } from '../server/lib/permissions.js';
import { sessions } from '../server/lib/sessions.js';
import { adminOrders } from '../server/routes/admin-orders.js';
import { adminPeople } from '../server/routes/admin-people.js';
import { adminProducts } from '../server/routes/admin-products.js';
import { adminStock } from '../server/routes/admin-stock.js';
import { adminStore } from '../server/routes/admin-store.js';
import { auth } from '../server/routes/auth.js';
import { orders } from '../server/routes/orders.js';
import { shop } from '../server/routes/shop.js';
import { randomUUID } from './crypto.js';

/** This copy of the shop belongs to the visitor alone, so the door to the dashboard is open and has no password. */
function door(app, { db }) {
  app.post('/api/online/visit', (req, res) => {
    const user = found(db.get("SELECT * FROM account WHERE role = ? AND status = 'active' ORDER BY id LIMIT 1", choice(req.body.role, adminRoles)));
    db.tx(() => req.login(user.id));
    res.json({ me: me(user) });
  });
}

const starts = (bytes, ...codes) => codes.every((c, i) => c === null || bytes[i] === c);
/** The same promise as server/lib/uploads.js. The photo itself goes into the drawer of this browser (see worker.js). */
function photos(app) {
  app.post('/api/admin/uploads', allow('products'), (req, res) => {
    const b = req.body, kind = !(b instanceof Uint8Array) ? '' : starts(b, 0xff, 0xd8, 0xff) ? 'jpg' : starts(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? 'png'
      : starts(b, 0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50) ? 'webp' : '';
    if (!kind) fail(415, 'Upload a JPEG, PNG or WebP image.');
    if (b.length > 6 * 2 ** 20) fail(413, 'The request is too large.');
    const name = randomUUID() + '.' + kind;
    log(req, 'upload', 'image', null, 'Uploaded photo ' + name);
    res.photo('/uploads/' + name, new Blob([b], { type: 'image/' + (kind === 'jpg' ? 'jpeg' : kind) }));
    res.status(201).json({ file: '/uploads/' + name });
  });
}

function fits(pattern, path) {
  const a = pattern.split('/'), b = path.split('/'), params = {};
  if (a.length !== b.length) return null;
  for (const [i, word] of a.entries()) if (word[0] === ':' && b[i]) params[word.slice(1)] = b[i]; else if (word !== b[i]) return null;
  return params;
}

/** Gives back one function: a request goes in, { status, type, text, name, token, photo } comes out. */
export function createApp({ db, config }) {
  const table = [], app = { locals: { db } }, who = sessions(db, config);
  for (const method of ['get', 'post', 'put', 'delete']) app[method] = (path, ...steps) => { table.push({ method: method.toUpperCase(), path, steps: steps.flat() }); };
  for (const part of [door, photos, auth, shop, orders, adminOrders, adminProducts, adminStock, adminPeople, adminStore]) part(app, { db, config, limits: false });

  return ({ method = 'GET', path, body = {}, token = '' }) => {
    const url = new URL(path, 'http://shop'), out = { status: 200, type: 'application/json', token };
    const req = { app, method, path: url.pathname, query: Object.fromEntries(url.searchParams), params: {}, headers: { cookie: config.cookie + '=' + token }, body };
    const res = {
      get headersSent() { return 'text' in out; },
      set: () => res, removeHeader: () => res,
      status: n => { out.status = n; return res; }, type: t => { out.type = t; return res; }, attachment: name => { out.name = name; return res; },
      cookie: (name, value) => { out.token = value; return res; }, clearCookie: () => { out.token = ''; return res; },
      photo: (name, blob) => { out.photo = { name, blob }; },
      send: text => { out.text = text; return res; }, json: data => { out.text = JSON.stringify(data); return res; },
    };
    try {
      let hit = null;
      for (const row of table) if (row.method === method && (hit = fits(row.path, url.pathname))) { hit = { params: hit, steps: row.steps }; break; }
      if (Array.isArray(body)) fail(400, 'Send a JSON object.');
      const steps = [who, (q, s, next) => { if (!hit) fail(404, 'API route not found.'); for (const k in hit.params) q.params[k] = decodeURIComponent(hit.params[k]); next(); }, ...hit?.steps || []];
      let at = 0; const next = () => steps[at++]?.(req, res, next); next();
    } catch (error) { delete out.text; delete out.photo; handleError(error, req, res, e => { throw e; }); }
    return out;
  };
}
