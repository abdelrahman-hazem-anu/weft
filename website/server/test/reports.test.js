import test from 'node:test'
import assert from 'node:assert/strict'
import { createAccount, contact } from '../lib/accounts.js'
import { insertOrder, transition } from '../lib/order-store.js'
import { setup, person, cash, member } from './support.js'
import config from '../../shop.config.js'

async function fixture(t) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-23T12:00:00.000Z') })
  const { db, request, login } = await setup(t, { history: false })
  const manager = createAccount(db, member('manager'), true)
  const cookie = await login('manager')
  db.exec(`INSERT INTO category(slug,name) VALUES ('one','One');
    INSERT INTO product(slug,name,category_id,audience,price,status) VALUES ('item','Item',1,'all',90,'live');
    INSERT INTO variant(product_id,sku,colour_name,colour_hex,size,stock)
      VALUES (1,'ABC','Red','#AABBCC','M',12);`)
  const add = (at, qty, status, note = '', image = null) => db.tx(() => {
    const line = {
      productId: 1, variantId: 1, name: 'Item', sku: 'ABC', colour: 'Red', hex: '#AABBCC', size: 'M', image,
      qty, unitPrice: 90, extras: [{ id: 1, group: 'Options', name: 'Gift wrap', price: 10, note: null }],
      extrasPrice: 10, lineTotal: qty * 100
    }
    const quote = { lines: [line], subtotal: qty * 100, delivery: 20, discount: 5, total: qty * 100 + 15 }
    const id = insertOrder(db, config, { at, quote, payment: cash, contact: { ...contact(person), note } })
    const path = { cancelled: ['cancelled'], returned: ['packed','shipped','returned'] }
    for (const next of path[status] || [])
      transition(db, db.get('SELECT * FROM orders WHERE id=?', id), next, '', manager.id, at)
  })
  return { db, add, get: query => request('GET', '/api/admin/' + query, undefined, cookie) }
}

test('Cairo midnight, adjacent weeks, all-time totals and net dashboard metrics', async t => {
  const { add, get, db } = await fixture(t)
  add('2026-12-09T21:59:59.999Z', 1)
  add('2026-12-16T21:59:59.999Z', 2)
  add('2026-12-16T22:00:00.000Z', 3)
  add('2026-12-19T22:00:00.000Z', 1, 'cancelled')
  add('2026-12-22T21:00:00.000Z', 1, 'returned')
  add('2026-12-22T22:00:00.000Z', 1, '', '', '/item.webp')
  const { status, body } = await get('dashboard?range=7')
  assert.equal(status, 200)
  assert.equal(body.from, '2026-12-17')
  assert.equal(body.to, '2026-12-23')
  assert.deepEqual(body.kpis, { revenue: 430, orders: 4, average: 215, units: 4, customers: 1, cancelled: 0.25 })
  assert.deepEqual(body.previous, { revenue: 215, orders: 1, average: 215, units: 2, customers: 1, cancelled: 0 })
  assert.equal(body.previousSeries[6].revenue, 215)
  assert.deepEqual(body.series.map(p => p.revenue), [315,0,0,0,0,0,115])
  assert.deepEqual(body.series.map(p => p.orders), [1,0,0,1,0,1,1])
  assert.equal(body.hours[4][0], 1)
  assert.equal(body.hours[0][0], 1)
  assert.equal(body.hours[2][23], 1)
  assert.equal(body.hours[3][0], 1)
  assert.deepEqual(body.status, { new: 4, packed: 0, shipped: 0, delivered: 0, cancelled: 1, returned: 1 })
  assert.deepEqual(body.extras, [{ group: 'Options', name: 'Gift wrap', units: 4, revenue: 40 }])
  assert.deepEqual(body.categories, [{ name: 'One', slug: 'one', revenue: 400, units: 4 }])
  assert.equal(body.products[0].stock, 5)
  assert.equal(body.sizes[0].units, 4)
  assert.equal(body.colours[0].units, 4)
  assert.deepEqual(body.cities, [{ city: person.city, orders: 4, revenue: 430 }])
  assert.equal(body.recent.length, 6)
  assert.deepEqual(body.recent.slice(0, 2).map(order => [order.what, order.image]), [['Item', '/item.webp'], ['Item', null]])
  assert.deepEqual(body.waiting, { new: ['/item.webp'], packed: [], shipped: [] })
  db.run('UPDATE variant SET low_at=5')
  const year = (await get('dashboard?range=365')).body
  assert.equal(year.lowCount, 1)
  assert.equal(year.low[0].stock, 5)
  assert.equal(year.series.length, 53)
  assert.equal(year.previousSeries.length, 53)
  assert.equal(year.series.reduce((n, s) => n + s.orders, 0), 6)
})

test('CSV escapes quotes and newlines, protects formulas and filters by local day', async t => {
  const { add, get } = await fixture(t)
  add('2026-12-16T21:59:59.999Z', 1, null, 'outside')
  for (const sign of '=+-@') add('2026-12-16T22:00:00.000Z', 1, null, sign + 'test,"line\nbreak"')
  const { headers, body } = await get('orders.csv?from=2026-12-17&to=2026-12-17&status=new')
  assert.match(headers.get('content-type'), /text\/csv/)
  assert.ok(!body.includes('outside'))
  for (const sign of '=+-@') assert.ok(body.includes('"\'' + sign + 'test,""line\nbreak"""'))
  assert.ok(body.includes('"\'+20 '))
  assert.equal((await get('orders?q=%25')).body.total, 0)
  assert.equal((await get('orders?q=_')).body.total, 0)
})
