import { passwordError } from '../../shared/rules.js'
import { adminRoles, createAccount } from '../lib/accounts.js'
import { search } from '../lib/catalogue.js'
import { checkFields, choice, fail, found, log, paginate } from '../lib/http.js'
import { readOrder } from '../lib/order-store.js'
import { hashPassword } from '../lib/passwords.js'
import { allow } from '../lib/permissions.js'

function customers(db) {
  return db.all(`SELECT a.id,a.first_name||' '||a.last_name name,a.email,a.phone,a.city,
    count(o.id) orders,coalesce(sum(o.total) FILTER (WHERE o.status NOT IN ('cancelled','returned')),0) spent,
    max(o.placed_at) lastOrder,a.status,a.created_at createdAt
    FROM account a LEFT JOIN orders o ON a.id=o.account_id WHERE a.role='customer'
    GROUP BY a.id ORDER BY a.created_at DESC,a.id DESC`)
}

function team(db) {
  return db.all(`SELECT id,first_name||' '||last_name name,email,role,status,last_login_at lastLoginAt,created_at createdAt
    FROM account WHERE role<>'customer' ORDER BY id`)
}

function updateMember(db, req) {
  const user = found(db.get("SELECT * FROM account WHERE id=? AND role<>'customer'", req.params.id))
  const { role = user.role, status = user.status, password } = req.body
  choice(role, adminRoles)
  choice(status, ['active', 'blocked'])
  if (user.id === req.user.id && (role !== 'owner' || status !== 'active'))
    fail(409, 'You cannot demote or block yourself.')
  let hash = user.password_hash
  if (password !== undefined) {
    checkFields({ password: passwordError(password, user.email) })
    hash = hashPassword(password)
  }
  db.run('UPDATE account SET role=?,status=?,password_hash=? WHERE id=?', role, status, hash, user.id)
  if (role !== user.role || status === 'blocked' || password !== undefined)
    db.run('DELETE FROM session WHERE account_id=? AND token_hash<>?', user.id, req.hash)
  log(req, 'update', 'team', user.id, 'Updated team member ' + user.email)
  return team(db).find(a => a.id === user.id)
}

export function adminPeople(app, { db }) {
  app.get('/api/admin/customers', allow('customers'), (req, res) => {
    const rows = customers(db).filter(c => search(req.query.q, c.name, c.email, c.phone, c.city, '0' + c.phone.slice(4).replaceAll(' ', '')))
    res.json(paginate(rows, req.query))
  })
  app.get('/api/admin/customers/:id', allow('customers'), (req, res) => {
    const customer = found(customers(db).find(c => c.id === Number(req.params.id)))
    const orders = db.all('SELECT * FROM orders WHERE account_id=? ORDER BY placed_at DESC', customer.id)
    res.json({ customer, orders: orders.map(o => readOrder(db, o, true)) })
  })
  app.post('/api/admin/customers/:id/status', allow('customers'), (req, res) => {
    const status = choice(req.body.status, ['active', 'blocked'])
    const customer = db.tx(() => {
      const row = found(db.get("SELECT id,email FROM account WHERE id=? AND role='customer'", req.params.id))
      db.run('UPDATE account SET status=? WHERE id=?', status, row.id)
      if (status === 'blocked') db.run('DELETE FROM session WHERE account_id=?', row.id)
      log(req, 'status', 'customer', row.id, 'Marked ' + row.email + ' as ' + status)
      return customers(db).find(c => c.id === row.id)
    })
    res.json({ customer })
  })

  app.get('/api/admin/team', allow('team'), (req, res) => res.json({ items: team(db) }))
  app.post('/api/admin/team', allow('team'), (req, res) => {
    const item = db.tx(() => {
      const user = createAccount(db, req.body, true)
      log(req, 'create', 'team', user.id, 'Added ' + user.email + ' as ' + user.role)
      return team(db).find(a => a.id === user.id)
    })
    res.status(201).json({ item })
  })
  app.put('/api/admin/team/:id', allow('team'), (req, res) => {
    res.json({ item: db.tx(() => updateMember(db, req)) })
  })

  app.get('/api/admin/log', allow('log'), (req, res) => {
    const rows = db.all(`SELECT l.id,l.at,a.first_name||' '||a.last_name "by",action,entity,summary
      FROM admin_log l JOIN account a ON a.id=l.account_id ORDER BY l.at DESC,l.id DESC`)
    res.json(paginate(rows, req.query))
  })
}
