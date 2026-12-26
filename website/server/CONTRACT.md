# Store server: contract

One server, used unchanged by three shops (`shoe-store`, `clothing-store`, `glasses-store`).
Everything that differs between shops lives in two files only: `shop.config.js` and `server/seed/catalog.js`.
Nothing inside `server/` may mention shoes, clothes, glasses or a shop's name.

## Ground rules

- Node 22.13 or newer, ES modules, Express 4, the built-in `node:sqlite` (`DatabaseSync`). **No other runtime dependency.**
- Money is whole EGP, stored and sent as integers. Never floats.
- Timestamps are UTC ISO strings (`2026-12-23T14:05:00.000Z`). For reports each order also stores
  `local_day` (`YYYY-MM-DD`) and `local_hour` (0-23) in the shop's time zone, worked out with `Intl` at insert.
- Every answer is JSON. An error is `{ "error": "One plain sentence.", "fields": { "email": "..." } }` (`fields` optional)
  with the right status: 400 bad input, 401 not logged in, 403 not allowed, 404 not found, 409 conflict, 413, 415, 429.
- Field rules (names, email, phone, address, city, password) come from `shared/rules.js`, for the pages
  and the server alike. There is no second version of these checks, and only the cleaned values are stored.
- Comments: short, plain English, only where the reason is not obvious.

## Files

```
shop.config.js            id, name, orderPrefix, cookie, apiPort, webPort, timeZone, currency
server/index.js           starts the app: opens the database, seeds it if empty, listens
server/app.js             createApp({ db, config }) -> express app (tests use this; no listening here)
server/db/schema.sql      tables, checks, indexes, triggers, views, commented so a student can read it
server/db/index.js        openDatabase(file) + small helpers: all, get, run, tx(fn)
server/lib/*.js           http helpers, sessions, passwords, permissions, rate limit, uploads, pricing, reports
server/routes/*.js        auth, shop, orders, admin-*
server/seed/catalog.js    this shop's products, categories, extras, promos, staff, settings (data only)
server/seed/seed.js       writes the catalogue and a believable sales history
server/tools/reset.js     deletes the data file and seeds again (asks first unless --yes)
server/test/*.test.js     node --test, each file on its own temporary database
data/store.db             the database file (git-ignored); data/uploads/ holds product photos added by admins
```

`DATA_DIR` moves `data/` elsewhere. `PORT` (hosts set it) wins over `config.apiPort`.
Pragmas: `foreign_keys=ON`, `journal_mode=TRUNCATE` (the folder is synced by OneDrive, so no WAL), `busy_timeout=5000`.

## Tables (all STRICT, with CHECKs for every enum, range and format that matters)

- `account` id, email (unique, lower case), password_hash, role `customer|staff|manager|owner`, first_name, last_name,
  phone, street, city, status `active|blocked`, created_at, last_login_at. Phone, street and city may be null for admins.
- `session` token_hash (sha-256 of the cookie value, primary key), account_id, created_at, expires_at.
- `category` id, slug, name, blurb, sort.
- `product` id, slug, name, maker, category_id, audience, short, description, price, was (null, or higher than price),
  specs (JSON `[{label,value}]`), model (JSON or null, passed through untouched), status `draft|live|archived`,
  featured, popularity, created_at, updated_at.
- `product_image` id, product_id, file, alt, role `main|alt|detail`, colour_name (null = every colour), sort.
  `file` is either a path inside the site (`/shoes/x.webp`) or `/uploads/<name>`.
- `variant` id, product_id, sku (unique), colour_name, colour_hex (`#RRGGBB`), size, stock (>= 0), low_at (default 3),
  sort, active. Unique (product_id, colour_name, size).
- `extra` id, slug, group_name, name, detail, price, needs `none|text|rx`, category_slug (null = all), sort, active.
  A paid or free add-on to a bag line (a lens type, hemming, spare laces). At most one per `group_name` on a line.
- `promo` id, code (upper case A-Z 0-9, 3-20), kind `percent|fixed|delivery`, value, min_subtotal, starts_at, ends_at,
  max_uses (null = no limit), once_per_customer, active, note, created_by, created_at.
- `orders` id, number (unique, `<prefix>-10001` upward), account_id (null for a guest), email, first_name, last_name, phone,
  street, city, note, status `new|packed|shipped|delivered|cancelled|returned`, pay_method `cash|card`,
  pay_status `due|paid|refunded`, card_brand, card_last4, subtotal, discount, delivery, total (CHECK: they add up),
  promo_id, promo_code, placed_at, local_day, local_hour, updated_at.
- `order_item` id, order_id, product_id, variant_id, name, sku, colour_name, colour_hex, size, image, qty, unit_price,
  extras (JSON snapshot `[{id,name,group,price,note}]`), extras_price, line_total (CHECK). Names and prices are snapshots.
- `order_event` id, order_id, status, note, by_account_id, at.
- `stock_move` id, variant_id, delta (not 0), reason `opening|order|cancel|return|restock|correction`, order_id, by_account_id, note, at.
- `saved` account_id, product_id, at.
- `admin_log` id, account_id, action, entity, entity_id, summary, at.
- `setting` key, value (JSON).

**Triggers do the bookkeeping**, so no code path can forget it: inserting an `order_item` takes stock (the `stock >= 0` check
refuses overselling and rolls the order back) and writes a `stock_move`; an order becoming `cancelled` or `returned` puts
stock back once and writes the moves; a role other than customer is required for `by_account_id` on moves of reason restock or
correction; `order_item` rows and the money columns of `orders` cannot be edited or deleted afterwards.

Views: `v_product_card` (product + from-price, total stock, colours, sizes, main image), `v_low_stock`, `v_promo_use`.

## Sessions and safety

- Cookie: `config.cookie`, 32 random bytes base64url, `HttpOnly; SameSite=Lax; Path=/`, `Secure` when `NODE_ENV=production`
  (then also `trust proxy` 1). 14 days, extended when used and older than a day. New token at every login.
- Passwords: `node:crypto` scrypt with a random salt, stored as `scrypt$N$r$p$salt$hash`, compared in constant time.
  Log in with an unknown email takes as long as with a known one and gives the same message.
- Blocking an account, or changing its role or password, ends its other sessions.
- Any request that is not GET/HEAD with an `Origin` header must come from the same host, or from `http://localhost:<webPort>`
  outside production. Otherwise 403.
- JSON bodies up to 100 kB. Uploads: raw body up to 6 MB, type decided by the first bytes (JPEG, PNG, WebP only),
  random file name, served with `nosniff` and a long cache.
- Headers on everything: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options: SAMEORIGIN`, and on HTML a CSP that allows only this site plus `data:` and `blob:` images,
  `blob:` workers, `'wasm-unsafe-eval'` and inline styles.
- Rate limits in memory, answer 429 with `Retry-After`: log in 10 per 10 min per IP + email, sign up 20 per hour per IP,
  orders 30 per hour per IP, order tracking 30 per 10 min per IP. Turned off by `createApp({ limits: false })` for tests.

## Who may do what

| | staff | manager | owner |
|---|---|---|---|
| dashboard, see orders, change order status, see products, see and adjust stock | yes | yes | yes |
| write products, upload photos, promos, customers (see, block), log, export | no | yes | yes |
| team, settings | no | no | yes |

An owner cannot demote, block or remove themselves, and the last active owner can never be lost.

## Endpoints

### Everyone

`GET /api/store` -> `{ name, currency, settings: { deliveryFee, freeDeliveryFrom, announcement }, categories: [{ slug, name, blurb, count }],
audiences: ["men"], colours: [{ name, hex, count }], sizes: ["36"], price: { min, max }, extras: [{ id, slug, group, name, detail, price, needs, category }], cities: [] }`
Only live products are counted. Sizes are in catalogue order.

`GET /api/products?category=&audience=&colour=&size=&q=&min=&max=&sale=1&instock=1&ids=1,2&sort=featured|new|price-asc|price-desc|name`
-> `{ total, items: [Card] }`. `category`, `colour`, `size` accept several values split by commas. `size` with `instock=1` means that size is in stock.
`audience=women` and `audience=men` also bring the unisex ones. Search looks at name, maker, category, short and colours, ignores case and word order.

Card: `{ id, slug, name, maker, category, categoryName, audience, short, price, was, stock, isNew, featured, colours: [{ name, hex, stock, image }], sizes: [{ size, stock }], image, imageAlt, imageHover, model }`
`isNew` = added in the last 30 days.

`GET /api/products/:slug` -> `{ product: { ...Card, description, specs, images: [{ file, alt, role, colour }], variants: [{ id, sku, colour, hex, size, stock }], extras: [...] }, related: [Card] }` (4 related, same category first). 404 when not live.

`POST /api/bag/quote` `{ items: [{ variantId, qty, extras: [{ id, note }] }], promo, city }` ->
```
{ lines: [{ key, variantId, productId, slug, name, image, colour, hex, size, sku, qty, max, unitPrice, was, extras: [{ id, name, group, price, note }], extrasPrice, lineTotal, problem }],
  subtotal, discount, delivery, total, freeDeliveryLeft, promo: { code, label } | null, promoProblem, ok }
```
`problem` is null or a plain sentence ("Only 2 left in this size.", "This is no longer for sale."). `max` = min(stock, 10). `ok` is false when any line has a problem or the bag is empty.
`note` for `needs: "text"` is a string of 1 to 80 characters; for `needs: "rx"` it is
`{ right: { sph, cyl, axis }, left: { sph, cyl, axis }, pd }` with sph -12 to +8 and cyl -6 to 0 in steps of 0.25, axis 1 to 180
(needed only when cyl is not 0), pd 48 to 78 in steps of 0.5. A bad or missing note is a `problem` on the line.

`POST /api/orders` `{ items, promo, contact: { email, first_name, last_name, phone, street, city, note }, payment: { method: "cash" | "card", number, holder, expiry, cvc } }` -> 201 `{ order: Order }`
Works for guests and customers (admins get 403). Prices are worked out again on the server inside one immediate transaction; the
client's prices are never read. If the client also sends `expectedTotal` and it differs, answer 409 with a fresh quote in `quote`.
Card: this is a demonstration checkout, no payment company is called. Check type by first digits (Visa, Mastercard, Meeza 16 digits, American Express 15),
Luhn, expiry and holder with `shared/rules.js`, cvc 3 or 4 digits by type. Store only brand and last 4 digits. Never log card fields. Card orders are `paid`, cash orders `due`.

`POST /api/track` `{ number, phone }` -> `{ order: Order }` when both match (phone compared after cleaning), otherwise 404 with one message for every miss.

Order: `{ id, number, status, payMethod, payStatus, cardBrand, cardLast4, subtotal, discount, delivery, total, promoCode, placedAt, contact: { ... }, items: [{ productId, slug, name, image, colour, hex, size, sku, qty, unitPrice, extras, extrasPrice, lineTotal }], events: [{ status, note, at }] }`

### Accounts

`POST /api/auth/signup` `{ email, password, first_name, last_name, phone, street, city }` -> 201 `{ me }` and logs in.
`POST /api/auth/login` `{ email, password }` -> `{ me }`. `POST /api/auth/logout` -> `{ ok: true }`. `GET /api/auth/me` -> `{ me: Me | null }`.
`PUT /api/account` (same fields without password) -> `{ me }`. `PUT /api/account/password` `{ current, next }`.
Me: `{ id, email, role, first_name, last_name, phone, street, city, created_at, can: ["orders", "stock", "products", "promos", "customers", "log", "export", "team", "settings"] }` (`can` is empty for customers).
`GET /api/orders` -> `{ orders: [Order] }` newest first, only the caller's own. `GET /api/orders/:number` own only. `POST /api/orders/:number/cancel` own, only while `new`.
`GET /api/saved` -> `{ ids: [], items: [Card] }`, `PUT /api/saved/:productId`, `DELETE /api/saved/:productId`.

### Admin (`/api/admin/...`, every route checks the permission table)

`GET dashboard?range=7|30|90|365` ->
```
{ range, from, to,
  kpis: { revenue, orders, average, units, customers, cancelled },          // cancelled = share 0..1; revenue leaves out cancelled and returned orders
  previous: { same keys for the period just before },
  series: [{ day, revenue, orders }], previousSeries: [{ day, revenue, orders }],   // every day present, zeros included; 365 is grouped by week
  categories: [{ slug, name, revenue, units }], products: [{ id, slug, name, image, units, revenue, stock }],   // top 8
  sizes: [{ size, units }], colours: [{ name, hex, units }], extras: [{ name, group, units, revenue }],
  hours: [[24 numbers] x 7],                                                 // orders by weekday (0 = Sunday) and local hour
  cities: [{ city, orders, revenue }],                                      // all of them, most orders first
  status: { new, packed, shipped, delivered, cancelled, returned },          // now, not limited to the range
  low: [{ variantId, productId, name, image, colour, size, stock, lowAt }],  // worst 12, sold out first
  lowCount, recent: [{ id, number, name, total, status, placedAt, units, what, image }],   // last 8; what and image are the first item's, image may be null
  waiting: { new: [image], packed: [image], shipped: [image] } }             // up to 4 pictures of what is in the open orders, longest waiting first
```
`GET orders?status=&q=&page=1` -> `{ total, page, pages, counts: { all, new, ... }, items: [{ id, number, name, email, city, total, status, payMethod, payStatus, units, placedAt, what, image }] }` (20 a page; `what` and `image` are the first item's, `image` may be null; q matches number, name, email or phone).
`GET orders/:id` -> `{ order: Order + { account_id, events with by } , next: ["packed", "cancelled"] }`.
`POST orders/:id/status` `{ status, note }`: new -> packed | cancelled, packed -> shipped | cancelled, shipped -> delivered | returned, delivered -> returned. Anything else 409.
Delivered cash orders become paid; cancelled or returned paid orders become refunded. Optional `expected` = the status the admin was looking at; 409 when someone else changed it first.
`GET orders.csv?status=&from=&to=` (export permission). Guard cells that start with `= + - @` against formula injection.
`GET products?status=&category=&q=` -> `{ items: [{ id, slug, name, maker, category, categoryName, image, price, was, status, featured, stock, low, sold, updatedAt }], counts }`.
`GET products/:id` -> `{ product: { every column, images, variants (stock, lowAt, active, sold) } }`.
`POST products`, `PUT products/:id` `{ name, maker, category, audience, short, description, price, was, status, featured, specs, images: [{ file, alt, role, colour }], variants: [{ id?, colour, hex, size, stock?, lowAt, active }] }`.
The slug is made from the name and kept unique. `stock` is only read for new variants (it becomes an `opening` move); later changes go through stock. Variants that were sold cannot be deleted, only made inactive. A product cannot go live without a photo and an active variant.
`POST products/:id/status` `{ status }`. `DELETE products/:id` only when it was never sold, otherwise 409 with the advice to archive it.
`POST uploads` raw image -> 201 `{ file: "/uploads/..." }`.
`GET stock?low=1&q=&category=` -> `{ items: [{ variantId, productId, name, image, sku, colour, hex, size, stock, lowAt, sold30 }], lowCount, outCount }`.
`POST stock/:variantId` `{ delta, reason: "restock" | "correction", note }` or `{ lowAt }` -> `{ item }`. Never below 0.
`GET stock/moves?variant=&page=` -> `{ total, page, pages, items: [{ id, at, name, colour, size, delta, reason, order, by, note }] }`.
`GET customers?q=&page=` -> `{ total, page, pages, items: [{ id, name, email, phone, city, orders, spent, lastOrder, status, createdAt }] }`. `GET customers/:id` adds their orders. `POST customers/:id/status` `{ status }`.
`GET promos` -> `{ items: [{ ...promo, uses, saved, state: "live" | "scheduled" | "ended" | "used up" | "off" }] }`. `POST promos`, `PUT promos/:id`, `DELETE promos/:id` (only if never used, otherwise turn it off).
`GET team` -> `{ items: [{ id, name, email, role, status, lastLoginAt, createdAt }] }`. `POST team` `{ first_name, last_name, email, role, password }`, `PUT team/:id` `{ role?, status?, password? }`.
Team emails may use any domain (`emailError(raw, { customer: false })`).
`GET log?page=` -> `{ total, page, pages, items: [{ id, at, by, action, entity, summary }] }`. Every admin write adds one readable line ("Marked MM-10041 as packed").
`GET settings`, `PUT settings` `{ deliveryFee, freeDeliveryFrom, announcement }`.

Unknown `/api` paths: 404 JSON. Everything else: files from `dist/` when it exists, `/uploads/*`, then `dist/index.html` for page addresses.

## Seed (`seed.js`)

`catalog.js` exports `{ categories, products, extras, promos, staff, settings }`:

```js
export const products = [{
  slug: 'reebok-ziglite-rush', name: 'ZigLite Rush', maker: 'Reebok', category: 'run', audience: 'unisex',
  price: 4200, was: null, short: 'One line.', description: 'Two or three sentences.',
  specs: [{ label: 'Drop', value: '8 mm' }], model: { file: '/models/x.glb' },
  images: [{ file: '/shoes/x.webp', alt: '...', role: 'main' }, { file: '/shoes/x-2.webp', alt: '...', role: 'alt', colour: 'Black' }],
  colours: [{ name: 'Black', hex: '#131114', sizes: { 40: 6, 41: 4, 42: 0 } }],
  featured: true, popularity: 8, addedDaysAgo: 12,
}];
```
Object keys that look like numbers are re-ordered by JavaScript, so `sizes` may also be an array of `[size, stock]` pairs; support both, and keep a
catalogue-wide size order from an optional `export const sizeOrder = []`.

`staff`: `[{ first_name, last_name, email, role }]`; their passwords are in `website/logins.json`, which is not part of the code. Seeded stock is the stock that is left *after* the history, so the opening stock is worked out backwards.

The history: about 70 customers and 320 orders over the last 120 days, ending now, made by a seeded random generator (same shape every run, dates relative to today).
Believable: slow growth with a weekend and evening pattern, products picked by `popularity`, middle sizes sell most, one to three lines per order,
some extras, some promo use, Cairo, Giza and Alexandria lead the cities, older orders mostly delivered, a few cancelled and returned, the last two days
hold new, packed and shipped orders. Names are ordinary Egyptian first and last names in Latin letters, emails at gmail/outlook/yahoo, phones valid under `rules.js`.
At least 6 variants end at or below their `low_at` and 2 at zero. Seeding takes under 3 seconds (one transaction, one scrypt hash reused for the sample customers).
Orders are inserted through the same tables and triggers as real ones.
