import { passwordError, cleanEmail } from '../../shared/rules.js'
import { contact, createAccount } from '../lib/accounts.js'
import { checkFields, fail, string } from '../lib/http.js'
import { rateLimit } from '../lib/limits.js'
import { logins } from '../lib/logins.js'
import { matches, hashPassword } from '../lib/passwords.js'
import { allow, me } from '../lib/permissions.js'
import { staff } from '../seed/catalog.js'

// The sample team logins are for trying the shop on your own computer, so a public site does not accept them.
const isSample = (email, password) => staff.some(p => p.email === email) && logins()[email] === password

export function auth(app, { db, limits }) {
  app.get('/api/auth/me', (req, res) => res.json({ me: me(req.user) }))

  app.post('/api/auth/signup', rateLimit(limits, 20, 60), (req, res) => {
    const user = db.tx(() => {
      const user = createAccount(db, req.body)
      req.login(user.id)
      return user
    })
    res.status(201).json({ me: me(user) })
  })

  app.post('/api/auth/login', rateLimit(limits, 10, 10, true), (req, res) => {
    const user = db.get('SELECT * FROM account WHERE email=?', cleanEmail(string(req.body.email)))
    if (!matches(req.body.password, user?.password_hash)) fail(401, 'Incorrect email or password.')
    if (user.status === 'blocked') fail(403, 'This account is blocked.')
    if (process.env.NODE_ENV === 'production' && isSample(user.email, req.body.password))
      fail(403, 'The sample team logins only work on your own computer.')
    db.tx(() => req.login(user.id))
    res.json({ me: me(user) })
  })

  app.post('/api/auth/logout', (req, res) => {
    req.logout()
    res.json({ ok: true })
  })

  app.put('/api/account', allow(), (req, res) => {
    const person = contact(req.body, req.user.role === 'customer')
    db.run('UPDATE account SET email=?,first_name=?,last_name=?,phone=?,street=?,city=? WHERE id=?',
      ...Object.values(person), req.user.id)
    res.json({ me: me({ ...req.user, ...person }) })
  })

  app.put('/api/account/password', allow(), (req, res) => {
    const { current, next } = req.body
    if (!matches(current, req.user.password_hash)) fail(400, 'The current password is incorrect.')
    checkFields({ next: passwordError(next, req.user.email) })
    const hash = hashPassword(next)
    db.tx(() => {
      db.run('UPDATE account SET password_hash=? WHERE id=?', hash, req.user.id)
      db.run('DELETE FROM session WHERE account_id=? AND token_hash<>?', req.user.id, req.hash)
    })
    res.json({ ok: true })
  })
}
