import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { createApp } from '../app.js'
import { openDatabase } from '../db/index.js'
import { logins } from '../lib/logins.js'
import { seed } from '../seed/seed.js'
import { staff } from '../seed/catalog.js'
import config from '../../shop.config.js'

export const person = {
  email: 'test.user@gmail.com', first_name: 'Ali', last_name: 'Amin', password: 'Example123',
  city: 'Cairo', street: '50 Nile Road', phone: '01012345678'
}
export const cash = { method: 'cash' }
export function member(role) {
  const person = staff.find(s => s.role === role)
  return { ...person, password: logins()[person.email] }
}

export async function setup(t, { limits = false, history = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'store-test-'))
  const db = openDatabase(join(dir, 'store.db'))
  const original = process.env.DATA_DIR
  process.env.DATA_DIR = dir
  const app = createApp({ db, config, limits })
  if (original === undefined) delete process.env.DATA_DIR
  else process.env.DATA_DIR = original
  const server = app.listen(0, '127.0.0.1')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  await once(server, 'listening')
  if (history) seed(db, config)
  const base = 'http://127.0.0.1:' + server.address().port

  async function request(method, path, body, cookie, headers = {}) {
    const raw = Buffer.isBuffer(body)
    const response = await fetch(base + path, {
      method, body: raw ? body : JSON.stringify(body),
      headers: { 'content-type': raw ? 'application/octet-stream' : 'application/json', ...(cookie && { cookie }), ...headers }
    })
    const json = response.headers.get('content-type')?.includes('application/json')
    return {
      status: response.status, body: json ? await response.json() : await response.text(),
      cookie: response.headers.get('set-cookie')?.split(';')[0], headers: response.headers
    }
  }
  async function login(role) {
    const { email, password } = member(role)
    const response = await request('POST', '/api/auth/login', { email, password })
    assert.equal(response.status, 200)
    return response.cookie
  }
  async function signup() {
    const response = await request('POST', '/api/auth/signup', person)
    assert.equal(response.status, 201)
    return response.cookie
  }
  return { db, request, login, signup, dir, base }
}
