import test from 'node:test'
import assert from 'node:assert/strict'
import { setup, person, cash } from './support.js'
import { cleanPhone } from '../../shared/rules.js'

const card = {
  method: 'card', number: '4111111111111111', holder: 'Omar Selim',
  cvc: '793', expiry: '11/' + String(new Date().getFullYear() + 2).slice(-2)
}

async function checkout(t, stock = 20) {
  const { db, request, signup, login } = await setup(t)
  const { id, product_id } = db.get(`SELECT v.id, v.product_id FROM variant v
    JOIN product p ON p.id=v.product_id WHERE p.status='live' AND v.active LIMIT 1`)
  db.run('UPDATE product SET price=1001,was=NULL WHERE id=?', product_id)
  db.run('UPDATE variant SET stock=? WHERE id=?', stock, id)
  const line = { variantId: id, qty: 1 }
  return {
    db, request, signup, login, line,
    remaining: () => db.get('SELECT stock FROM variant WHERE id=?', id).stock,
    order: (options = {}, cookie) => request('POST', '/api/orders',
      { items: [line], payment: cash, contact: person, ...options }, cookie),
    quote: async (options, cookie) => {
      const result = await request('POST', '/api/bag/quote', { items: [line], ...options }, cookie)
      assert.equal(result.status, 200)
      return result.body
    }
  }
}

function addExtra(db, needs) {
  return db.run(`INSERT INTO extra(slug,group_name,name,needs,price)
    VALUES(?,?,?,?,24)`, 'test-' + needs, needs, 'Option ' + needs, needs).lastInsertRowid
}

test('quote and checkout recalculate all prices and reject a stale expected total', async t => {
  const { db, order, quote, line, remaining, signup, request } = await checkout(t)
  const cookie = await signup()
  const id = addExtra(db, 'none')
  db.exec(`UPDATE setting SET value='80' WHERE key='deliveryFee';
    UPDATE setting SET value='5000' WHERE key='freeDeliveryFrom';
    INSERT INTO promo(code,kind,value,once_per_customer,max_uses) VALUES
      ('TESTP','percent',15,1,NULL), ('TESTF','fixed',800,0,1),
      ('TESTD','delivery',0,0,NULL), ('TESTBIG','fixed',50000,0,NULL);
    INSERT INTO promo(code,kind,value,starts_at,ends_at) VALUES
      ('TESTPAST','percent',12,NULL,'2010-03-12T00:00:00.000Z'),
      ('TESTNEXT','percent',12,'2100-01-01T00:00:00.000Z',NULL)`)
  const items = [{ ...line, qty: 2, extras: [{ id, price: 0 }], unitPrice: 0, lineTotal: 0 }]
  const forged = { items, discount: 90000, subtotal: 1, delivery: 0, total: 1 }
  const stale = await order({ ...forged, expectedTotal: 1 })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.quote.total, 2130)
  assert.equal(remaining(), 20)

  for (const [promo, discount, delivery] of [
    ['', 0, 80], ['testp', 308, 80], ['TESTF', 800, 80], ['TESTD', 0, 0], ['TESTBIG', 2050, 80]
  ]) {
    const params = { ...forged, promo }
    const bill = await quote(params, cookie)
    assert.equal(bill.ok, true)
    assert.equal(bill.promoProblem, null)
    assert.equal(bill.freeDeliveryLeft, promo === 'TESTD' ? 0 : 2950)
    const result = await order({ ...params, expectedTotal: bill.total }, cookie)
    assert.equal(result.status, 201)
    assert.equal(result.body.order.promoCode, promo.toUpperCase() || null)
    for (const row of [bill, result.body.order]) {
      assert.equal(row.subtotal, 2050)
      assert.equal(row.delivery, delivery)
      assert.equal(row.discount, discount)
      assert.equal(row.total, 2050 - discount + delivery)
      const [item] = row.lines ?? row.items
      assert.equal(item.unitPrice, 1001)
      assert.equal(item.extrasPrice, 24)
      assert.equal(item.lineTotal, 2050)
    }
  }
  for (const promo of ['TESTP', 'TESTF', 'TESTPAST', 'TESTNEXT']) {
    const bill = await quote({ promo }, cookie)
    assert.ok(bill.promoProblem)
    assert.equal(bill.promo, null)
    assert.equal((await order({ promo }, cookie)).status, 400)
  }
  assert.equal(remaining(), 10)
  assert.equal((await quote({ items: [{ ...line, qty: 5 }] })).delivery, 0)

  const mine = (await request('GET', '/api/orders', undefined, cookie)).body.orders.find(o => o.promoCode === 'TESTP')
  assert.equal((await request('POST', '/api/orders/' + mine.number + '/cancel', {}, cookie)).status, 200)
  assert.equal((await quote({ promo: 'TESTP' }, cookie)).promoProblem, null)
  assert.equal((await order({ promo: 'TESTP' }, cookie)).status, 201)
  assert.ok((await quote({ promo: 'TESTP' }, cookie)).promoProblem)
})

test('text and rx notes are checked per line, then saved with historical prices', async t => {
  const { db, quote, line, order } = await checkout(t)
  const text = addExtra(db, 'text')
  const rx = addExtra(db, 'rx')
  const right = { sph: -12, cyl: -0.25, axis: 180 }
  const note = { right, left: { sph: 8, cyl: 0 }, pd: 62.5 }
  const selections = (...extras) => ({ items: [{ ...line, extras }] })
  for (const bad of [undefined, '', '   ', 'x'.repeat(81), 0]) {
    assert.ok((await quote(selections({ id: text, note: bad }))).lines[0].problem)
  }
  const badEyes = [{ sph: 9 }, { sph: 1.1 }, { cyl: -6.25 }, { axis: null }, { axis: 0 }, { axis: 181 }]
  for (const bad of [null, {}, { ...note, pd: 60.25 }, { ...note, pd: 79 },
    ...badEyes.map(patch => ({ ...note, right: { ...right, ...patch } }))]) {
    const bill = await quote(selections({ id: rx, note: bad }))
    assert.equal(bill.ok, false)
    assert.ok(bill.lines[0].problem)
  }
  const tag = { id: text, note: 'Gift' }
  assert.equal((await quote(selections(tag, tag))).ok, false)
  assert.equal((await quote({ items: [] })).ok, false)
  const result = await order(selections(tag, { id: rx, note }))
  assert.equal(result.status, 201)
  db.run('UPDATE extra SET price=500 WHERE id=?', rx)
  const snapshot = db.get('SELECT extras FROM order_item WHERE order_id=?', result.body.order.id)
  const [first, second] = JSON.parse(snapshot.extras)
  assert.equal(first.note, 'Gift')
  assert.deepEqual(second.note.right, right)
  assert.equal(second.price, 24)
  assert.equal(second.note.pd, 62.5)
})

test('card checkout validates each field and stores only the brand and last four digits', async t => {
  const { db, order, remaining } = await checkout(t)
  for (const bad of [
    { number: '4111111111111112' }, { number: '0000000000000000' }, { number: '4111' },
    { expiry: '01/01' }, { holder: 'Holder' }, { cvc: '0000' }, { number: '378282246310005' }
  ]) {
    assert.equal((await order({ payment: { ...card, ...bad } })).status, 400)
  }
  assert.equal(remaining(), 20)
  for (const [brand, number, cvc] of [
    ['Visa', card.number, card.cvc], ['Mastercard', '5555555555554444', '302'],
    ['Meeza', '5078000000000006', '456'], ['American Express', '378282246310005', '9526']
  ]) {
    const result = await order({ payment: { ...card, number, cvc } })
    assert.equal(result.status, 201)
    const saved = db.get('SELECT * FROM orders WHERE id=?', result.body.order.id)
    assert.equal(saved.pay_status, 'paid')
    assert.equal(saved.card_brand, brand)
    assert.equal(saved.card_last4, number.slice(-4))
    for (const secret of [number, card.holder, card.expiry, cvc]) {
      assert.ok(!Object.values(saved).includes(secret))
      assert.ok(!JSON.stringify(result.body).includes(JSON.stringify(secret)))
    }
  }
})

test('only one of two guest orders gets the last unit and tracking requires both details', async t => {
  const { db, order, quote, request, remaining, line, signup } = await checkout(t, 1)
  const before = db.get('SELECT count(*) n FROM orders').n
  assert.equal((await quote({ items: [line, line] })).ok, false)
  assert.equal((await order({ items: [line, line] })).status, 409)
  const results = await Promise.all([order(), order()])
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409])
  assert.equal(remaining(), 0)
  assert.equal(db.get('SELECT count(*) n FROM orders').n, before + 1)
  const { number, id } = results.find(r => r.status === 201).body.order
  // A writer bypassing the quote still cannot take another unit.
  assert.throws(() => db.tx(() => db.run(`INSERT INTO order_item
    (order_id,product_id,variant_id,name,sku,colour_name,colour_hex,size,qty,unit_price,line_total)
    SELECT order_id,product_id,variant_id,name,sku,colour_name,colour_hex,size,qty,unit_price,line_total
    FROM order_item WHERE order_id=?`, id)), /stock >= 0/)
  assert.equal(db.get('SELECT count(*) n FROM stock_move WHERE order_id=?', id).n, 1)
  const track = (number, phone) => request('POST', '/api/track', { number, phone })
  const found = await track(number, cleanPhone(person.phone))
  assert.equal(found.status, 200)
  assert.equal(found.body.order.number, number)
  const misses = await Promise.all([track(number, 'wrong'), track(number, '01212345678'), track('missing', person.phone)])
  for (const result of misses) {
    assert.equal(result.status, 404)
    assert.deepEqual(result.body, misses[0].body)
  }
  const customer = await signup()
  assert.equal((await request('GET', '/api/orders/' + number, undefined, customer)).status, 404)
  assert.equal((await request('POST', '/api/orders/' + number + '/cancel', {}, customer)).status, 404)
})

test('own and admin transitions, stale status, refunds and stock restored just once', async t => {
  const { db, order, request, remaining, signup, login } = await checkout(t, 5)
  const customer = await signup(), staff = await login('staff')
  const cancel = number => request('POST', '/api/orders/' + number + '/cancel', {}, customer)
  const inspect = id => request('GET', '/api/admin/orders/' + id, undefined, staff)
  const update = (id, status, expected) => request('POST', '/api/admin/orders/' + id + '/status',
    { status, expected, note: 'Checked' }, staff)

  assert.equal((await order({}, staff)).status, 403)
  const paid = (await order({ payment: card }, customer)).body.order
  assert.equal(remaining(), 4)
  assert.equal((await cancel(paid.number)).body.order.payStatus, 'refunded')
  assert.equal((await cancel(paid.number)).status, 409)
  assert.equal((await update(paid.id, 'returned')).status, 409)
  assert.equal(remaining(), 5)

  const { id, number } = (await order({}, customer)).body.order
  const own = (await request('GET', '/api/orders', undefined, customer)).body.orders
  assert.deepEqual(own.map(o => o.id), [id, paid.id])
  assert.equal((await request('GET', '/api/orders/' + number, undefined, customer)).body.order.payStatus, 'due')
  assert.deepEqual((await inspect(id)).body.next, ['packed', 'cancelled'])
  assert.equal((await update(id, 'delivered')).status, 409)
  assert.equal((await update(id, 'packed', 'new')).status, 200)
  assert.equal((await cancel(number)).status, 409)
  assert.equal((await update(id, 'shipped', 'new')).status, 409)
  assert.equal((await update(id, 'shipped', 'packed')).status, 200)
  assert.equal((await update(id, 'cancelled')).status, 409)
  assert.equal((await update(id, 'delivered')).status, 200)
  assert.equal((await inspect(id)).body.order.payStatus, 'paid')
  assert.equal(remaining(), 4)
  assert.equal((await update(id, 'returned')).status, 200)
  assert.equal((await update(id, 'returned')).status, 409)
  const final = (await inspect(id)).body
  assert.equal(final.order.payStatus, 'refunded')
  assert.deepEqual(final.next, [])
  assert.deepEqual(final.order.events.map(e => e.status), ['new','packed','shipped','delivered','returned'])
  assert.ok(final.order.events.at(-1).by)
  assert.equal(remaining(), 5)
  assert.deepEqual(db.all('SELECT reason FROM stock_move WHERE order_id=? ORDER BY id', id).map(m => m.reason),
    ['order', 'return'])
  assert.throws(() => db.run('UPDATE order_item SET qty=qty WHERE order_id=?', id))
  assert.throws(() => db.run('DELETE FROM order_item WHERE order_id=?', id))
  assert.throws(() => db.run('UPDATE orders SET total=total+1,delivery=delivery+1 WHERE id=?', id))
  assert.throws(() => db.run('DELETE FROM orders WHERE id=?', id))

  for (const [path, finish] of [[[], 'cancelled'], [['packed'], 'cancelled'], [['packed','shipped'], 'returned']]) {
    const next = (await order({ payment: card })).body.order
    for (const status of [...path, finish]) assert.equal((await update(next.id, status)).status, 200)
    assert.equal((await inspect(next.id)).body.order.payStatus, 'refunded')
    assert.equal(remaining(), 5)
  }
})
