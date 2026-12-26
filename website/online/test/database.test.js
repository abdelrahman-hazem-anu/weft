import test from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './store.js'
import { createApp } from '../app.js'
import { toToday } from '../database.js'
import { seed } from '../../server/seed/seed.js'
import { localTime } from '../../server/lib/time.js'
import { day } from '../../server/lib/http.js'
import config from '../../shop.config.js'

const filled = () => { const db = openDatabase(); seed(db, config); db.zone = config.timeZone; return db }

test('the sample sales move on to today, and nothing else changes', () => {
  const db = filled(), made = new Date().toISOString(), facts = () => [
    db.get('SELECT sum(stock) stock, count(*) n FROM variant'), db.get('SELECT sum(total) total, count(*) n FROM orders'), db.all('SELECT status, count(*) n FROM orders GROUP BY status'),
    db.get('SELECT count(*) n, sum(delta) d FROM stock_move'), db.all("SELECT name, sql FROM sqlite_master ORDER BY name"), db.get('SELECT count(*) n FROM promo WHERE starts_at IS NULL')]
  const orders = db.all('SELECT id, placed_at FROM orders'), before = facts(), start = db.get('SELECT min(at) at FROM stock_move').at
  assert.equal(toToday(db, made), 0)
  assert.equal(toToday(db, made, Date.parse(made) + 200.7 * day), 200)     // from winter into summer time
  assert.deepEqual(facts(), before)
  assert.equal(before[4].filter(x => x.sql?.startsWith('CREATE TRIGGER')).length, 11)
  assert.equal(Date.parse(db.get('SELECT min(at) at FROM stock_move').at) - Date.parse(start), 200 * day)
  for (const { id, placed_at } of orders) {
    const now = db.get('SELECT placed_at, local_day, local_hour FROM orders WHERE id = ?', id)
    assert.equal(Date.parse(now.placed_at) - Date.parse(placed_at), 200 * day)
    assert.deepEqual({ local_day: now.local_day, local_hour: now.local_hour }, localTime(now.placed_at, config.timeZone))
  }
  assert.throws(() => db.run('DELETE FROM orders'), /cannot be deleted/)
})

test('a saved copy opens again, still guards its rules and remembers who was signed in', async () => {
  const db = filled(), app = createApp({ db, config }), visit = role => app({ method: 'POST', path: '/api/online/visit', body: { role } })
  const count = db.changes(); app({ path: '/api/store' }); assert.equal(db.changes(), count)
  assert.equal(visit('king').status, 400)
  const { token, text } = visit('owner')
  assert.equal(JSON.parse(text).me.role, 'owner')
  assert.ok(db.changes() > count)
  const { openDatabase: _, ...store } = await import('./store.js'), again = store.reopen(db.save())
  for (const copy of [db, again]) {
    const ask = createApp({ db: copy, config })
    assert.equal(JSON.parse(ask({ path: '/api/auth/me', token }).text).me.role, 'owner')
    assert.equal(ask({ path: '/api/admin/team', token }).status, 200)
    assert.equal(ask({ path: '/api/admin/team' }).status, 401)
    assert.throws(() => copy.run("INSERT INTO session(token_hash, account_id, expires_at) VALUES(?, 99999, '2099-01-01T00:00:00.000Z')", 'a'.repeat(64)), error => error.errcode === 19 && /FOREIGN KEY/.test(error.message))
  }
  assert.equal(createApp({ db, config })({ method: 'POST', path: '/api/auth/logout', token }).token, '')
})
