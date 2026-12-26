// The tests talk HTTP. This small server hands their requests to the browser's copy of the shop, and plays the browser:
// it keeps the uploaded photos and the token that says who is signed in.
import { createServer } from 'node:http';
import { createApp as online } from '../app.js';

export function createApp({ db, config }) {
  const app = online({ db, config }), photos = new Map(), cookie = config.cookie + '=';
  return createServer(async (req, res) => {
    const parts = []; for await (const part of req) parts.push(part);
    const raw = Buffer.concat(parts), json = req.headers['content-type']?.includes('json'), photo = photos.get(req.url);
    const send = (status, headers, body) => res.writeHead(status, headers).end(body);
    if (photo) return send(200, { 'content-type': photo.type, 'x-content-type-options': 'nosniff', 'cache-control': 'max-age=31536000' }, Buffer.from(await photo.arrayBuffer()));
    let body = new Uint8Array(raw); if (json) try { body = JSON.parse(raw.toString() || '{}'); } catch { return send(400); }
    const token = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(cookie))?.slice(cookie.length) || '';
    const out = app({ method: req.method, path: req.url, body, token });
    if (out.photo) photos.set(out.photo.name, out.photo.blob);
    if (out.token !== token) res.setHeader('set-cookie', cookie + out.token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=1209600');
    send(out.status, { 'content-type': out.type + '; charset=utf-8' }, out.text);
  });
}
