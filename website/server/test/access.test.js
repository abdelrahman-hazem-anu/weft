import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { request as openRequest } from 'node:http'
import { once } from 'node:events'
import config from '../../shop.config.js'
import { member, person, setup } from './support.js'
import { day } from '../lib/http.js'
import { staff } from '../seed/catalog.js'

test('clean fields, hashed rotating sessions, renewal, password change, logout and blocking', async t => {
  const { db, request, login } = await setup(t)
  const auth = (path, body, cookie) => request('POST', '/api/auth/' + path, body, cookie)
  const me = async cookie => (await request('GET', '/api/auth/me', undefined, cookie)).body.me
  const bad = await auth('signup', { ...person, phone: 'junk', first_name: '123' })
  assert.equal(bad.status, 400)
  assert.ok(bad.body.fields.phone && bad.body.fields.first_name)
  const created = await auth('signup', { ...person, email: ' TEST.user@GMAIL.COM ', street: ' 50   Nile Road ' })
  assert.equal(created.status, 201)
  const { id, email, street, phone, can } = created.body.me
  assert.equal(email, person.email)
  assert.equal(street, person.street)
  assert.equal(phone, '+20 101 234 5678')
  assert.deepEqual(can, [])
  assert.equal((await auth('signup', person)).status, 409)
  const header = created.headers.get('set-cookie')
  for (const part of ['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=1209600']) assert.ok(header.includes(part))
  const token = created.cookie.split('=')[1]
  assert.equal(Buffer.from(token, 'base64url').length, 32)
  const digest = createHash('sha256').update(token).digest('hex')
  const session = db.get('SELECT * FROM session WHERE token_hash=?', digest)
  assert.equal(session.account_id, id)
  assert.match(db.get('SELECT password_hash FROM account WHERE id=?', id).password_hash, /^scrypt\$/)
  db.run('UPDATE session SET created_at=?,expires_at=? WHERE token_hash=?',
    new Date(Date.now()-2*day).toISOString(), new Date(Date.now()+12*day).toISOString(), digest)
  assert.equal((await me(created.cookie)).id, id)
  assert.ok(Date.parse(db.get('SELECT expires_at FROM session WHERE token_hash=?', digest).expires_at) > Date.now()+13*day)
  const unknown = await auth('login', { email: 'unknown@gmail.com', password: 'Wrong123' })
  const wrong = await auth('login', { email, password: 'Wrong123' })
  assert.equal(unknown.status, 401)
  assert.deepEqual(unknown.body, wrong.body)
  const { cookie } = await auth('login', person)
  assert.notEqual(created.cookie, cookie)
  const profile = await request('PUT', '/api/account', { ...person, city: 'Giza', role: 'owner' }, cookie)
  assert.equal(profile.body.me.city, 'Giza')
  assert.equal(profile.body.me.role, 'customer')
  const next = 'NewPassword29'
  assert.equal((await request('PUT', '/api/account/password', { current: person.password, next }, cookie)).status, 200)
  assert.equal(await me(created.cookie), null)
  assert.equal((await me(cookie)).id, id)
  assert.equal((await auth('login', person)).status, 401)
  await auth('logout', {}, cookie)
  assert.equal(await me(cookie), null)
  const again = await auth('login', { email, password: next })
  assert.equal(again.status, 200)
  const manager = await login('manager')
  const block = await request('POST', '/api/admin/customers/' + id + '/status', { status: 'blocked' }, manager)
  assert.equal(block.status, 200)
  assert.equal(await me(again.cookie), null)
  assert.equal((await auth('login', { email, password: next })).status, 403)
})

test('each admin route rejects every unauthorized role before reading its input', async t => {
  const { request, signup, login } = await setup(t)
  const groups = [
    ['GET dashboard','GET orders','GET orders/1','POST orders/1/status','GET products','GET products/1',
      'GET stock','POST stock/1','GET stock/moves'],
    ['POST products','PUT products/9999','POST products/9999/status','DELETE products/9999','POST uploads',
      'GET promos','POST promos','PUT promos/9999','DELETE promos/9999','GET customers','GET customers/9999',
      'POST customers/9999/status','GET log','GET orders.csv'],
    ['GET team','POST team','PUT team/9999','GET settings','PUT settings']
  ]
  const cookies = [undefined, await signup(), await login('staff'), await login('manager'), await login('owner')]
  for (const [level, cookie] of cookies.entries()) {
    for (const [index, group] of groups.entries()) {
      for (const action of group) {
        const [method, path] = action.split(' ')
        const expected = method === 'GET' && !path.includes('9999') ? 200
          : path.includes('9999') ? 404 : path === 'uploads' ? 415 : path.endsWith('/status') ? 409 : 400
        const body = path === 'products/9999/status' ? { status: 'live' }
          : path === 'customers/9999/status' ? { status: 'active' } : {}
        const result = await request(method, '/api/admin/' + path, method === 'GET' ? undefined : body, cookie)
        assert.equal(result.status, !level ? 401 : level < index + 2 ? 403 : expected, level + ' ' + action)
      }
    }
  }
})

test('team changes revoke sessions, last owner and self are protected', async t => {
  const { db, request, login } = await setup(t)
  const owner = await login('owner')
  const path = '/api/admin/team'
  const update = (id, body) => request('PUT', path + '/' + id, body, owner)
  const { id } = db.get("SELECT id FROM account WHERE role='owner'")
  assert.equal((await update(id, { role: 'manager' })).status, 409)
  assert.equal((await update(id, { status: 'blocked' })).status, 409)
  assert.throws(() => db.run('DELETE FROM account WHERE id=?', id), /active owner/)
  assert.throws(() => db.run("UPDATE account SET status='blocked' WHERE id=?", id), /active owner/)
  const member = { first_name: 'Tarek', last_name: 'Aly', email: 'tarek@team.example', password: 'Example123', role: 'staff' }
  const added = await request('POST', path, member, owner)
  assert.equal(added.status, 201)
  const signIn = async () => (await request('POST', '/api/auth/login', member)).cookie
  for (const change of [{ role: 'owner' }, { password: 'Changed52' }, { status: 'blocked' }]) {
    const cookie = await signIn()
    assert.ok(cookie)
    assert.equal((await update(added.body.item.id, change)).status, 200)
    assert.equal((await request('GET', '/api/auth/me', undefined, cookie)).body.me, null)
    if (change.password) member.password = change.password
    assert.equal((await update(id, { role: 'staff' })).status, 409)
  }
})

test('a public site refuses the sample team logins until the password is changed', async t => {
  const { db, request, login } = await setup(t)
  const owner = await login('owner')
  const signIn = (email, password) => request('POST', '/api/auth/login', { email, password })
  const before = process.env.NODE_ENV
  t.after(() => { if (before === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before })
  process.env.NODE_ENV = 'production'
  for (const { role } of staff) {
    const { email, password } = member(role)
    assert.equal((await signIn(email, password)).status, 403)
    assert.equal((await signIn(email, password + 'x')).status, 401)
  }
  const { email } = staff.find(p => p.role === 'manager')
  const { id } = db.get('SELECT id FROM account WHERE email=?', email)
  assert.equal((await request('PUT', '/api/admin/team/' + id, { password: 'Changed52' }, owner)).status, 200)
  assert.equal((await signIn(email, 'Changed52')).status, 200)
})

test('Origin, response headers, JSON limits and unknown API routes', async t => {
  const { request, base } = await setup(t, { history: false })
  const post = origin => request('POST', '/api/auth/logout', {}, null, { origin })
  for (const origin of ['null', base + '.evil', 'https://example.org', 'http://localhost:1'])
    assert.equal((await post(origin)).status, 403)
  assert.equal((await post(base)).status, 200)
  assert.equal((await post('http://localhost:' + config.webPort)).status, process.env.NODE_ENV === 'production' ? 403 : 200)
  const missing = await request('GET', '/api/missing')
  assert.equal(missing.status, 404)
  assert.ok(missing.body.error)
  for (const [name, value] of Object.entries({
    'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN',
    'referrer-policy': 'strict-origin-when-cross-origin'
  })) assert.equal(missing.headers.get(name), value)
  assert.equal((await request('POST', '/api/auth/login', { data: 'x'.repeat(102400) })).status, 413)
})

test('all four limits apply per IP, with a separate login bucket per email', async t => {
  const { request } = await setup(t, { limits: true, history: false })
  assert.equal((await request('POST', '/api/auth/login', { email: { toString: 1 } })).status, 400)
  for (const [path, maximum, code] of [['auth/login',10,401],['auth/signup',20,400],['orders',30,400],['track',30,404]]) {
    const send = () => request('POST', '/api/' + path, { email: person.email })
    for (let i = 0; i < maximum; i++) assert.equal((await send()).status, code)
    const limited = await send()
    assert.equal(limited.status, 429)
    assert.ok(Number(limited.headers.get('retry-after')) > 0)
  }
  assert.equal((await request('POST', '/api/auth/login', { email: 'else@gmail.com' })).status, 401)
})

test('revoking a session stops an in-flight JSON edit or image upload', async t => {
  const { db, base, login } = await setup(t)
  // The sample orders already left lines in the log, so count from there.
  const lines = () => db.get('SELECT count(*) n FROM admin_log').n, before = lines()
  for (const [path, type, data] of [
    ['settings', 'application/json', Buffer.from('{"deliveryFee":10,"freeDeliveryFrom":200}')],
    ['uploads', 'image/jpeg', Buffer.from('ffd8ff', 'hex')]
  ]) {
    const cookie = await login('owner')
    const req = openRequest(base + '/api/admin/' + path, {
      method: path === 'settings' ? 'PUT' : 'POST',
      headers: { cookie, expect: '100-continue', 'content-type': type, 'content-length': data.length }
    })
    const ready = once(req, 'continue')
    const response = once(req, 'response')
    req.flushHeaders()
    await ready
    db.run('DELETE FROM session')
    req.end(data)
    const [res] = await response
    res.resume()
    assert.equal(res.statusCode, 401)
  }
  assert.equal(lines(), before)
})
