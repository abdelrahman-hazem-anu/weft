// Makes the free copy of the shop in website/dist-online:  npm run build:online
// It is a plain folder of files, so any host for simple websites can show it. How it works is in online/README.md.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import shop from '../shop.config.js';
import { openDatabase } from '../server/db/index.js';
import * as catalog from '../server/seed/catalog.js';
import { seed } from '../server/seed/seed.js';

const here = dirname(fileURLToPath(import.meta.url)), web = dirname(here), out = join(web, 'dist-online'), made = join(here, 'made'), read = file => readFileSync(join(web, file), 'utf8');

// 1. A database with the products and the made-up sales. Everyone can download it, so there is no password in it and no address that could be somebody's.
const room = mkdtempSync(join(tmpdir(), 'free-copy-')), file = join(room, 'store.db'), at = new Date().toISOString();
let products;
try {
  const db = openDatabase(file); seed(db, shop);
  db.tx(() => {
    db.run("UPDATE account SET password_hash = 'scrypt$0$0$0$none$none'");     // no password opens these
    db.run("UPDATE account SET email = substr(email, 1, instr(email, '@')) || 'example.com', phone = '+20 100 000 ' || printf('%04d', id) WHERE role = 'customer'");
    db.run('UPDATE orders SET (email, phone) = (SELECT email, phone FROM account WHERE id = account_id)');
  });
  products = db.all("SELECT slug, name, maker, short, image FROM v_product_card WHERE status = 'live' ORDER BY id");
  db.exec('VACUUM'); db.close(); mkdirSync(made, { recursive: true });
  writeFileSync(join(made, 'store.db.gz'), gzipSync(readFileSync(file), { level: 9 }));
} finally { rmSync(room, { recursive: true, force: true }); }
// Visitors keep their own copy until the products or the tables change: then this mark is a new one.
const mark = createHash('sha256').update(JSON.stringify({ ...catalog })).update(read('server/db/schema.sql')).digest('hex').slice(0, 12);
writeFileSync(join(made, 'made.json'), JSON.stringify({ at, mark }));

// 2. The pages.
await build({ configFile: join(here, 'vite.config.js'), mode: 'online' });

// 3. A host for simple websites only knows files, so every page of the shop gets one. All others get 404.html, which is the shop as well and finds the page itself.
const text = t => t.replace(/\s+/g, ' ').trim().replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const safe = "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'";
const page = readFileSync(join(out, 'index.html'), 'utf8')
  .replace('<meta charset="utf-8" />', all => `${all}\n  <meta http-equiv="Content-Security-Policy" content="${safe}" />`)
  .replace(/(<meta property="og:image" content=")[^"]*/, (_, start) => start + shop.online + 'share.jpg');
if (!page.includes(shop.online + 'share.jpg') || !page.includes('Content-Security-Policy')) throw new Error('index.html looks different from what online/build.mjs expects.');
const named = (path, title, about) => {
  let html = page.replace('</title>', all => `${all}\n  <link rel="canonical" href="${shop.online}${path}" />\n  <meta property="og:url" content="${shop.online}${path}" />`);
  if (title) html = html.replace(/<title>[^<]*/, () => '<title>' + text(title)).replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + text(title));
  if (about) html = html.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, (_, a) => a + text(about));
  return html;
};
const put = (path, html) => { const file = join(out, path + '.html'); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, html); };
const paths = source => [...read(source).matchAll(/\['(\/[^']*)', /g)].map(m => m[1].slice(1)).filter(Boolean);
let pages = 0;
for (const path of new Set([...paths('client/src/shop/App.jsx'), ...paths('client/src/admin/AdminApp.jsx')])) {
  if (!path.includes(':')) { put(path, named(path)); pages++; }
  else if (path.endsWith('/:slug')) for (const p of products) { put(path.replace(':slug', p.slug), named(path.replace(':slug', p.slug), `${p.name}, ${shop.name}`, p.short)); pages++; }
}
writeFileSync(join(out, 'index.html'), named('')); writeFileSync(join(out, '404.html'), page); writeFileSync(join(out, '.nojekyll'), '');
copyFileSync(join(here, 'sqljs/LICENSE'), join(out, 'assets/sql.js-LICENSE.txt'));
console.log(`The free copy of ${shop.name} is in website/dist-online: ${pages + 2} pages for ${shop.online}`);
