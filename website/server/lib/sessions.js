import { randomBytes, createHash } from 'node:crypto'
import { day, now } from './http.js'

const digest = token => createHash('sha256').update(token).digest('hex')
const options = () => ({ path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })

export function sessions(db, config) {
  const cookie = config.cookie
  function save(res, id, token) {
    const hash = digest(token)
    const expires = new Date(Date.now() + 14 * day).toISOString()
    db.run(`INSERT INTO session(token_hash,account_id,created_at,expires_at) VALUES(?,?,?,?)
      ON CONFLICT(token_hash) DO UPDATE SET expires_at=excluded.expires_at`, hash, id, now(), expires)
    res.cookie(cookie, token, { ...options(), maxAge: 14 * day })
  }

  return (req, res, next) => {
    const token = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookie + '='))?.slice(cookie.length + 1)
    req.hash = token ? digest(token) : null
    if (token) {
      req.user = db.get(`SELECT a.*,s.expires_at FROM account a JOIN session s ON a.id=s.account_id
        WHERE s.token_hash=? AND s.expires_at>? AND a.status='active'`, req.hash, now())
      if (req.user && Date.parse(req.user.expires_at) < Date.now() + 13 * day) save(res, req.user.id, token)
    }
    req.login = id => {
      const at = now()
      db.run('DELETE FROM session WHERE token_hash=? OR expires_at<=?', req.hash, at)
      db.run('UPDATE account SET last_login_at=? WHERE id=?', at, id)
      save(res, id, randomBytes(32).toString('base64url'))
    }
    req.logout = () => {
      db.run('DELETE FROM session WHERE token_hash=?', req.hash)
      res.clearCookie(cookie, options())
    }
    next()
  }
}
