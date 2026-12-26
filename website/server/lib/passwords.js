import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export function hashPassword(password) {
  const salt = randomBytes(16).toString('base64url')
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 })
  return ['scrypt', 16384, 8, 1, salt, hash.toString('base64url')].join('$')
}

export function matches(password, stored) {
  const [, N, r, p, salt, hash] = (stored || 'scrypt$16384$8$1$unused$').split('$')
  const actual = scryptSync(typeof password === 'string' ? password : '', salt, 64, { N: +N, r: +r, p: +p })
  const same = timingSafeEqual(actual, stored ? Buffer.from(hash, 'base64url') : Buffer.alloc(64))
  return Boolean(stored && same)
}
