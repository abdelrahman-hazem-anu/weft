// The stand-in for node:crypto has to say exactly what the real one says.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as real from 'node:crypto'
import * as ours from '../crypto.js'

test('sha256 of every length around a block, and of words that are not English', () => {
  for (const text of ['', 'abc', 'ساعة', ...Array.from({ length: 200 }, (_, i) => 'x'.repeat(i))])
    assert.equal(ours.createHash('sha256').update(text).digest('hex'), real.createHash('sha256').update(text).digest('hex'))
})

test('scrypt with the settings of server/lib/passwords.js, and with smaller ones', () => {
  const same = (password, salt, size, options) => assert.equal(ours.scryptSync(password, salt, size, options).toString('hex'), real.scryptSync(password, salt, size, options).toString('hex'))
  same('Example123', 'c2FsdA', 64, { N: 16384, r: 8, p: 1 })
  same('', 'unused', 64, { N: 16384, r: 8, p: 1 })
  for (const [N, r, p, size] of [[2, 1, 1, 32], [16, 1, 1, 64], [64, 3, 2, 70], [1024, 8, 2, 33]]) same('كلمة السر 7', 'salt ' + N, size, { N, r, p })
  same('long '.repeat(40), 'salt', 64, { N: 16, r: 8, p: 1 })
})

test('an account without a password stays closed', () => {
  assert.ok(ours.scryptSync('anything', 'none', 64, { N: 0, r: 0, p: 0 }).every(x => x === 0))
  assert.equal(ours.timingSafeEqual(new Uint8Array(64), new Uint8Array(3)), false)
  assert.equal(ours.timingSafeEqual(Uint8Array.of(1, 2), Uint8Array.of(1, 2)), true)
  assert.equal(ours.timingSafeEqual(Uint8Array.of(1, 2), Uint8Array.of(1, 3)), false)
})
