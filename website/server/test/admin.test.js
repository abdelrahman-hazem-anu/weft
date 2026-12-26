import test from 'node:test'
import assert from 'node:assert/strict'
import { setup, person, cash } from './support.js'
import * as catalog from '../seed/catalog.js'

async function asAdmin(t, role = 'manager') {
  const store = await setup(t)
  const cookie = await store.login(role)
  const admin = (method, path, body) => store.request(method, '/api/admin/' + path, body, cookie)
  return { ...store, admin }
}

function draft(db) {
  return {
    name: 'Cascade Echo', maker: 'Arbor', category: db.get('SELECT slug FROM category ORDER BY id').slug,
    audience: 'unisex', short: 'Extra light', description: 'Suitable for daily use.',
    price: 1500, was: 1800, status: 'draft', featured: true, specs: [{ label: 'Weight', value: '210 g' }],
    images: [],
    variants: [
      { colour: 'Indigo', hex: '#42328F', size: 'Regular', stock: 4, lowAt: 2, active: true },
      { colour: 'Indigo', hex: '#42328F', size: 'Long', stock: 0, lowAt: 2, active: true }
    ]
  }
}

const images = [{ file: '/photos/main.webp', alt: 'Front', role: 'main' }]

test('create and edit a draft, publish it, search the catalogue, save, archive and delete', async t => {
  const { db, admin, request, signup } = await asAdmin(t)
  const product = draft(db)
  const get = path => request('GET', '/api/' + path)
  const created = await admin('POST', 'products', product)
  assert.equal(created.status, 201)
  const { id, slug, variants } = created.body.product
  const path = 'products/' + id
  const detail = () => get('products/' + slug)
  const change = status => admin('POST', path + '/status', { status })
  const other = await admin('POST', 'products', product)
  assert.notEqual(other.body.product.slug, slug)
  assert.equal((await detail()).status, 404)
  const hidden = await request('POST', '/api/bag/quote', { items: [{ variantId: variants[0].id, qty: 1 }] })
  assert.equal(hidden.body.ok, false)
  assert.equal(hidden.body.lines[0].name, null)
  assert.equal(hidden.body.lines[0].max, 0)
  assert.equal(hidden.body.lines[0].unitPrice, 0)
  assert.equal((await change('live')).status, 400)
  assert.equal((await admin('POST', 'products', { ...product, images, variants: [], status: 'live' })).status, 400)
  const edited = await admin('PUT', path, {
    ...product, images, price: 1600, variants: [{ ...variants[0], stock: 999 }, variants[1]]
  })
  assert.equal(edited.body.product.price, 1600)
  assert.equal(edited.body.product.variants[0].stock, 4)
  assert.equal((await change('live')).status, 200)
  const live = (await detail()).body
  assert.equal(live.product.image, images[0].file)
  assert.equal(live.product.stock, 4)
  assert.equal(live.product.isNew, true)
  assert.deepEqual(live.product.specs, product.specs)
  assert.ok(live.related.length <= 4 && live.related.every(p => p.id !== id))

  const store = (await get('store')).body
  assert.equal(store.categories.reduce((n,c) => n + c.count, 0), db.get("SELECT count(*) n FROM product WHERE status='live'").n)
  assert.equal(store.colours.find(c => c.name === 'Indigo').count, 1)
  assert.ok(store.cities.includes('Cairo'))
  const ordered = (catalog.sizeOrder ?? []).map(String)
  assert.deepEqual(store.sizes.filter(s => ordered.includes(s)), ordered.filter(s => store.sizes.includes(s)))
  const filter = new URLSearchParams({
    category: 'missing,' + product.category, audience: product.audience, size: 'Other,Regular',
    colour: 'Unknown,Indigo', q: 'INDIGO light arbor cascade', min: 1600, max: 1600, ids: '0,' + id, sale: 1, instock: 1
  })
  assert.deepEqual((await get('products?' + filter)).body.items.map(p => p.id), [id])
  filter.set('size', 'Long')
  assert.equal((await get('products?' + filter)).body.total, 0)
  filter.set('instock', '0')
  assert.equal((await get('products?' + filter)).body.total, 1)
  for (const q of ['%', '_']) {
    assert.equal((await get('products?ids=' + id + '&q=' + encodeURIComponent(q))).body.total, 0)
  }
  const prices = (await get('products?sort=price-asc')).body.items.map(p => p.price)
  assert.deepEqual(prices, prices.toSorted((a,b) => a-b))

  const customer = await signup()
  const save = method => request(method, '/api/saved/' + id, undefined, customer)
  const saved = async () => (await request('GET', '/api/saved', undefined, customer)).body
  await save('PUT')
  await save('PUT')
  assert.deepEqual((await saved()).ids, [id])
  assert.equal((await saved()).items[0].slug, slug)
  await save('DELETE')
  assert.deepEqual((await saved()).ids, [])
  await save('PUT')
  assert.equal((await change('archived')).status, 200)
  assert.equal((await detail()).status, 404)
  assert.deepEqual((await saved()).ids, [])
  assert.equal((await admin('DELETE', path)).status, 200)
  assert.equal((await admin('GET', path)).status, 404)
  assert.equal(db.get('SELECT * FROM saved WHERE product_id=?', id), undefined)
})

test('stock adjustments are audited, sales prevent deletion and failed edits roll back', async t => {
  const { db, admin, login, request } = await asAdmin(t)
  const created = await admin('POST', 'products', { ...draft(db), images, status: 'live' })
  const { id, variants, name } = created.body.product
  const [first, second] = variants
  const staff = await login('staff')
  const adjust = body => request('POST', '/api/admin/stock/' + first.id, body, staff)
  assert.equal((await adjust({ lowAt: 5 })).body.item.lowAt, 5)
  assert.equal((await adjust({ delta: 3, reason: 'restock', note: 'Delivery' })).body.item.stock, 7)
  assert.equal((await adjust({ delta: -8, reason: 'correction' })).status, 409)
  assert.equal((await adjust({ delta: -2, reason: 'correction' })).body.item.stock, 5)
  const low = await admin('GET', 'stock?low=1&q=' + encodeURIComponent(name))
  assert.equal(low.body.lowCount, 2)
  assert.equal(low.body.outCount, 1)
  const moves = (await admin('GET', 'stock/moves?variant=' + first.id)).body.items
  assert.deepEqual(moves.map(m => [m.reason, m.delta]), [['correction',-2], ['restock',3], ['opening',4]])
  assert.equal(moves[1].note, 'Delivery')
  assert.ok(moves[1].by)
  const customer = db.get("SELECT id FROM account WHERE role='customer'")
  assert.throws(() => db.run(`INSERT INTO stock_move(variant_id,delta,reason,by_account_id)
    VALUES(?,1,'correction',?)`, first.id, customer.id))
  assert.throws(() => db.run("INSERT INTO stock_move(variant_id,delta,reason) VALUES(?,1,'restock')", first.id))

  const sale = await request('POST', '/api/orders', { items: [{ variantId: first.id, qty: 1 }], contact: person, payment: cash })
  assert.equal(sale.status, 201)
  const path = 'products/' + id
  const deletion = await admin('DELETE', path)
  assert.equal(deletion.status, 409)
  assert.match(deletion.body.error, /archive/i)
  const badEdit = await admin('PUT', path, { name: 'Changed', variants: [second] })
  assert.equal(badEdit.status, 409)
  const original = (await admin('GET', path)).body.product
  assert.equal(original.name, name)
  assert.equal(original.variants[0].sold, 1)
  const deactivated = await admin('PUT', path, { variants: [{ ...first, active: false }, second] })
  assert.equal(deactivated.body.product.variants[0].active, false)
  assert.equal(deactivated.body.product.variants[0].stock, 4)
})

test('owner settings, promo lifecycle and readable audit entries', async t => {
  const { admin, request } = await asAdmin(t, 'owner')
  const settings = { deliveryFee: 105, freeDeliveryFrom: 4950, announcement: 'Weekend offer' }
  assert.equal((await admin('PUT', 'settings', { ...settings, deliveryFee: 0.5 })).status, 400)
  assert.deepEqual((await admin('PUT', 'settings', settings)).body, settings)
  assert.deepEqual((await admin('GET', 'settings')).body, settings)
  assert.deepEqual((await request('GET','/api/store')).body.settings, settings)

  const promo = { code: 'save12', kind: 'percent', value: 12 }
  assert.equal((await admin('POST', 'promos', { ...promo, value: 101 })).status, 400)
  const created = await admin('POST', 'promos', promo)
  assert.equal(created.status, 201)
  const { code, state, id } = created.body.promo
  assert.equal(code, 'SAVE12')
  assert.equal(state, 'live')
  assert.equal((await admin('POST', 'promos', promo)).status, 409)
  const updated = await admin('PUT', 'promos/' + id, { starts_at: '2099-01-01' })
  assert.equal(updated.body.promo.state, 'scheduled')
  assert.equal((await admin('DELETE', 'promos/' + id)).status, 200)
  const promos = async () => (await admin('GET', 'promos')).body.items
  assert.ok(!(await promos()).some(p => p.id === id))
  const used = (await promos()).find(p => p.uses && p.active)
  assert.equal((await admin('DELETE', 'promos/' + used.id)).status, 200)
  assert.equal((await promos()).find(p => p.id === used.id).state, 'off')
  const entries = (await admin('GET', 'log?page=1')).body.items.slice(0, 5)   // the sample orders have older lines
  assert.equal(entries.length, 5)
  assert.ok(entries.every(e => e.by && e.summary && e.at))
  assert.ok(entries.some(e => e.summary.includes(code)))
})

test('raw image uploads use byte signatures, unique paths and a bounded file size', async t => {
  const { request, login, base } = await setup(t)
  const cookie = await login('manager')
  const upload = (bytes, type) => request('POST', '/api/admin/uploads', bytes, cookie, { 'content-type': type })
  // Complete one-pixel images.
  const fixtures = {
    jpeg: '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQ' +
      'ERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQU' +
      'FBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAA' +
      'AgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6' +
      'Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXG' +
      'x8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREA' +
      'AgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5' +
      'OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPE' +
      'xcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD50ooor8MP9Uz/2Q==',
    png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAA' +
      'DsMAAA7DAcdvqGQAAAANSURBVBhXY/jPwPAfAAUAAf+mXJtdAAAAAElFTkSuQmCC',
    webp: 'UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='
  }
  const paths = new Set()
  for (const [type, data] of Object.entries(fixtures)) {
    const bytes = Buffer.from(data, 'base64')
    const response = await upload(bytes, 'application/octet-stream')
    assert.equal(response.status, 201)
    const { file } = response.body
    assert.match(file, /^\/uploads\/[\w-]+\.(jpg|jpeg|webp|png)$/)
    assert.ok(!paths.has(file))
    paths.add(file)
    const stored = await fetch(base + file)
    assert.equal(stored.status, 200)
    assert.equal(stored.headers.get('content-type'), 'image/' + type)
    assert.equal(stored.headers.get('x-content-type-options'), 'nosniff')
    assert.match(stored.headers.get('cache-control'), /max-age=31536000/)
    assert.deepEqual(Buffer.from(await stored.arrayBuffer()), bytes)
  }
  for (const text of ['Plain text', '<svg xmlns="http://www.w3.org/2000/svg"></svg>']) {
    assert.equal((await upload(Buffer.from(text), 'image/jpeg')).status, 415)
  }
  const huge = Buffer.alloc(6 * 1024 * 1024 + 1)
  Buffer.from(fixtures.png, 'base64').copy(huge)
  assert.equal((await upload(huge, 'image/png')).status, 413)
  for (const badPath of ['..%2Fstore.db','..%5Cstore.db','folder/test.png','missing.png']) {
    const response = await request('GET', '/uploads/' + badPath)
    assert.equal(response.status, 404)
    assert.ok(response.body.error)
  }
})

test('customers and orders are found by the phone number the way people write it', async t => {
  const { db, request, login } = await setup(t)
  const manager = await login('manager')
  const { id, account_id, phone } = db.get('SELECT id,account_id,phone FROM orders ORDER BY id LIMIT 1')
  for (const q of [phone, '0' + phone.slice(4).replaceAll(' ', '')]) {
    const find = async page => (await request('GET', page + '?q=' + encodeURIComponent(q), undefined, manager)).body.items.map(x => x.id)
    assert.deepEqual(await find('/api/admin/customers'), [account_id])
    assert.ok((await find('/api/admin/orders')).includes(id))
  }
  const [newest] = (await request('GET', '/api/admin/orders', undefined, manager)).body.items
  const inside = db.get('SELECT name,image FROM order_item WHERE order_id=? ORDER BY id LIMIT 1', newest.id)
  assert.deepEqual([newest.what, newest.image], [inside.name, inside.image])
})
